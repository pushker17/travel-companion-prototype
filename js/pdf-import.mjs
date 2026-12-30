/* PR-018C. Bounded, local, text-only itinerary suggestions. No PDF rendering,
   links, embedded scripts, forms, attachments, OCR, account access or persistence. */
export const LIMITS=Object.freeze({bytes:10*1024*1024,pages:32,chars:160000,items:40000,rows:60,ms:20000});
const MONTHS=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
const monthPattern='(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
const datePattern='(?:\\d{4}-\\d{2}-\\d{2}|'+monthPattern+'\\s+\\d{1,2},?\\s+\\d{4}|\\d{1,2}\\s+'+monthPattern+',?\\s+\\d{4})';
const clean=v=>String(v??'').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim();
const key=v=>clean(v).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function civil(y,m,d){const s=String(y).padStart(4,'0')+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');const v=new Date(s+'T00:00:00Z');return y>=1900&&y<=2200&&!isNaN(v.getTime())&&v.toISOString().slice(0,10)===s?s:''}
export function explicitDates(s){const out=[];for(const m of String(s).matchAll(new RegExp(datePattern,'gi'))){const a=m[0],iso=/^(\d{4})-(\d\d)-(\d\d)$/.exec(a);let v;if(iso)v=civil(+iso[1],+iso[2],+iso[3]);else{const y=+(a.match(/\d{4}$/)||[])[0],n=+(a.match(/\b\d{1,2}\b/)||[])[0],mon=MONTHS.indexOf((a.match(/[A-Za-z]+/)||[''])[0].slice(0,3).toLowerCase())+1;v=civil(y,mon,n)}if(v)out.push(v)}return out}
const addDate=(s,n)=>new Date(Date.parse(s+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const dateDays=(s,e)=>(Date.parse(e+'T00:00:00Z')-Date.parse(s+'T00:00:00Z'))/86400000+1;
const niceText=(v,max)=>{v=clean(v);return v&&v.length<=max?v:''};
function minuteDuration(s){const m=/\b(\d{1,2}(?:\.\d{1,2})?)\s*(?:hours?|hrs?|h\b)/i.exec(s),n=/\b(\d{1,3})\s*(?:minutes?|mins?|m\b)/i.exec(s);const v=(m?Number(m[1])*60:0)+(n?Number(n[1]):0);return Number.isInteger(v)&&v>=15&&v<=600?String(v):''}
function category(title){return /^(?:breakfast|lunch|dinner|meal)\b/i.test(title)?'food':/^(?:check.?in|check.?out|hotel|resort|villa)\b/i.test(title)?'stay':/^(?:transfer|flight|airport|private (?:airport )?transfer)\b/i.test(title)?'transport':/^day at leisure$/i.test(title)?'leisure':'sightseeing'}
function rowTitle(s){const v=niceText(s,200);return v&&!/^(?:duration|time slot|inclusions?|exclusions?|customer feedback|note|price|visa|contact|cancel|\d+\s*\/|day\s*\d+\b|package\b)/i.test(v)&&!/(?:https?:\/\/|www\.|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|\b\d{10,}\b)/i.test(v)?v:''}
// PR-021D: conservative, bounded price-review candidates; no currency conversion,
// payment decisions or implied prices. The package quote and components are alternatives.
const priceToken=/(?:\b(INR|USD|EUR|GBP|AED|SGD|THB|JPY)\b|(₹))\s*(\d[\d,]*(?:\.\d{1,2})?)(?![\d,.])/gi;
const unitPrice=/\b(?:per\s+(?:person|adult|child|night|room|day|pax)|each|\/\s*pax)\b/i;
const paymentPrice=/\b(?:deposit|advance|instal?ment|payment|cancellation|date change|refund|book package|pay now|booking fee|balance due)\b/i;
function prices(s){
 return [...s.matchAll(priceToken)].flatMap(m=>{
  const raw=m[3],currency=(m[1]||'INR').toUpperCase();
  if(!/^(?:\d{1,10}|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d{1,2})?$/.test(raw)||currency==='JPY'&&raw.includes('.'))return [];
  const amount=raw.replaceAll(',','');if(Number(amount)<=0||Number(amount)>1e10)return [];
  return [{currency,amount,index:m.index,end:m.index+m[0].length}];
 });
}
function costCategory(label){
 if(/\b(?:hotels?|accommodations?|resorts?|lodging|stay|rooms?)\b/i.test(label))return 'stay';
 if(/\b(?:flights?|airfare|transport|transfers?|rail|train|taxi|car hire|bus|ferry)\b/i.test(label))return 'transport';
 if(/\b(?:meals?|food|breakfast|lunch|dinner|restaurants?)\b/i.test(label))return 'food';
 if(/\b(?:activities|activity|experiences?|sightseeing|tours?|excursions?|entry fees?|attractions?)\b/i.test(label))return 'experiences';
 if(/\b(?:shopping|souvenirs?)\b/i.test(label))return 'shopping';
 return 'misc';
}
function parsePriceReview(pages,notice){
 const costs=[],quotes=[],inclusiveQuotes=[],arrivals=[],stays=[],flags=new Set();
 const flag=t=>flags.add(t);
 const totalLabel=/^(?:\d{1,3}\s+)?(?:grand total|total cost(?: excluding TCS)?|package (?:total|price)|total)(?:\s*[: ]|$)/i;
 const addQuote=(s,page,scope)=>{
  if(unitPrice.test(s)||paymentPrice.test(s)||/(?:^|\s)[-−]\s*(?:INR|USD|EUR|GBP|AED|SGD|THB|JPY|₹)/i.test(s)||/\b(?:including TCS|incl\.? TCS)\b/i.test(s))return false;
  const a=prices(s);if(a.length!==1)return false;
  const {currency,amount}=a[0];quotes.push({currency,amount,page,scope});return true;
 };
 for(let pi=0;pi<pages.length;pi++){
  const page=pi+1,ls=pages[pi].map(clean).filter(Boolean);let table=false;
  for(let i=0;i<ls.length;i++){
   const l=ls[i],next=ls[i+1]||'';
   if(/^(?:price quote|cost breakdown|price breakdown|itemi[sz]ed (?:costs?|pricing)|package cost breakdown)\s*:?$/i.test(l)){table=true;continue}
   if(/^(?:note|terms|payment|cancellation|exclusions?|inclusions?|day\s*\d|traveller details|your itinerary|flight details|accommodation details)\b/i.test(l))table=false;
   if(/\b(?:contact|payment terms|payment schedule|inclusions|exclusions|instructions)\b/i.test(l))flag('Payment terms, contacts, inclusions/exclusions and other instructions are not automatically stored. Verify these against the original PDF.');
   // An explicit total including TCS is separate from the subtotal, never another component.
   const incl=/\b(?:total(?:\s+(?:amount|cost|price))?|package\s+(?:total|price))\s+(?:including|incl\.?)(?:\s+the)?\s+TCS\b/i;
   if(incl.test(l)&&!unitPrice.test(l)&&!paymentPrice.test(l)){
    const suffix=l.slice(l.search(incl)),candidates=prices(suffix);
    if(!candidates.length&&/₹\s*$/.test(suffix)&&/^\d[\d,]*(?:\.\d{1,2})?\.?$/.test(next))candidates.push(...prices('₹ '+next.replace(/\.$/,'')));
    else if(!candidates.length&&/^(?:INR|USD|EUR|GBP|AED|SGD|THB|JPY|₹)\s*\d[\d,]*(?:\.\d{1,2})?\.?$/i.test(next))candidates.push(...prices(next.replace(/\.$/,'')));
    // PDF text extraction may leave a terminal punctuation period after the amount.
    if(!candidates.length)candidates.push(...prices(suffix.replace(/\.(?=\s*$)/,'')));
    if(candidates.length===1){const {currency,amount}=candidates[0];inclusiveQuotes.push({currency,amount,page,scope:'including TCS'});}
    continue;
   }
   if(/\b(?:TCS|tax collected at source)\b/i.test(l))flag('TCS or tax scope is mentioned. Review explicit supplier totals; no tax rate, deposits or instalments are calculated.');
   const arr=/^(?:arrival (?:airport|station|point)|arrival hub)\s*:\s*(.{1,100})$/i.exec(l);
   if(arr&&rowTitle(arr[1]))arrivals.push({value:arr[1],page,type:/airport/i.test(l)?'airport':/station/i.test(l)?'station':'other'});
   const stay=/^(?:accommodation|hotel)\s*:\s*(.{1,100})$/i.exec(l);
   if(stay&&rowTitle(stay[1]))stays.push({value:stay[1],page});
   if(totalLabel.test(l)){
    if(unitPrice.test(l)||/^price type\s*:\s*per\b/i.test(next)){flag('A per-person or per-unit quote needs a confirmed whole-party amount; it was not automatically imported.');table=false;continue;}
    const scope=/excluding TCS/i.test(l)?'excluding TCS':'quoted total';
    if(!addQuote(l,page,scope)&&/^(?:total cost(?: excluding TCS)?|package (?:price|total)|grand total|total)\s*:?$/i.test(l)){
     for(const candidate of ls.slice(i+1,i+7)){
      // Only a standalone amount or an explicitly party-labelled amount.
      if(/^(?:INR|USD|EUR|GBP|AED|SGD|THB|JPY|₹)\s*[\d,.]+(?:\s+for\s+\d.*)?$/i.test(candidate)&&addQuote(candidate,page,scope))break;
     }
    }
    if(unitPrice.test(l))flag('A per-person or per-unit quote needs a confirmed whole-party amount; it was not automatically imported.');
    table=false;continue;
   }
   if(/\b(?:discount|rebate|credit|subtotal|sub total)\b/i.test(l)&&prices(l).length){flag('A discount, credit or subtotal is shown in the PDF. It is not an additional expense; compare the selected component sum with the quoted total.');continue}
   // Accept numbered/labelled rows only inside an explicitly labelled cost table,
   // or standalone lines explicitly stating cost/price/fee. Never scrape arbitrary numbers.
   const a=prices(l);if(a.length!==1||paymentPrice.test(l))continue;
   const {currency,amount,index,end}=a[0];
   if(/(?:^|\s)[-−]\s*$/.test(l.slice(0,index))||/\b(?:credit|refund)\b/i.test(l))continue;
   const before=l.slice(0,index).replace(/^\d{1,3}[.)]?\s+/,'').replace(/[:\s–-]+$/,'').trim(),after=l.slice(end).trim();
   if(!table&&!/\b(?:cost|price|fee|fare)\s*:?$/i.test(before))continue;
   if(!before||before.length>120||!niceText(before,120)||/(?:https?:\/\/|www\.|@|\b\d{8,}\b)/i.test(before)||/\b(?:total|balance|TCS|discount|ref|reference|booking|customer|phone|email|PAN|passport|account|contact)\b/i.test(before))continue;
   if(unitPrice.test(l)||/\bprice type\s*:\s*per\b/i.test(next)){flag('Per-person, per-room or per-night amounts were not assumed to be whole-trip costs. Enter verified totals manually.');continue}
   if(/\b(?:excluded|not included|optional|extra|add.on)\b/i.test(l))flag('Optional or excluded costs are unselected. Include only what you intend to budget.');
   const optional=/\b(?:excluded|not included|optional|extra|add.on)\b/i.test(l);
   // Reject trailing prose rather than attach a number from unrelated text.
   if(after&&!/^(?:\(?\s*(?:optional|extra|excluded|not included|included|for\s+\d[^;]{0,40})\s*\)?)$/i.test(after))continue;
   const label=before.replace(/\s+(?:cost|price)\s*$/i,'').trim()||before;
   if(costs.some(x=>key(x.label)===key(label)&&x.currency===currency&&Number(x.amount)===Number(amount))){flag('Repeated identical cost rows were consolidated. Verify genuinely separate purchases manually.');continue}
   if(costs.length>=60){flag('Cost suggestions reached the 60-row review limit. Add additional costs manually.');continue}
   costs.push({label,category:costCategory(label),currency,amount,page,optional,conflict:false});
  }
 }
 for(const c of costs)if(costs.some(x=>x!==c&&key(x.label)===key(c.label))){c.conflict=true;flag('Conflicting amounts for the same cost label need your review. Conflicting rows start unselected.');}
 const unique=new Set(quotes.map(q=>q.currency+'|'+Number(q.amount)));
 const quote=unique.size===1?quotes[0]:null;
 const inclusiveUnique=new Set(inclusiveQuotes.map(q=>q.currency+'|'+Number(q.amount)));
 const inclusiveQuote=inclusiveUnique.size===1?inclusiveQuotes[0]:null;
 if(inclusiveUnique.size>1)notice('Conflicting TCS-inclusive totals were found; confirm manually.');
 if(unique.size>1)notice('Multiple quoted totals were found. Review the price manually.');
 if(new Set(costs.map(c=>c.currency)).size>1)flag('Mixed currencies detected. Choose costs in one currency; no exchange rate is assumed.');
 for(const t of flags)notice(t);
 return {costs,quote,inclusiveQuote,arrivals,stays};
}

export function linesFromItems(items){
 const rows=new Map();let size=0;
 for(const it of items){if(typeof it.str!=='string'||!Array.isArray(it.transform))continue;const x=Number(it.transform[4]),y=Number(it.transform[5]);if(!Number.isFinite(x)||!Number.isFinite(y))continue;
  const s=clean(it.str);if(!s)continue;size+=s.length;if(size>LIMITS.chars)throw Error('text-limit');
  const bucket=Math.round(y/2);let row=rows.get(bucket);if(!row){row=[];rows.set(bucket,row)}row.push({x,s});
 }
 return [...rows.entries()].sort((a,b)=>b[0]-a[0]).map(([,row])=>clean(row.sort((a,b)=>a.x-b.x).map(i=>i.s).join(' '))).filter(Boolean);
}
export function parseItineraryPages(pages){
 if(!Array.isArray(pages)||!pages.length||pages.length>LIMITS.pages)throw Error('page-limit');
 const rows=[],dates=[],dayDates=new Map(),dayDatePages=new Map(),destinations=[],travellers=[],notices=[],stays=[],dayAreas=new Map(),overviewHints=[];
 let totalChars=0,day=0,dayPage=0,headingIndex=-1;
 const notice=t=>{if(!notices.includes(t))notices.push(t)};
 const add=(n,title,p,min='',time='',kind='')=>{title=rowTitle(title);if(!title||!Number.isInteger(n)||n<1||n>31)return;
  const k=n+'|'+key(title),old=rows.find(r=>r.key===k);
  if(old){if(min&&!old.minutes)old.minutes=min;if(time&&!old.time)old.time=time;return old}
  if(rows.length>=LIMITS.rows){notice('Some suggestions exceeded the 60-item review limit; add remaining items manually.');return}
  const r={key:k,day:n,title,page:p,minutes:min,time,category:kind==='stay'?'stay':(kind==='flight'||kind==='transfer'?'transport':category(title)),kind};rows.push(r);return r};
 const recordDay=(n,ds,p)=>{if(n<1||n>31)return;day=n;dayPage=p;if(ds){const old=dayDates.get(n);if(old&&old!==ds){notice('Conflicting dates for a day. Correct the trip dates and item day numbers.');dayDates.set(n,'!')}else if(!old){dayDates.set(n,ds);dayDatePages.set(n,p)}}};
 for(let pi=0;pi<pages.length;pi++){
  const p=pi+1,ls=pages[pi].map(clean).filter(Boolean);totalChars+=ls.join('').length;if(totalChars>LIMITS.chars)throw Error('text-limit');
  const overview=ls.some(l=>/^your itinerary(?: at a glance)?$/i.test(l));
  const highlights=ls.some(l=>/^package highlights$/i.test(l));
  for(let i=0;i<ls.length;i++){
   const l=ls[i],next=ls[i+1]||'', prev=ls[i-1]||'';
   if(/^destination\s*:?\s*$/i.test(l)||/^destination\s*:?\s+\S/i.test(l)){const v=niceText(l.replace(/^destination\s*:?\s*/i,'')||next,120);if(v&&v.length<80)destinations.push({value:v,page:p})}
   const dStay=/^([\p{L}][\p{L} .,'-]{1,60})\s*-\s*\d{1,2}\s+Nights?\s+Stay$/iu.exec(l);if(dStay)destinations.push({value:clean(dStay[1]),page:p});
   if(/^travel dates\b/i.test(l)||/^trip dates\b/i.test(l)){const ds=explicitDates(l+' '+(explicitDates(l).length<2?next:''));if(ds.length===2)dates.push({start:ds[0],end:ds[1],page:p})}
   if(/^number of travellers\b/i.test(l)||/^travellers\s*:/i.test(l)||/\b\d{1,2}\s+adults?\b.*\b\d{1,2}\s+child/i.test(l)){const s=l+' '+(/^number of travellers\s*:?$/i.test(l)?next:''),a=/\b(\d{1,2})\s*adults?\b/i.exec(s),c=/\b(\d{1,2})\s*child(?:ren)?\b/i.exec(s),n=/^(?:number of travellers|travellers)\s*:?\s*(\d{1,2})\s*$/i.exec(s);const v=a?+a[1]+(c?+c[1]:0):n?+n[1]:0;if(v>=1&&v<=20)travellers.push({value:String(v),page:p})}
   if(overview){
    // The detailed pages have authoritative headings, durations and day numbers.
    // Retain only clearly labelled arrival/checkout/return cues from the overview.
    if(/^(?:airport to hotel|hotel.*to airport|checkout from hotel|check out from hotel)\b/i.test(l))overviewHints.push({title:l,page:p});
    continue
   }
   if(highlights)continue;
   const exact=/^day\s*(\d{1,2})\s*$/i.exec(l);
   if(exact){const before=explicitDates(prev),after=explicitDates(next);recordDay(+exact[1],before.length===1?before[0]:after.length===1?after[0]:'',p);headingIndex=i;continue}
   const h=/^day\s*(\d{1,2})(?:\s*[-–:]|\s+)(.*)$/i.exec(l);
   if(h&&explicitDates(h[2]).length===1){recordDay(+h[1],explicitDates(h[2])[0],p);headingIndex=i;
    const area=/^([^\d]+?)\s*[-–]\s*(?:[A-Za-z]+\s+\d|\d)/.exec(h[2]);if(area)dayAreas.set(day,clean(area[1]));continue}
   if(h&&/^day\s*\d{1,2}\s*[:–-]\s+\S/i.test(l)&&!explicitDates(h[2]).length&&!/^(?:Departure|Arrival)$/i.test(h[2])){recordDay(+h[1],'',p);headingIndex=i;add(day,h[2],p);continue}
   if(!day)continue;
   if(/^duration\s*:/i.test(l)&&prev&&dayPage===p&&headingIndex>=0&&i-headingIndex>=2&&i-headingIndex<=5){
    const title=ls.slice(headingIndex+1,i).join(' ');const r=add(day,title,p,minuteDuration(l));
    if(r){const pickup=ls.slice(i+1,i+10).find(x=>/^[• ]*pickup\s*:/i.test(x));const t=/\bat\s+(\d{1,2}):([0-5]\d)\s*(AM|PM)\b/i.exec(pickup||'');if(t&&+t[1]>=1&&+t[1]<=12)r.time=String(+t[1]%12+(t[3].toUpperCase()==='PM'?12:0)).padStart(2,'0')+':'+t[2]}continue
   }
   if(/^activity\s*[•·|]/i.test(l)&&next){const r=add(day,next,p,minuteDuration(l));if(r){const time=ls.slice(i+2,i+30).find(x=>/^time slot\b/i.test(x));const t=/(?:^|\s)([01]\d|2[0-3]):([0-5]\d)\s*[-–]/.exec(time||'');if(t)r.time=t[1]+':'+t[2]}continue}
   if(/^hotel\s*[•·|]/i.test(l)&&next){const continuation=ls[i+2]||'',v=rowTitle(next+(/^[A-Za-z][A-Za-z ]{1,30}$/.test(continuation)&&!/^inclusions?$/i.test(continuation)?' '+continuation:''));if(v){stays.push({value:v,page:p});add(day,'Check in: '+v,p,'','','stay')}continue}
   if(/^private (?:airport )?transfers?\s+(?:from|to)\b/i.test(l)&&ls.slice(i+1,i+4).some(x=>/^private transfer$/i.test(x))){
    const continuation=ls[i+1]||'',title=l+(/^(?:international airport|domestic airport|airport|hotel|resort)\b/i.test(continuation)?' '+continuation:'');
    const r=add(day,title,p,minuteDuration(title),'','transfer');if(r)r.category='transport';continue
   }
   if(/^(?:day at leisure|check\s*out(?: from)?\b|checkout\b)/i.test(l)){add(day,l,p);continue}
   if(/^day meals\s*/i.test(l)){
    const v=l.replace(/^day meals\s*:?\s*/i,'');if(/^(?:breakfast|lunch|dinner)\b/i.test(v))add(day,v,p);continue
   }
   if(/^activity\s*:/i.test(l)){add(day,l.replace(/^activity\s*:\s*/i,''),p);continue}
  }
 }
 let start='',end='',datePage=0;
 if(dates.length){const unique=new Set(dates.map(d=>d.start+'|'+d.end));if(unique.size===1){({start,end,page:datePage}=dates[0])}else notice('Conflicting quoted travel dates; enter the correct start and end.')}
 const dayPairs=[...dayDates.entries()].sort((a,b)=>a[0]-b[0]);
 if(dayPairs.some(([,d])=>d==='!')){start=end='';notice('Check conflicting dates before saving.')}
 else if(dayPairs.length){const d1=dayPairs[0],last=dayPairs.at(-1),base=addDate(d1[1],1-d1[0]);const consistent=dayPairs.every(([n,d])=>addDate(base,n-1)===d);
  if(!consistent||(start&&start!==base)||(end&&last[1]>end)){start=end='';notice('Day headings and trip dates disagree; correct the dates in review.')}
  else if(!start&&!dates.length&&d1[0]===1&&last[0]>1){start=base;end=last[1];datePage=0}
 }
 if(start&&end&&(end<start||dateDays(start,end)>31)){start=end='';notice('Trip dates are outside the supported 1–31 day range.')}
 const one=(v,label)=>{const uniq=new Set(v.map(x=>key(x.value)));if(uniq.size===1)return v[0];if(uniq.size>1)notice('Conflicting '+label+' suggestions; enter the correct value.');return {value:'',page:0}};
 const dest=one(destinations,'destination'),trav=one(travellers,'traveller count');
 // Supplemental explicitly named flight routes and hotel table rows from quote layouts.
 if(start&&end){
  for(let pi=0;pi<pages.length;pi++){
   const ls=pages[pi].map(clean).filter(Boolean),p=pi+1;
   if(ls.some(l=>/^flight details$/i.test(l))){
    for(let i=0;i<ls.length;i++){
     const from=/^([A-Z]{3})\s+to\b/.exec(ls[i]);if(!from)continue;
     const to=ls.slice(i+1,i+6).map(l=>/^([A-Z]{3})(?:\s|$)/.exec(l)).find(Boolean);
     const arrow=ls.slice(Math.max(0,i-1),i+5).find(l=>/\d\d\/\d\d\/\d{4}.*(?:➞|→)/.test(l));
     const dt=/\b(\d\d)\/(\d\d)\/(\d{4}),?\s+([01]\d|2[0-3]):([0-5]\d)/.exec(arrow||'');
     if(!to||!dt)continue;
     // Numeric travel date is accepted only if the independently extracted trip range agrees.
     const date=civil(+dt[3],+dt[2],+dt[1]),alternative=civil(+dt[3],+dt[1],+dt[2]);
     if(date&&date>=start&&date<=end&&(!alternative||alternative===date||alternative<start||alternative>end))add(dateDays(start,date),'Flight '+from[1]+' to '+to[1],p,'',dt[4]+':'+dt[5],'flight');
    }
   }
   if(ls.some(l=>/^accommodation details$/i.test(l))){
    for(let i=0;i<ls.length;i++){
     const name=/^(.{3,100}?)\s+[1-5]\s*[★⭐]/u.exec(ls[i]);if(!name)continue;
     const prev=ls[i-1]||'',nearby=ls.slice(i,i+5).join(' '),d=/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{1,2})\s*[-–]/i.exec(nearby);
     if(!d)continue;
     const date=civil(+start.slice(0,4),MONTHS.indexOf(d[1].toLowerCase())+1,+d[2]);if(!date||date<start||date>end)continue;
     const n=dateDays(start,date),area=dayAreas.get(n)||'';let title=name[1];
     if(/\bby$/i.test(prev)&&area&&key(title).startsWith(key(area)+' '))title=prev+' '+title.slice(area.length).trim();
     const v=rowTitle(title);if(!v)continue;stays.push({value:v,page:p});add(n,'Check in: '+v,p,'','','stay')
    }
   }
  }
 }
 if(start&&end&&overviewHints.length){
  const n=dateDays(start,end),ret=overviewHints.find(r=>/^hotel.*to airport\b/i.test(r.title));
  const checkout=overviewHints.find(r=>/^check\s*out/i.test(r.title)||/^checkout/i.test(r.title));
  if(ret){const conflicting=rows.filter(r=>r.day===n&&r.kind==='transfer'&&/airport.*to hotel/i.test(r.title));
   if(conflicting.length){for(const r of conflicting)rows.splice(rows.indexOf(r),1);notice('Return-transfer details repeat the arrival direction; the overview suggests hotel to airport. Verify with the provider.')}
   if(!rows.some(r=>r.day===n&&/hotel.*to airport/i.test(r.title)))add(n,ret.title,ret.page,'','','transfer')
  }
  if(checkout&&!rows.some(r=>r.day===n&&/^check\s*out/i.test(r.title)))add(n,checkout.title,checkout.page);
 }
 if(!rows.length)notice('No reliable day-wise activities were detected. Add or correct items manually.');
 if(!dest.value)notice('Destination needs your confirmation.');
 if(!start||!end)notice('Enter the trip dates; dates are never guessed from ambiguous text.');
 if(!trav.value)notice('Enter the number of travellers.');
 const priceReview=parsePriceReview(pages,notice),quote=priceReview.quote;
 stays.push(...priceReview.stays);
 const arrival=one(priceReview.arrivals,'arrival point');
 if(rows.some(r=>!r.minutes||!r.time))notice('Unspecified times and durations stay unknown. Review trip planning warnings after creation.');
 const stay=stays.length&&new Set(stays.map(x=>key(x.value))).size===1?stays[0]:{value:'',page:0};if(stays.length>1&&!stay.value)notice('Multiple accommodations found; separate stay items are retained. No single stay anchor was assumed.'); // multiple stays remain itinerary rows; no arbitrary anchor
 if(pages.some(x=>!x.length))notice('Some PDF pages contain no readable text. Confirm that no planned entries are missing.');
 return {destination:dest.value,destinationPage:dest.page,start,end,datePage,startPage:datePage||dayDatePages.get(1)||0,endPage:datePage||(start&&end?dayDatePages.get(dateDays(start,end)):0)||0,travellers:trav.value,travellerPage:trav.page,stay:stay.value,stayPage:stay.page,arrival:arrival.value,arrivalPage:arrival.page,arrivalType:arrival.type||'',quote,inclusiveQuote:priceReview.inclusiveQuote,costs:priceReview.costs,notices,items:rows.sort((a,b)=>a.day-b.day||a.page-b.page).map(({key,...r})=>r)};
}
export async function extractPdf(file,signal){
 if(!file||!Number.isInteger(file.size)||file.size<8||file.size>LIMITS.bytes||!(/\.pdf$/i.test(file.name||'')))throw Error('file-limit');
 if(signal?.aborted)throw Error('cancelled');
 const buffer=await file.arrayBuffer();if(signal?.aborted)throw Error('cancelled');
 const data=new Uint8Array(buffer);if(String.fromCharCode(...data.subarray(0,5))!=='%PDF-')throw Error('not-pdf');
 // Hash only for local duplicate prevention; the original file is never stored.
 const fingerprint=globalThis.crypto?.subtle?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),x=>x.toString(16).padStart(2,'0')).join(''):'';
 let pdfjs;try{pdfjs=await import('./vendor/pdfjs-5.6.205/pdf.min.mjs')}catch{throw Error(signal?.aborted?'cancelled':'parser-load-unavailable')}if(signal?.aborted)throw Error('cancelled');
 let port,worker,task,timer,abort,rejectStop;
 try{
  port=new Worker(new URL('./pdf-import-worker.mjs',import.meta.url),{type:'module',name:'travel-itinerary-text'});
  const ready=new Promise(resolve=>{const onMessage=e=>{if(e.data?.tcPdfWorkerReady===true){port.removeEventListener('message',onMessage);resolve()}};port.addEventListener('message',onMessage)});
  const stop=new Promise((_,reject)=>{rejectStop=reject;abort=()=>reject(Error('cancelled'));signal?.addEventListener('abort',abort,{once:true});timer=setTimeout(()=>reject(Error('time-limit')),LIMITS.ms);port.addEventListener('error',()=>reject(Error('parser-unavailable')),{once:true})});
  const work=(async()=>{await ready;if(signal?.aborted)throw Error('cancelled');worker=pdfjs.PDFWorker.create({port});task=pdfjs.getDocument({data,worker,stopAtErrors:true,isEvalSupported:false,useWasm:false,useWorkerFetch:false,enableXfa:false,disableFontFace:true,useSystemFonts:false,isOffscreenCanvasSupported:false,isImageDecoderSupported:false,disableRange:true,disableStream:true,disableAutoFetch:true,maxImageSize:0,verbosity:0});
   task.onPassword=()=>rejectStop(Error('password'));
   const doc=await task.promise;if(doc.numPages<1||doc.numPages>LIMITS.pages)throw Error('page-limit');
   const pages=[];let chars=0,count=0;
   for(let i=1;i<=doc.numPages;i++){if(signal?.aborted)throw Error('cancelled');const p=await doc.getPage(i),text=await p.getTextContent();count+=text.items.length;if(count>LIMITS.items)throw Error('text-limit');
    const lines=linesFromItems(text.items);chars+=lines.join('').length;if(chars>LIMITS.chars)throw Error('text-limit');pages.push(lines);p.cleanup();
   }if(chars<20)throw Error('no-text');return {...parseItineraryPages(pages),fingerprint};
  })();
  return await Promise.race([work,stop]);
 }finally{clearTimeout(timer);if(abort)signal?.removeEventListener('abort',abort);try{void task?.destroy().catch(()=>{})}catch{}try{worker?.destroy()}catch{}port?.terminate()}
}
