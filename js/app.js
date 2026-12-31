/* PR-014: region-scoped destination discovery and suitability on PR-013A.
   Keeps the existing HTML shell, navigation, storage key and all previous flows. */
const content = document.getElementById('content');
const STORAGE_KEY = 'travelCompanion.pr004.v1';
/* PR-011: optional, explicit preferences, never inferred from identity or age. */
const DNA_FIELDS=Object.freeze({
 pace:{label:'Preferred pace',choices:{relaxed:'Slow and relaxed',balanced:'Balanced',packed:'More activities'}},
 focus:{label:'Favourite experience',choices:{sightseeing:'History and sights',nature:'Nature',adventure:'Adventure',culture:'Local culture',food:'Food',shopping:'Markets',leisure:'Beaches and leisure',relaxation:'Rest and cafés'}},
 walking:{label:'Walking comfort',choices:{low:'Prefer minimal walking',moderate:'Moderate walking',high:'Happy with longer walks'}},
 access:{label:'Access needs',choices:{stepfree:'Prefer step-free access'}},
 transport:{label:'Preferred transport',choices:{car:'Car / self-drive',taxi:'Taxi',public:'Public transport',walk:'Walking'}},
 diet:{label:'Food preference',choices:{vegetarian:'Vegetarian',vegan:'Vegan',jain:'Jain food',halal:'Halal food',unrestricted:'No dietary preference'}},
 cost:{label:'Cost preference',choices:{budget:'Keep costs low',moderate:'Moderate',premium:'Flexible for comfort'}},
 daily:{label:'Maximum activity time + gaps per day',choices:{120:'2 hours',240:'4 hours',360:'6 hours',480:'8 hours'}},
 visit:{label:'Maximum time per activity',choices:{60:'1 hour',90:'1½ hours',120:'2 hours',180:'3 hours'}},
 buffer:{label:'Minimum gap between activities',choices:{15:'15 minutes',30:'30 minutes',45:'45 minutes',60:'60 minutes'}}
});
function validDna(v){return plainRecord(v)&&Object.keys(v).every(k=>Object.hasOwn(DNA_FIELDS,k)&&typeof v[k]==='string'&&(v[k]==='none'||Object.hasOwn(DNA_FIELDS[k].choices,v[k])));}
function dnaData(v){return validDna(v)?Object.fromEntries(Object.entries(v)):{};}
function effectiveDna(){
 const merged={...dnaData(state.travelDNA),...dnaData(state.trip.dna)};
 return Object.fromEntries(Object.entries(merged).filter(([,v])=>v!=='none'));
}
function hasDna(){return Object.keys(effectiveDna()).length>0;}
const seed = {
  schemaVersion: 1,
  trip: { id: 'demo-goa-001', name: 'Goa getaway', dates: '12–16 January', type: 'Family trip', destination: 'Goa', travellerType: 'family', pace: 'balanced', interests: ['sightseeing','food','leisure'], budgetRange: 'moderate', travellerCount: 4 },
  activities: [
    { id: 'act-1', title: 'Visit Fort Aguada', timing: 'Morning · Sightseeing', status: 'Completed', dayDate: '', startTime: '09:00', durationMinutes: 120, category: 'sightseeing' },
    { id: 'act-2', title: 'Family lunch', timing: 'Afternoon · Food', status: 'Planned', dayDate: '', startTime: '13:00', durationMinutes: 75, category: 'food' },
    { id: 'act-3', title: 'Sunset at Candolim Beach', timing: 'Evening · Leisure', status: 'Planned', dayDate: '', startTime: '17:00', durationMinutes: 90, category: 'leisure' }
  ],
  savedPlaces: [], issues: [], retrospectives: [],
  memories: [{ id: 'mem-demo-1', text: 'Allow extra time between family activities.', source: 'Goa trip · Example lesson', approved: false, demo: true }],
  feedback: [], tripArchive: []
};
function clone(value) { return JSON.parse(JSON.stringify(value)); }
function blankState(){
 const clean=clone(seed);clean.trip={...clean.trip,id:id('trip'),name:'My new trip',destination:'',dates:'',startDate:'',endDate:'',travellerCount:1};clean.activities=[];clean.memories=[];return clean;
}
/* PR-009C: treat persisted content as untrusted input. Refuse damaged records,
   preserve the original bytes, and detect conflicting local writes. */
const MAX_RECORD_CHARS=2000000,MAX_ROWS=5000;
const RECORD_LISTS=['activities','savedPlaces','issues','retrospectives','memories','feedback','tripArchive'];
const BLOCKED_KEYS=new Set(['__proto__','prototype','constructor']);
let storageReadFailed=false,hadSavedData=false,demoMode=false,realSession=null,temporaryMode=false,temporarySession=null,lastKnownRaw=null;
function plainRecord(x){return !!x&&typeof x==='object'&&!Array.isArray(x);}
function validJsonTree(x,depth=0,budget={nodes:0}){
 if(++budget.nodes>80000||depth>16)return false;
 if(x===null||typeof x==='boolean')return true;
 if(typeof x==='number')return Number.isFinite(x);
 if(typeof x==='string')return x.length<=20000;
 if(Array.isArray(x))return x.length<=MAX_ROWS&&x.every(v=>validJsonTree(v,depth+1,budget));
 if(!plainRecord(x))return false;
 const keys=Object.keys(x);return keys.length<=250&&keys.every(k=>k.length<=240&&!BLOCKED_KEYS.has(k)&&validJsonTree(x[k],depth+1,budget));
}
function fieldsAreStrings(obj,fields){return fields.every(k=>obj[k]==null||typeof obj[k]==='string');}
function optionalBool(obj,key){return obj[key]==null||typeof obj[key]==='boolean';}
function optionalNumeric(obj,key){return obj[key]==null||((typeof obj[key]==='number'||typeof obj[key]==='string')&&String(obj[key]).trim()!==''&&Number.isFinite(Number(obj[key])));}
function validDateValue(s){if(s==null||s==='')return true;if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===s;}
function validClock(s){return s==null||s===''||(typeof s==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s));}
const JOURNEY_OUTCOMES=Object.freeze({completed:'Completed',cancelled:'Cancelled',postponed:'Postponed'});
/* PR-017A–D: optional trip-scoped budget ledger. No exchange-rate, booking,
   payment, banking or network integration. Integer minor units only. */
const BUDGET_CURRENCIES=Object.freeze({INR:2,USD:2,EUR:2,GBP:2,AED:2,SGD:2,THB:2,JPY:0});
const BUDGET_CATEGORIES=Object.freeze({stay:'Accommodation',transport:'Transport',food:'Food',experiences:'Experiences',shopping:'Shopping',misc:'Miscellaneous'});
const BUDGET_STATUS=Object.freeze({open:'Open / estimated',settled:'Settled','cancelled-pending':'Cancelled · settlement pending','cancelled-settled':'Cancelled · settled'});
const BUDGET_MAX=1000000000000,BUDGET_LIMIT=150,BUDGET_OPTION_LIMIT=60;
let budgetEditor=null;
const budgetInt=(v)=>Number.isSafeInteger(v)&&v>=0&&v<=BUDGET_MAX;
const budgetNullable=v=>v===null||budgetInt(v);
const budgetKeys=(v,keys)=>plainRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const budgetText=(v,max=160)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
const budgetId=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,180}$/.test(v);
const budgetSettled=e=>e.status==='settled'||e.status==='cancelled-settled';
function budgetBasisValid(b){return budgetKeys(b,['party','rooms','nights'])&&Number.isInteger(b.party)&&b.party>=1&&b.party<=100&&Number.isInteger(b.rooms)&&b.rooms>=0&&b.rooms<=50&&Number.isInteger(b.nights)&&b.nights>=0&&b.nights<=365&&((b.rooms===0&&b.nights===0)||(b.rooms>0&&b.nights>0));}
function budgetEntryValid(e){
 return budgetKeys(e,['id','label','category','date','link','anchor','estimate','paid','refund','status','basis'])&&budgetId(e.id)&&budgetText(e.label)&&typeof e.category==='string'&&Object.hasOwn(BUDGET_CATEGORIES,e.category)&&typeof e.date==='string'&&validDateValue(e.date)&&typeof e.link==='string'&&(e.link===''||e.link==='stay'||e.link==='arrival'||(/^activity:/.test(e.link)&&budgetId(e.link.slice(9))))&&typeof e.anchor==='string'&&e.anchor.length<=2000&&(!e.link?e.anchor==='':!!e.anchor)&&budgetNullable(e.estimate)&&budgetNullable(e.paid)&&budgetInt(e.refund)&&e.refund<=(e.paid??0)&&typeof e.status==='string'&&Object.hasOwn(BUDGET_STATUS,e.status)&&(!budgetSettled(e)||e.paid!==null)&&(e.basis===null||budgetBasisValid(e.basis));
}
function budgetBaselineValid(b){
 return budgetKeys(b,['at','allocation','known','unknown','categories'])&&typeof b.at==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(b.at)&&Number.isFinite(Date.parse(b.at))&&budgetInt(b.allocation)&&b.allocation>0&&Number.isSafeInteger(b.known)&&b.known>=0&&b.known<=BUDGET_MAX*BUDGET_LIMIT&&Number.isInteger(b.unknown)&&b.unknown>=0&&b.unknown<=MAX_ROWS+2*BUDGET_LIMIT+2&&budgetKeys(b.categories,Object.keys(BUDGET_CATEGORIES))&&Object.values(b.categories).every(v=>Number.isSafeInteger(v)&&v>=0&&v<=BUDGET_MAX*BUDGET_LIMIT)&&Object.values(b.categories).reduce((a,v)=>a+v,0)===b.known;
}
function validPackageReview(q){
 return budgetKeys(q,['base','inclusive','selectedBase','coverage'])&&budgetNullable(q.base)&&budgetNullable(q.inclusive)&&budgetNullable(q.selectedBase)&&
 (q.base===null||q.base>0)&&(q.inclusive===null||q.inclusive>0)&&(q.base===null||q.inclusive===null||q.inclusive>=q.base)&&
 Array.isArray(q.coverage)&&q.coverage.length<=MAX_ROWS+2&&new Set(q.coverage.map(x=>x?.key)).size===q.coverage.length&&q.coverage.every(x=>budgetKeys(x,['key','anchor','entryId','entryLabel','entryCategory'])&&typeof x.key==='string'&&(x.key==='stay'||x.key==='arrival'||(x.key.startsWith('activity:')&&budgetId(x.key.slice(9))))&&typeof x.anchor==='string'&&x.anchor.length>0&&x.anchor.length<=2000&&budgetId(x.entryId)&&budgetText(x.entryLabel)&&typeof x.entryCategory==='string'&&Object.hasOwn(BUDGET_CATEGORIES,x.entryCategory));
}
function validBudgetPlan(p){
 const keys=['version','currency','total','originalTotal','reserve','entries','options','baseline','reference'];
 const optional=['packageReview','settlements','finalCosts'].filter(k=>plainRecord(p)&&Object.hasOwn(p,k));
 if(!budgetKeys(p,[...keys,...optional])||(Object.hasOwn(p,'packageReview')&&!validPackageReview(p.packageReview))||p.version!==1||typeof p.currency!=='string'||!Object.hasOwn(BUDGET_CURRENCIES,p.currency)||!budgetInt(p.total)||p.total===0||!budgetInt(p.originalTotal)||p.originalTotal===0||!budgetInt(p.reserve)||p.reserve>p.total||!Array.isArray(p.entries)||p.entries.length>BUDGET_LIMIT||!p.entries.every(budgetEntryValid)||!Array.isArray(p.options)||p.options.length>BUDGET_OPTION_LIMIT||!(p.baseline===null||budgetBaselineValid(p.baseline))||typeof p.reference!=='boolean')return false;
 const ids=new Set(p.entries.map(e=>e.id)),links=p.entries.filter(e=>e.link).map(e=>e.link);
 return ids.size===p.entries.length&&new Set(links).size===links.length&&validBudgetSettlements(p)&&validBudgetFinalCosts(p)&&p.options.every(o=>budgetKeys(o,['id','entryId','label','amount','basis','anchor'])&&budgetId(o.id)&&ids.has(o.entryId)&&budgetText(o.label)&&budgetInt(o.amount)&&budgetBasisValid(o.basis)&&typeof o.anchor==='string'&&o.anchor.length<=2000)&&new Set(p.options.map(o=>o.id)).size===p.options.length;
}
/* PR-021D.2: a payment remains an ordinary cost record; this optional relation
   makes it a payment against a single existing estimate rather than another obligation. */
function validBudgetSettlements(p){
 if(!Object.hasOwn(p,'settlements'))return true;
 const rows=p.settlements;if(!Array.isArray(rows)||rows.length<1||rows.length>=BUDGET_LIMIT)return false;
 if(!rows.every(x=>budgetKeys(x,['paymentId','estimateId'])&&budgetId(x.paymentId)&&budgetId(x.estimateId)&&x.paymentId!==x.estimateId))return false;
 const children=new Set(rows.map(x=>x.paymentId));if(children.size!==rows.length||p.packageReview?.coverage.some(x=>children.has(x.entryId)))return false;
 const entries=new Map(p.entries.map(e=>[e.id,e]));
 return rows.every(x=>{const child=entries.get(x.paymentId),parent=entries.get(x.estimateId);return child&&parent&&!children.has(parent.id)&&child.paid!==null&&parent.estimate!==null&&child.category===parent.category;});
}
function budgetPaymentParent(p,key){return (p.settlements||[]).find(x=>x.paymentId===key)?.estimateId||'';}
function budgetPayments(p,key){return p.entries.filter(e=>budgetPaymentParent(p,e.id)===key);}
function budgetParentCandidates(p,child=null){return p.entries.filter(e=>e.id!==child?.id&&!budgetPaymentParent(p,e.id)&&e.estimate!==null&&!e.status.startsWith('cancelled')&&(!child||e.category===child.category));}
function budgetCombinedNet(p,e){const children=budgetPayments(p,e.id);return children.length?(budgetNet(e)??0)+children.reduce((n,c)=>n+(budgetNet(c)??0),0):budgetNet(e);}
/* PR-021D.3: legacy 'settled' below estimate is ambiguous. Require a
   deliberate final-cost confirmation bound to the exact estimate and net paid.
   No migration or write occurs on read; cancellation semantics are unchanged. */
function budgetFinalCostMatches(p,x){
 const e=p.entries.find(r=>r.id===x.entryId);
 return !!(e&&!budgetPaymentParent(p,e.id)&&e.status==='settled'&&budgetInt(e.estimate)&&e.estimate===x.estimate&&budgetCombinedNet(p,e)===x.paid&&x.paid<x.estimate);
}
function validBudgetFinalCosts(p){
 if(!Object.hasOwn(p,'finalCosts'))return true;
 const rows=p.finalCosts;
 return Array.isArray(rows)&&rows.length>0&&rows.length<=BUDGET_LIMIT&&rows.every(x=>budgetKeys(x,['entryId','estimate','paid'])&&budgetId(x.entryId)&&budgetInt(x.estimate)&&budgetInt(x.paid)&&budgetFinalCostMatches(p,x))&&new Set(rows.map(x=>x.entryId)).size===rows.length;
}
function budgetHasFinalCost(p,e){return (p.finalCosts||[]).some(x=>x.entryId===e.id&&budgetFinalCostMatches(p,x));}
function budgetPruneFinalCosts(p){
 const rows=(p.finalCosts||[]).filter(x=>budgetFinalCostMatches(p,x));
 if(rows.length)p.finalCosts=rows;else delete p.finalCosts;
}
function budgetConfirmFinalCost(p,e,c){
 const paid=budgetCombinedNet(p,e);
 if(paid===null)return false;
 if(e.estimate!==null&&paid<e.estimate&&!budgetHasFinalCost(p,e)){
  if(!confirm('Confirm final cost for '+e.label+'? Original estimate '+budgetMoney(e.estimate,c)+', net paid '+budgetMoney(paid,c)+'. Confirm this is the entire final cost and nothing more is due. The original estimate stays saved.'))return false;
  e.status='settled';p.finalCosts=[...(p.finalCosts||[]).filter(x=>x.entryId!==e.id),{entryId:e.id,estimate:e.estimate,paid}];
 }
 return true;
}
function budgetEffectiveSettled(p,e){
 if(e.status.startsWith('cancelled'))return e.status==='cancelled-settled';
 const paid=budgetCombinedNet(p,e);
 return paid!==null&&(e.estimate===null?e.status==='settled':paid>=e.estimate||budgetHasFinalCost(p,e));
}
function budgetNeedsFinalReview(p,e){return e.status==='settled'&&e.estimate!==null&&budgetCombinedNet(p,e)<e.estimate&&!budgetHasFinalCost(p,e);}
function budgetPaymentStatus(p,e){
 if(e.status.startsWith('cancelled'))return BUDGET_STATUS[e.status];
 if(budgetEffectiveSettled(p,e))return 'Fully paid';
 const paid=budgetCombinedNet(p,e);
 return paid===null?'Payment not entered':paid===0?'Not paid':e.estimate===null?'Payment recorded · estimate unknown':'Partially paid';
}
function budgetCombinedForecast(p,e){const paid=budgetCombinedNet(p,e);return budgetEffectiveSettled(p,e)?paid:e.estimate===null?null:Math.max(e.estimate,paid??0);}
function budgetCanCompare(p,e){return !budgetPaymentParent(p,e.id)&&!e.status.startsWith('cancelled')&&!budgetEffectiveSettled(p,e);}
function budgetCanReclassify(p,e){return !!e&&e.paid!==null&&e.paid>0&&!budgetPayments(p,e.id).length&&!p.packageReview?.coverage.some(x=>x.entryId===e.id)&&budgetParentCandidates(p,e).length>0;}
function budgetSetSettlement(p,paymentId,estimateId){
 const rows=(p.settlements||[]).filter(x=>x.paymentId!==paymentId);if(estimateId)rows.push({paymentId,estimateId});
 if(rows.length)p.settlements=rows;else delete p.settlements;
}
function budgetParseMoney(s,currency){
 if(!Object.hasOwn(BUDGET_CURRENCIES,currency)||typeof s!=='string')return undefined;
 s=s.trim();if(s==='')return null;
 const n=BUDGET_CURRENCIES[currency],m=/^(\d{1,13})(?:\.(\d{1,2}))?$/.exec(s);
 if(!m||(m[2]||'').length>n)return undefined;
 const v=Number(m[1])*10**n+Number((m[2]||'').padEnd(n,'0'));
 return budgetInt(v)?v:undefined;
}
function budgetInputMoney(v,c){if(v===null||v===undefined)return '';const n=BUDGET_CURRENCIES[c];return (v/10**n).toFixed(n);}
function budgetMoney(v,c){
 if(v===null||v===undefined)return 'Not entered';
 return new Intl.NumberFormat(c==='INR'?'en-IN':'en-US',{style:'currency',currency:c,currencyDisplay:'code',minimumFractionDigits:BUDGET_CURRENCIES[c],maximumFractionDigits:BUDGET_CURRENCIES[c]}).format(v/10**BUDGET_CURRENCIES[c]);
}
function budgetNet(e){return e.paid===null?null:e.paid-e.refund;}
function budgetForecast(e){return budgetCombinedForecast({entries:[e]},e);}
function budgetCategoryForActivity(a){
 const category=String(a.category||'').trim().toLowerCase(),title=String(a.title||'').trim().toLowerCase();
 if(['stay','hotel','accommodation','lodging'].includes(category)||/\b(?:hotel|resort|hostel|accommodation|guesthouse)\s+(?:check[ -]?in|check[ -]?out)\b/.test(title))return 'stay';
 if(['transport','arrival','transfer','flight','train','bus','taxi','transit'].includes(category)||/\b(?:airport|station|bus terminal)\s+(?:pick[ -]?up|drop[ -]?off|transfer)\b|\b(?:transfer to|transfer from)\b/.test(title))return 'transport';
 return category==='food'?'food':category==='shopping'?'shopping':'experiences';
}
function budgetLinks(t,activities){
 const links=activities.filter(a=>budgetId(a.id)).map(a=>({key:'activity:'+a.id,anchor:JSON.stringify([a.id,a.title||'',a.experience?.destination||'',a.experience?.placeName||'',a.experience?.area||'']),label:a.title||'Untitled activity',category:budgetCategoryForActivity(a),date:a.dayDate||'',required:!['Skipped','Postponed'].includes(a.status)}));
 const j=journeyCurrent(t);
 if(j?.stayName)links.push({key:'stay',anchor:JSON.stringify([j.destination,j.stayName,j.stayArea]),label:j.stayName,category:'stay',date:t.startDate||'',required:true});
 if(j?.arrivalName)links.push({key:'arrival',anchor:JSON.stringify([j.destination,j.arrivalName,j.arrivalArea,j.stayName,j.stayArea,j.mode]),label:'Arrival transport · '+j.arrivalName,category:'transport',date:t.startDate||'',required:true});
 return links;
}
function budgetCoverageEntry(e,p=null){return !!e&&(!p||!budgetPaymentParent(p,e.id))&&!e.link&&e.estimate!==null&&e.estimate>0&&!e.status.startsWith('cancelled')&&!/\b(?:TCS|GST|tax(?:es)?|visa|insurance)\b/i.test(e.label);}
function budgetCoverRow(l,e){return {key:l.key,anchor:l.anchor,entryId:e.id,entryLabel:e.label,entryCategory:e.category};}
function budgetCoverage(t,activities){
 const p=t.budgetPlan,links=budgetLinks(t,activities);if(!p?.packageReview)return [];
 return p.packageReview.coverage.filter(x=>links.some(l=>l.key===x.key&&l.anchor===x.anchor)&&p.entries.some(e=>e.id===x.entryId&&e.label===x.entryLabel&&e.category===x.entryCategory&&budgetCoverageEntry(e,p))&&!p.entries.some(e=>e.link===x.key&&budgetPaymentParent(p,e.id)!==x.entryId));
}
function budgetModel(t,activities){
 const p=t.budgetPlan;if(!p)return null;
 const links=budgetLinks(t,activities),byLink=new Map(links.map(l=>[l.key,l])),entryLinks=new Map(p.entries.filter(e=>e.link).map(e=>[e.link,e])),matched=e=>!e.link||byLink.get(e.link)?.anchor===e.anchor;
 const covered=budgetCoverage(t,activities),coveredKeys=new Set(covered.map(x=>x.key));
 const missing=links.filter(l=>l.required&&entryLinks.get(l.key)?.anchor!==l.anchor&&!coveredKeys.has(l.key));
 const orphan=p.entries.filter(e=>!matched(e));
 const categories=Object.fromEntries(Object.keys(BUDGET_CATEGORIES).map(k=>[k,{actual:0,forecast:0,unknown:0}]));
 const days={};for(const l of missing){categories[l.category].unknown++;const d=l.date||'Undated';if(!Object.hasOwn(days,d))days[d]={actual:0,forecast:0,unknown:0};days[d].unknown++;}
 let spent=0,remaining=0,unsettled=0,unknown=missing.length,actualUnknown=0;
 for(const e of p.entries){
  const net=budgetNet(e),isPayment=!!budgetPaymentParent(p,e.id),combined=budgetCombinedNet(p,e),forecast=isPayment?net:budgetCombinedForecast(p,e),known=isPayment?(net??0):(forecast??combined??0);
  const row=categories[e.category],d=e.date||((matched(e)?byLink.get(e.link)?.date:'')||'Undated');
  if(!Object.hasOwn(days,d))days[d]={actual:0,forecast:0,unknown:0};
  const day=days[d];spent+=net??0;
  const due=isPayment?0:known-(combined??0);remaining+=due;
  for(const x of [row,day]){x.actual+=net??0;x.forecast+=(net??0)+due;if(forecast===null)x.unknown++;}
  if(forecast===null)unknown++;
  if(net===null)actualUnknown++;
  if(!isPayment&&!budgetEffectiveSettled(p,e))unsettled++;
 }
 // Unlinked/replaced reservations remain visible and counted. No automatic reassignment.
 const projected=spent+remaining,final=['completed','cancelled'].includes(t.lifecycle)&&unknown===0&&unsettled===0&&actualUnknown===0&&orphan.length===0&&p.entries.length>0;
 return {spent,unspent:p.total-spent,remaining,projected,balance:p.total-projected,available:p.total-p.reserve-projected,unknown,actualUnknown,unsettled,missing,orphan,categories,days,final,covered};
}
function budgetComparable(p,o){
 const e=p.entries.find(x=>x.id===o.entryId);
 return !!(e&&budgetCanCompare(p,e)&&e.estimate!==null&&e.basis&&JSON.stringify(e.basis)===JSON.stringify(o.basis)&&e.anchor===o.anchor);
}
function budgetCompare(t,activities,p,o,projection=null){
 if(!budgetComparable(p,o))return null;
 const e=p.entries.find(x=>x.id===o.entryId),m=projection||budgetModel(t,activities);
 if(m.orphan.some(x=>x.id===e.id))return null;
 const delta=o.amount-e.estimate,projected=m.projected-budgetCombinedForecast(p,e)+Math.max(o.amount,budgetCombinedNet(p,e)??0);
 return {delta,projected,balance:p.total-projected,available:p.total-p.reserve-projected,uncertain:m.unknown>0||m.orphan.length>0};
}

/* PR-018A/B: optional, trip-scoped destination essentials and group coordination.
   No contact directory, personal profiles, live location, sharing or provider requests. */
const READY_KINDS=Object.freeze({pharmacy:'Pharmacy',medical:'Medical facility',transport:'Public transport / taxi point',toilet:'Public toilets / facilities',food:'Food / essentials shop',atm:'ATM / cash point',charging:'Charging / connectivity',information:'Visitor information',other:'Other public essential'});
const READY_PHASES=Object.freeze({before:'Before travel',during:'During travel',after:'After travel'});
const READY_NEEDS=Object.freeze({rest:'Rest breaks',stepFree:'Step-free access',meal:'Meal / water stops',buffer:'Extra time between activities'});
const READY_TEMPLATES=Object.freeze({
 stay:{kind:'essential',phase:'before',label:'Confirm stay and arrival arrangements'},
 documents:{kind:'essential',phase:'before',label:'Check required travel documents and reservations privately'},
 localcontact:{kind:'essential',phase:'before',label:'Verify local emergency contact information from official sources'},
 localessentials:{kind:'essential',phase:'before',label:'Identify public pharmacy, medical facility and transport options'},
 offline:{kind:'essential',phase:'before',label:'Keep offline directions and return travel information'},
 facilities:{kind:'essential',phase:'during',label:'Check food, water, toilets and access at planned places'},
 departure:{kind:'essential',phase:'after',label:'Confirm onward or return arrangements'},
 roles:{kind:'group',phase:'before',label:'Agree who will coordinate transport, stay and essentials'},
 comfort:{kind:'group',phase:'before',label:'Discuss comfort, pace and accessibility needs privately'},
 meet:{kind:'group',phase:'during',label:'Agree a public meeting point and fallback arrangement'},
 breaks:{kind:'group',phase:'during',label:'Allow time for meals, rest and regrouping'},
 check:{kind:'group',phase:'during',label:'Confirm everyone is ready before changing the plan'},
 return:{kind:'group',phase:'after',label:'Check return arrangements and reconcile entered trip costs'}
});
const READY_TASK_LIMIT=60,READY_PLACE_LIMIT=30,READY_ROLE_LIMIT=12;
let readinessEditor=null,readinessTab='essentials';
function readyText(v,max,optional=false){return typeof v==='string'&&v.length<=max&&v===v.trim()&&(optional||v.length>0);}
function readyId(v){return typeof v==='string'&&/^[A-Za-z0-9_-]{1,180}$/.test(v);}
function readyKeys(v,keys){return plainRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));}
function readyDestination(t){const d=String(t?.destination||'').trim();return d.length<=120&&d.toLowerCase()!=='destination to be confirmed'?d:'';}
function newReadiness(){return {version:1,places:[],tasks:[],roles:[],coordination:null};}
function validReadyPlace(v){return readyKeys(v,['id','kind','label','area','destination','checkedOn'])&&readyId(v.id)&&typeof v.kind==='string'&&Object.hasOwn(READY_KINDS,v.kind)&&readyText(v.label,120)&&readyText(v.area,160,true)&&readyText(v.destination,120)&&typeof v.checkedOn==='string'&&validDateValue(v.checkedOn);}
function validReadyRole(v){return readyKeys(v,['id','label'])&&readyId(v.id)&&readyText(v.label,60);}
function validReadyTask(v){
 return readyKeys(v,['id','kind','label','phase','roleId','done','template','destination'])&&readyId(v.id)&&['essential','group'].includes(v.kind)&&readyText(v.label,160)&&typeof v.phase==='string'&&Object.hasOwn(READY_PHASES,v.phase)&&typeof v.roleId==='string'&&(v.roleId===''||readyId(v.roleId))&&typeof v.done==='boolean'&&typeof v.template==='string'&&(v.template===''||(Object.hasOwn(READY_TEMPLATES,v.template)&&READY_TEMPLATES[v.template].kind===v.kind))&&readyText(v.destination,120,true)&&(v.kind==='essential'||v.destination==='');
}
function validReadyCoordination(v){
 return readyKeys(v,['destination','meeting','date','time','fallback','needs'])&&readyText(v.destination,120,true)&&readyText(v.meeting,160,true)&&typeof v.date==='string'&&validDateValue(v.date)&&typeof v.time==='string'&&validClock(v.time)&&readyText(v.fallback,160,true)&&Array.isArray(v.needs)&&v.needs.length<=Object.keys(READY_NEEDS).length&&v.needs.every(n=>typeof n==='string'&&Object.hasOwn(READY_NEEDS,n))&&new Set(v.needs).size===v.needs.length&&((v.date||v.time||v.fallback)?!!v.meeting:true)&&(!v.meeting||!!v.destination)&&!!(v.meeting||v.needs.length);
}
function validReadiness(p){
 if(!readyKeys(p,['version','places','tasks','roles','coordination'])||p.version!==1||!Array.isArray(p.places)||p.places.length>READY_PLACE_LIMIT||!p.places.every(validReadyPlace)||!Array.isArray(p.tasks)||p.tasks.length>READY_TASK_LIMIT||!p.tasks.every(validReadyTask)||!Array.isArray(p.roles)||p.roles.length>READY_ROLE_LIMIT||!p.roles.every(validReadyRole)||!(p.coordination===null||validReadyCoordination(p.coordination)))return false;
 const unique=rows=>new Set(rows.map(x=>x.id)).size===rows.length,roleIds=new Set(p.roles.map(r=>r.id)),templates=p.tasks.filter(x=>x.template).map(x=>x.template);
 return unique(p.places)&&unique(p.tasks)&&unique(p.roles)&&new Set(p.places.map(x=>JSON.stringify([x.kind,x.label.toLowerCase(),x.area.toLowerCase(),x.destination.toLowerCase().replace(/\s+/g,' ')]))).size===p.places.length&&new Set(p.roles.map(r=>r.label.toLowerCase())).size===p.roles.length&&new Set(templates).size===templates.length&&p.tasks.every(x=>!x.roleId||roleIds.has(x.roleId));
}
function readyHasContent(p){return !!(p&&(p.places.length||p.tasks.length||p.roles.length||p.coordination));}
function readySameDestination(value,t){return value.toLowerCase().replace(/\s+/g,' ')===readyDestination(t).toLowerCase().replace(/\s+/g,' ');}
function readyTaskStale(task,t){return task.kind==='essential'&&!readySameDestination(task.destination,t);}
function readyPlaceStale(place,t){return !readySameDestination(place.destination,t);}
function readyMeetingStale(c,t){return !!(c?.meeting&&(!readySameDestination(c.destination,t)||(c.date&&((t.startDate&&c.date<t.startDate)||(t.endDate&&c.date>t.endDate)))));}
function readyModel(t){
 const p=t.readinessPlan||newReadiness(),staleTasks=p.tasks.filter(x=>readyTaskStale(x,t)),stalePlaces=p.places.filter(x=>readyPlaceStale(x,t)),done=p.tasks.filter(x=>x.done&&!readyTaskStale(x,t)).length;
 return {p,done,open:p.tasks.length-done,staleTasks,stalePlaces,meetingStale:readyMeetingStale(p.coordination,t),roles:p.roles.length};
}

function validateTripShape(t){return plainRecord(t)&&(!Object.hasOwn(t,'pdfImportFingerprint')||(typeof t.pdfImportFingerprint==='string'&&/^[a-f0-9]{64}$/.test(t.pdfImportFingerprint)))&&(!Object.hasOwn(t,'readinessPlan')||validReadiness(t.readinessPlan))&&(!Object.hasOwn(t,'budgetPlan')||validBudgetPlan(t.budgetPlan))&&(!Object.hasOwn(t,'lifecycle')||(typeof t.lifecycle==='string'&&Object.hasOwn(JOURNEY_OUTCOMES,t.lifecycle)))&&(!Object.hasOwn(t,'dna')||validDna(t.dna))&&(!Object.hasOwn(t,'locationContext')||validLocationContext(t.locationContext))&&(!Object.hasOwn(t,'discoveryLocationRefs')||(!Object.hasOwn(t,'locationContext')&&validDiscoveryLocationRefs(t.discoveryLocationRefs)))&&(!Object.hasOwn(t,'journeyContext')||validJourneyContext(t.journeyContext))&&fieldsAreStrings(t,['id','name','dates','type','destination','travellerType','pace','budgetRange','startDate','endDate'])&&validDateValue(t.startDate)&&validDateValue(t.endDate)&&optionalNumeric(t,'travellerCount')&&(t.interests==null||(Array.isArray(t.interests)&&t.interests.length<=100&&t.interests.every(v=>typeof v==='string')));}
function validateActivityShape(a){return plainRecord(a)&&(!Object.hasOwn(a,'experience')||validExperience(a.experience))&&(!Object.hasOwn(a,'experienceReview')||validExperienceReview(a.experienceReview))&&(!Object.hasOwn(a,'discoveryPlaceId')||discoveryValidId(a.discoveryPlaceId))&&(!Object.hasOwn(a,'discoveryPlaceRef')||(!Object.hasOwn(a,'discoveryPlaceId')&&validProviderReference(a.discoveryPlaceRef)))&&fieldsAreStrings(a,['id','title','status','dayDate','startTime','timing','category','guideKey','statusReason','statusChangedAt','recommendationReason'])&&validDateValue(a.dayDate)&&optionalNumeric(a,'durationMinutes')&&optionalBool(a,'completionConfirmed')&&optionalBool(a,'generated');}
function validateStateShape(o){
 if(!plainRecord(o)||o.schemaVersion!==1||!validJsonTree(o)||(Object.hasOwn(o,'onboardingComplete')&&typeof o.onboardingComplete!=='boolean'))return false;
 if(Object.hasOwn(o,'trip')&&!validateTripShape(o.trip))return false;
 if(Object.hasOwn(o,'travelDNA')&&!validDna(o.travelDNA))return false;
 if(Object.hasOwn(o,'priorities')&&!validPriorities(o.priorities))return false;
 for(const k of RECORD_LISTS)if(Object.hasOwn(o,k)&&(!Array.isArray(o[k])||!o[k].every(plainRecord)))return false;
 const each=(key,check)=>(o[key]||[]).every(check);
 const rating=r=>r.rating==null||['string','number'].includes(typeof r.rating);
 return each('activities',validateActivityShape)&&each('savedPlaces',r=>fieldsAreStrings(r,['id','name','category','guideKey']))&&each('issues',r=>fieldsAreStrings(r,['id','tripId','category','status','notes','createdAt']))&&each('retrospectives',r=>rating(r)&&fieldsAreStrings(r,['id','tripId','tripName','wentWell','improve','lesson','createdAt','updatedAt']))&&each('feedback',r=>rating(r)&&fieldsAreStrings(r,['id','category','traveller','feature','missing','use','other','createdAt','updatedAt']))&&each('memories',r=>fieldsAreStrings(r,['id','text','source','retrospectiveId'])&&optionalBool(r,'approved')&&optionalBool(r,'demo')&&(!Object.hasOwn(r,'learning')||validLearningRecord(r)))&&each('tripArchive',r=>validateTripShape(r.trip)&&Array.isArray(r.activities)&&r.activities.every(validateActivityShape));
}
function parseTravelData(raw){if(typeof raw!=='string'||raw.length>MAX_RECORD_CHARS)throw new Error('Invalid saved data size');const data=JSON.parse(raw);if(!validateStateShape(data))throw new Error('Invalid saved data structure');return data;}
function loadState(){
 try{
  const raw=localStorage.getItem(STORAGE_KEY)??null;lastKnownRaw=raw;if(raw===null)return blankState();
  hadSavedData=true;const parsed=parseTravelData(raw),base=blankState();
  return {...base,...parsed,trip:{...base.trip,...(parsed.trip||{})}};
 }catch(e){storageReadFailed=true;console.warn('Travel Companion: local records require recovery. Original storage was not changed.');return blankState();}
}
function inAccountMode(){return typeof tcAccount!=='undefined'&&tcAccount.active();}
function accountBusy(){return typeof tcAccount!=='undefined'&&tcAccount.busy();}
function storeMatches(){if(inAccountMode())return true;try{return (localStorage.getItem(STORAGE_KEY)??null)===lastKnownRaw;}catch(e){return false;}}
let state = blankState();
let current = 'entry';
let issue = '';
/* PR-010A.1 | Entry choice is deliberately per tab load. It is not an auth boundary:
   actual guest records remain browser-local; account auth/RLS are unchanged. */
let entryPending=true,entryStage='choose',entryNotice='',entryScratch=false;
function entryAppearance(){
 const device=readUi(false);
 return {...UI_DEFAULTS,mode:device.mode,theme:device.theme,text:device.text,density:device.density,motion:device.motion,sections:Object.create(null),focusedDays:Object.create(null),welcomeDone:false,tourStep:0,tourStatus:'new',personalisationConsent:false};
}
function localTripAvailable(){
 try{return localStorage.getItem(STORAGE_KEY)!==null?'present':'absent';}catch{return 'unavailable';}
}
function recoveryLabel(){return '<button class="btn entry-back" data-action="entryRecover">Recover saved guest trips</button>';}
function pageEntry(){
 const storageStatus=localTripAvailable(),hasPrevious=storageStatus!=='absent';
 return `<section class="panel entry-panel">
 <div class="welcome-hero entry-hero"><span class="welcome-compass" aria-hidden="true">✦</span><h2>Your journey starts here.</h2><p>Plan smarter, discover worthwhile places and make the most of every journey.</p></div>
 ${entryNotice?`<p class="callout" role="status">${esc(entryNotice)}</p>`:''}
 <div class="entry-options">
 <button class="entry-choice primary" data-action="entryGuest"><span class="entry-icon" aria-hidden="true">⌖</span><span><b>Continue as guest</b><small>Start with a blank Home. No account needed.${hasPrevious?(storageStatus==='unavailable'?' Browser storage is unavailable, so changes are temporary.':' This session will be temporary to protect previously saved records.'):''}</small></span><span aria-hidden="true">›</span></button>
 <button class="entry-choice" data-action="entryLogin"><span class="entry-icon" aria-hidden="true">◎</span><span><b>Sign in / Create account</b><small>Access your own journeys and approved preferences with an email code.</small></span><span aria-hidden="true">›</span></button>
 ${hasPrevious?`<div class="entry-recovery"><p class="muted">${storageStatus==='unavailable'?'Browser storage is unavailable. Try recovery only if you previously saved records.':'Previously saved guest records are not opened automatically.'}</p>${recoveryLabel()}</div>`:''}
 ${typeof tcAccount==='undefined'||!tcAccount.enabled()?'<p class="muted entry-note">Online accounts are not connected yet. All guest tools still work.</p>':''}
 </div><p class="muted entry-note">You choose how to continue. Saved guest records are local to this browser; sign-in never uploads them automatically.</p>
 </section>`;
}
function entryBack(){
 if(!entryPending||accountBusy()||inAccountMode())return;
 const previous=navEntries.get(navPosition-1);if(navBrowser()&&navValid(previous)&&previous.page==='entry'){appBack();return;}
 if(typeof tcAccount!=='undefined')tcAccount.resetEntry();
 entryStage='choose';entryNotice='';go('entry',false,true,true);
}
function entryBrand(){if(entryPending){if(current==='account')entryBack();else go('entry',false,true,true);}else go('home');}
function entryLogin(){
 if(!entryPending||accountBusy()||inAccountMode())return;
 entryStage='login';entryNotice='';go('account',false,true,true);
}
function entryGuest(){
 if(!entryPending||accountBusy()||inAccountMode())return;
 if(typeof tcAccount!=='undefined')tcAccount.resetEntry();
 // A guest NEVER activates a previous workspace implicitly. An absent key permits
 // normal local saving; a present/unreadable key gets a protected memory-only session.
 // Never call loadState here; a concurrent write after the presence check is caught
 // by the existing lastKnownRaw/storeMatches guard before any local save.
 const isolated=localTripAvailable()!=='absent';
 activateGuest({recover:false,isolated});
}
function activateGuest({recover,isolated}){
 closeBackup();closeHelpCenter();closeUiSettings();
 storageReadFailed=false;hadSavedData=false;lastKnownRaw=null;temporarySession=null;
 demoMode=false;realSession=null;temporaryMode=isolated;entryScratch=isolated;
 if(recover){state=loadState();ui=readUi();}
 else {state=blankState();ui=isolated?entryAppearance():readUi(false);}
 resetJourneySession();resetProactiveSession();tourActive=false;tourIndex=ui.tourStep;
 uiStorageFailed=false;consentUnsaved=false;privacyNotice='';
 entryPending=false;entryStage='choose';entryNotice='';go('home',false,true,true);
}
function recoverGuest(){
 // Only an explicit recovery on welcome or in the isolated, fresh guest can
 // reveal saved records. Never cross an active account or a sample boundary.
 if(accountBusy()||inAccountMode()||demoMode)return;
 const fromEntry=entryPending&&current==='entry'&&entryStage==='choose';
 const fromFresh=!entryPending&&temporaryMode&&entryScratch;
 if(!fromEntry&&!fromFresh)return;
 if(localTripAvailable()==='absent'){alert('There are no saved guest trips on this browser. Your current session has not changed.');return;}
 if(fromFresh&&!confirm('Recover saved guest trips? Your current temporary session, including its unsaved changes, will be discarded. Previously saved records will be opened without changing them.'))return;
 if(typeof tcAccount!=='undefined')tcAccount.resetEntry();
 activateGuest({recover:true,isolated:false});
}
function enterSignedInHome(){
 if(!inAccountMode())return false;
 entryPending=false;entryStage='choose';entryNotice='';entryScratch=false;resetProactiveSession();
 go('home',false,true,true);return true;
}
function returnToLanding(message=''){
 // Caller has already confirmed any mode switch/unsaved work and signed out if required.
 closeBackup();closeHelpCenter();closeUiSettings();resetJourneySession();resetProactiveSession();tourActive=false;tourIndex=0;
 demoMode=false;realSession=null;temporaryMode=false;temporarySession=null;entryScratch=false;
 storageReadFailed=false;hadSavedData=false;lastKnownRaw=null;state=blankState();ui=entryAppearance();uiStorageFailed=false;consentUnsaved=false;privacyNotice='';
 entryPending=true;entryStage='choose';entryNotice=String(message||'');go('entry',false,true,true);
}
function entryWelcome(){
 if(!pilotCanLeave()||!dnaCanLeave()||!priorityCanLeave())return;
 if(entryPending){entryBack();return;}
 if(inAccountMode()){go('account');return;}
 if(demoMode||temporaryMode||accountBusy()){alert('Exit the sample or temporary session first and wait for account operations to finish.');return;}
 if(current==='trip'&&!tripCanLeave())return;
 if(activeRecordForm()&&!canDiscard(activeRecordForm()))return;
 if(typeof tcAccount!=='undefined')tcAccount.resetEntry();
 returnToLanding();
}

const placeSeed = [
  { name: 'Fort Aguada', category: 'Historic attraction', icon: '🏛️', interest: 'sightseeing', duration: 120, family: true, solo: true },
  { name: 'Candolim Beach', category: 'Beach and leisure', icon: '🏖️', interest: 'leisure', duration: 120, family: true, solo: true },
  { name: 'Local food experience', category: 'Food and culture', icon: '🍽️', interest: 'food', duration: 90, family: true, solo: true },
  { name: 'Nature and scenic outing', category: 'Nature', icon: '🌿', interest: 'nature', duration: 120, family: true, solo: true },
  { name: 'Adventure activity', category: 'Adventure', icon: '🧭', interest: 'adventure', duration: 150, family: false, solo: true },
  { name: 'Local culture walk', category: 'Culture', icon: '🏘️', interest: 'culture', duration: 90, family: true, solo: true },
  { name: 'Shopping and local markets', category: 'Shopping', icon: '🛍️', interest: 'shopping', duration: 90, family: true, solo: true },
  { name: 'Relaxed café or downtime', category: 'Relaxation', icon: '☕', interest: 'relaxation', duration: 60, family: true, solo: true },
  { name: 'Sinquerim Beach', category: 'Beach and leisure', icon: '🏖️', interest: 'leisure', duration: 90, family: true, solo: true },
  { name: 'Calangute Beach', category: 'Beach and leisure', icon: '🌊', interest: 'leisure', duration: 120, family: true, solo: true },
  { name: 'Baga Beach', category: 'Beach and leisure', icon: '🌅', interest: 'leisure', duration: 120, family: true, solo: true },
  { name: 'Reis Magos Fort', category: 'Historic attraction', icon: '🏛️', interest: 'sightseeing', duration: 90, family: true, solo: true },
  /* PR-014: append only; existing numeric indices remain stable. */
  {"name":"Chapora Fort","category":"Historic attraction","icon":"🏛️","interest":"sightseeing","duration":90,"family":false,"solo":true},
  {"name":"Anjuna Beach","category":"Beach and leisure","icon":"🏖️","interest":"leisure","duration":90,"family":true,"solo":true},
  {"name":"Amber Palace","category":"Historic attraction","icon":"🏛️","interest":"sightseeing","duration":150,"family":true,"solo":true},
  {"name":"Hawa Mahal","category":"Historic attraction","icon":"🏛️","interest":"culture","duration":60,"family":true,"solo":true},
  {"name":"Jantar Mantar","category":"Scientific heritage","icon":"☀️","interest":"sightseeing","duration":75,"family":true,"solo":true},
  {"name":"City Palace, Jaipur","category":"Palace and museum","icon":"🏛️","interest":"culture","duration":120,"family":true,"solo":true},
  {"name":"Lohagad Fort","category":"Hill fort","icon":"🥾","interest":"adventure","duration":180,"family":false,"solo":true},
  {"name":"Karla Caves","category":"Ancient heritage","icon":"🏛️","interest":"culture","duration":90,"family":true,"solo":true},
  {"name":"Bhaja Caves","category":"Ancient heritage","icon":"🏛️","interest":"sightseeing","duration":90,"family":false,"solo":true},
  {"name":"Pawna Lake","category":"Lakeside scenery","icon":"🌿","interest":"nature","duration":90,"family":true,"solo":true}
];
const interestOptions = [
  ['sightseeing','Sightseeing'],['nature','Nature'],['adventure','Adventure'],['culture','Culture'],
  ['food','Food'],['shopping','Shopping'],['leisure','Beaches and leisure'],['relaxation','Relaxation']
];
function persist(){
 if(entryPending)return false;
 try{
  const raw=JSON.stringify(state);parseTravelData(raw);
  if(demoMode||temporaryMode)return true; // isolated memory only
  if(inAccountMode())return tcAccount.stage(); // no localStorage write for signed-in records
  if(storageReadFailed){alert('Existing browser data could not be read. Saving is disabled until you recover or explicitly delete it in Privacy & Security.');return false;}
  if(!storeMatches()){alert('Saved data has changed in another tab or is unavailable. Reload before saving; nothing was overwritten.');return false;}
  localStorage.setItem(STORAGE_KEY,raw);lastKnownRaw=raw;hadSavedData=true;return true;
 }catch(e){console.warn('Travel Companion: a local save was blocked.');alert('Unable to save this change. Check input limits and browser storage; your previous saved data is protected.');return false;}
}
function id(prefix) { return prefix+'-'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10)); }
function esc(value) { return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function completedCount() { return state.activities.filter(a => a.status === 'Completed').length; }
function dateRange() {
  if (!state.trip.startDate || !state.trip.endDate) return [];
  const start = new Date(state.trip.startDate + 'T12:00:00');
  const end = new Date(state.trip.endDate + 'T12:00:00');
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return [];
  const days = [];
  for (let d = new Date(start), i = 0; d <= end && i < 31; d.setDate(d.getDate()+1), i++) days.push(new Date(d));
  return days;
}
function dateKey(d) { return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function displayDate(value) { if (!value) return 'Unscheduled'; const d = new Date(value+'T12:00:00'); return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'}); }
function chosenInterests() { return Array.isArray(state.trip.interests) && state.trip.interests.length ? state.trip.interests : ['sightseeing','food','leisure']; }
/* PR-008: curated North Goa catalogue. Public-source facts, original short summaries.
   The catalogue is NOT live inventory. Durations are planning defaults, not factual claims. */
const guideSources={
  candolim:{name:'Goa Tourism · Candolim',url:'https://goa-tourism.com/popular-destination/sunset-candolim/'},
  aguada:{name:'Goa Tourism · Fort Aguada',url:'https://goa-tourism.com/fort/fort-aguada/'},
  aguadaHistory:{name:'Goa Tourism · Aguada heritage',url:'https://goa-tourism.com/siteseeing/fort-aguada/'},
  sinquerim:{name:'Goa Tourism · Sinquerim',url:'https://goa-tourism.com/beach/sinquerim/'},
  calangute:{name:'Goa Tourism · Calangute',url:'https://goa-tourism.com/beach/calangute/'},
  baga:{name:'Goa Tourism · Baga',url:'https://goa-tourism.com/popular-destination/baga/'},
  reis:{name:'Goa Tourism · Reis Magos Fort',url:'https://goa-tourism.com/fort/reis-magos-fort/'},
  coastal:{name:'Goa Tourism · North Goa beach belt',url:'https://goa-tourism.com/guide/calangute-beach-belt/'},
  infrastructure:{name:'Government of Goa · 2019 coastal infrastructure release, p. 2',url:'https://www.goa.gov.in/wp-content/uploads/2019/09/Swadesh-Darshan-Project-Inaugration.pdf#page=2'},
  toilets:{name:'Goa Legislative Assembly · GTDC toilet-block list',url:'https://static.goavidhansabha.gov.in/goalpub/docs/question_docs/file_20fd42b2-2a80-4458-b498-d82584c67e0c.pdf#page=1'},
  audit:{name:'Goa government · Audit report (photo evidence 2024)',url:'https://www.goabudget.gov.in/assets/documents/AuditReports/2025-26/Rep-1-of-2025-CAG.pdf#page=28'},
  transport:{name:'Goa Tourism · Getting around',url:'https://goa-tourism.com/getting-around/'},
  /* PR-014: reviewed public tourism sources; no live requests. */
  chapora:{"name":"Goa Tourism · Chapora Fort","url":"https://goa-tourism.com/fort/chapora-fort/"},
  anjuna:{"name":"Goa Tourism · Anjuna Beach","url":"https://goa-tourism.com/beach/anjuna/"},
  anjunaMarket:{"name":"Goa Tourism · North Goa markets","url":"https://goa-tourism.com/siteseeing/markets-of-north-goa/"},
  goaSeason:{"name":"Goa Tourism · Seasonal climate","url":"https://goa-tourism.com/weather-of-goa/"},
  amber:{"name":"Rajasthan Tourism · Amber Palace","url":"https://www.tourism.rajasthan.gov.in/content/rajasthan-tourism/en/tourist-destinations/amber-palace.html"},
  hawa:{"name":"Rajasthan Tourism · Hawa Mahal","url":"https://www.tourism.rajasthan.gov.in/hawa-mahal.html"},
  jantar:{"name":"Rajasthan Tourism · Jantar Mantar","url":"https://www.tourism.rajasthan.gov.in/jantar-mantar.html"},
  citypalace:{"name":"Rajasthan Tourism · City Palace","url":"https://www.tourism.rajasthan.gov.in/city-palace.html"},
  jaipurSeason:{"name":"Rajasthan Tourism · Visiting seasons","url":"https://www.tourism.rajasthan.gov.in/best-time-to-visit.html"},
  jaipurCluster:{"name":"Rajasthan Tourism · Jaipur","url":"https://www.tourism.rajasthan.gov.in/jaipur.html"},
  lonavala:{"name":"Maharashtra Tourism · Lonavala region","url":"https://maharashtratourism.gov.in/nature/lonavala/"},
  lohagad:{"name":"Maharashtra Tourism · Lohagad Fort","url":"https://maharashtratourism.gov.in/fort/lohagad/"},
  karla:{"name":"Maharashtra Tourism · Buddhist heritage brochure, p. 5","url":"https://www.maharashtratourism.gov.in/wp-content/uploads/2024/07/MH-Leaflet-Buddhist-Heritage-Circuit-Slides.pdf#page=5"},
  bhaja:{"name":"Maharashtra Tourism · Bhaja Caves","url":"https://maharashtratourism.gov.in/cave/bhaja/"}
};
const guideCatalog=[
 {key:'candolim',name:'Candolim Beach',area:'Candolim, North Goa',index:1,tags:['leisure','relaxation','food','adventure'],interests:['beach','sunset','food'],theme:'coast',
 history:'Candolim began as a fishing village. As tourism expanded in Goa from the 1970s, it developed into a lively coastal destination with dining, shopping and beach experiences. The nearby Sinquerim end connects the coast to Goa’s Portuguese-era heritage.',
 famous:'Relaxed beach walks, sunsets, seaside shacks and water-sport experiences.',
 fact:'The coastline links Candolim with Sinquerim and views towards Fort Aguada.',
 sources:['candolim','coastal'],nearby:['sinquerim','aguada','calangute','baga','reis'],
 access:'Goa’s regional options include cabs, buses and rental vehicles. Exact stops, fares and service at this beach are not checked.',
 parking:['Documented','Government’s 2019 project provided parking for cars, buses and two-wheelers. Current prices and spaces are unknown.','infrastructure'],
 toilet:['Documented','Public toilet and washroom blocks are listed; their current condition, hours and charges are unknown.','toilets'],
 food:['Documented','Tourism information describes beach shacks and restaurants. Specific opening hours and menus are not verified.','candolim'],
 accessibility:['Documented','The 2019 project provided accessible access from parking to the beach; present surface condition is unverified.','infrastructure'],
 essentials:['Documented','Drinking-water and tourist information facilities were included in the 2019 project. Current operation is not checked.','infrastructure'],
 visit:'Suggested: 90–120 min. Check current sea conditions, weather and local signs before activities.'},
 {key:'aguada',name:'Fort Aguada',area:'Sinquerim, Candolim, North Goa',index:0,tags:['sightseeing','culture','nature'],interests:['history','heritage','architecture','photography'],theme:'heritage',
 history:'A Portuguese coastal fort from the early 17th century, Aguada guarded the approach to the Mandovi River. It also served ships with fresh water. Its surviving stone fortifications give visitors a glimpse into Goa’s maritime and colonial history.',
 famous:'Historic defensive architecture and expansive sea views towards the Mandovi.',
 fact:'A freshwater spring gave the fort its name, associated with water collection.',
 sources:['aguada','aguadaHistory'],nearby:['sinquerim','candolim','reis','calangute'],
 access:'Goa Tourism describes a motor road from Sinquerim and a shorter, steep footpath. Bus stops and fares are not verified.',
 accessSource:'aguada',
 parking:null,toilet:null,
 food:['Area information','Eateries are described along the approach through Candolim; facilities at the fort itself are not verified.','aguadaHistory'],
 accessibility:['Check before visiting','The shorter walking path is steep; step-free access at the fort is unverified.','aguada'],
 essentials:null,visit:'Suggested: 90–120 min. Check official opening details, entry fees and mobility requirements.'},
 {key:'sinquerim',name:'Sinquerim Beach',area:'Sinquerim, North Goa',index:8,tags:['leisure','relaxation','adventure','nature'],interests:['beach','quiet','photography'],theme:'coast',
 history:'Sinquerim sits at the southern end of the North Goa beach belt, close to the historic Aguada headland. Its coastal setting brings together leisure, marine activities and a view of the heritage landscape.',
 famous:'A quieter coastal stretch and views towards Aguada, with water activities in the area.',
 fact:'Goa Tourism describes a coastal walk connecting this stretch with beaches farther north.',
 sources:['sinquerim','candolim'],nearby:['aguada','candolim','calangute','reis'],
 access:'Road travel is an option across this coastal area; local service and walking access are not verified.',
 parking:null,toilet:null,food:null,accessibility:null,essentials:null,
 visit:'Suggested: 60–90 min. Confirm weather, sea conditions and access before travelling.'},
 {key:'calangute',name:'Calangute Beach',area:'Calangute, North Goa',index:9,tags:['leisure','food','shopping','adventure'],interests:['beach','shopping','food'],theme:'coast',
 history:'Calangute grew into a major tourism hub as Goa’s beach tourism expanded. Hotels, restaurants and shops developed along the coastline towards Baga, making the village a busy base for exploring northern Goa.',
 famous:'Long sandy coastline, tourist services, restaurants and shopping.',
 fact:'Calangute is popularly known as the Queen of Beaches.',
 sources:['calangute','coastal'],nearby:['baga','candolim','sinquerim','aguada'],
 access:'Goa Tourism lists bus and taxi options in the region. Actual timetables, stops and fares require checking.',
 parking:null,
 toilet:['Documented','GTDC’s facility list includes toilets and washrooms at Calangute Beach. Current access, charges and condition are unknown.','toilets'],
 food:['Documented','Tourism information describes restaurants and hotels along the beach. Individual hours are unverified.','calangute'],
 accessibility:null,essentials:['Area information','The tourism guide lists banking and medical facilities in Calangute village; specific locations and hours need checking.','calangute'],
 visit:'Suggested: 90–120 min. Follow current lifeguard advice and check sea conditions.'},
 {key:'baga',name:'Baga Beach',area:'Baga, North Goa',index:10,tags:['leisure','food','adventure','shopping'],interests:['beach','food','music','nightlife'],theme:'coast',
 history:'Baga became well known as tourism spread along the North Goa coast. The beach and creek connect to the Calangute stretch, while dining, nightlife and activities have become central to the area’s visitor experience.',
 famous:'Beach activities, waterside dining, the creek and evening entertainment.',
 fact:'Baga is part of the coastal stretch neighbouring Calangute.',
 sources:['baga','coastal'],nearby:['calangute','candolim','sinquerim','aguada'],
 access:'Regional transport options include taxis, buses and rentals; current stops and fares are unverified.',
 parking:null,toilet:['Documented','A Goa government audit identifies GTDC toilet blocks at Baga locations. Present availability and charges are unverified.','audit'],
 food:['Documented','Goa Tourism describes restaurants around the beach and creek. Individual businesses and hours are not checked.','baga'],
 accessibility:null,essentials:null,visit:'Suggested: 90–120 min. Check current conditions and plan a return journey before evening visits.'},
 {key:'reis',name:'Reis Magos Fort',area:'Verem, Bardez, North Goa',index:11,tags:['sightseeing','culture','nature'],interests:['history','heritage','architecture','photography'],theme:'heritage',
 history:'Reis Magos predates Fort Aguada and was strategically positioned beside the Mandovi. It formed part of the early Portuguese defensive network in Goa. Later restoration preserved its distinctive stone walls and important heritage character.',
 famous:'Restored Portuguese fortifications and views over the Mandovi towards Panaji.',
 fact:'Its reddish stone walls can be seen from the opposite riverbank.',
 sources:['reis'],nearby:['aguada','sinquerim','candolim'],
 access:'The fort is in Verem. Confirm road access, taxi options and bus routes before departure.',
 parking:null,toilet:null,food:null,accessibility:null,essentials:null,
 visit:'Suggested: 60–90 min. Check opening details, entry charges and physical access.'},
 /* PR-014: append stable keys, no persisted-data migration. */
 {"key":"chapora","name":"Chapora Fort","region":"goa","area":"Chapora, North Goa","index":12,"tags":["sightseeing","culture","nature"],"interests":[],"theme":"heritage","history":"The fort occupies a headland near the mouth of the Chapora River. Its hilltop position mattered during Portuguese rule because the river marked a frontier. Today the remaining walls frame a broad coastal landscape.","famous":"River and sea views from a historic hill fort.","fact":"The fort looks towards Vagator and the Chapora River.","sources":["chapora"],"nearby":["anjuna","baga","calangute","reis"],"access":"Goa Tourism describes buses from Mapusa towards Anjuna and Vagator, including a stop near the fort. Confirm actual routes and timings.","accessSource":"chapora","parking":null,"toilet":null,"food":null,"accessibility":["Check before visiting","A climb is described; an alternative step-free route is not verified.","chapora"],"essentials":null,"visit":"Suggested: 60–90 min, excluding transport. Confirm access, daylight and conditions.","reviewed":"2026-12-27","effort":["climb","There is a climb to reach the fort; the approach can be demanding.","chapora"],"fee":null},
 {"key":"anjuna","name":"Anjuna Beach","region":"goa","area":"Anjuna, North Goa","index":13,"tags":["leisure","shopping","culture","relaxation"],"interests":[],"theme":"coast","history":"Anjuna attracted counterculture travellers during the 1960s and 1970s. It subsequently became associated with music and a community market, alongside its natural rocky and sandy shoreline.","famous":"Rocky coves, beach scenery and a well-known flea market.","fact":"The local flea market grew out of a traveller trading tradition. Check its current operating days.","sources":["anjuna","anjunaMarket"],"nearby":["chapora","baga","calangute","candolim"],"access":"Regional road options include taxis and buses; exact last-mile service is not verified.","accessSource":"transport","parking":null,"toilet":null,"food":["Area information","Goa Tourism mentions dining near the market; individual eateries and opening hours are not checked.","anjunaMarket"],"accessibility":null,"essentials":null,"visit":"Suggested: 60–90 min. Confirm market schedule and current beach conditions.","reviewed":"2026-12-27","effort":null,"fee":null},
 {"key":"jaipur-amber","name":"Amber Palace","region":"jaipur","area":"Amer, Jaipur, Rajasthan","index":14,"tags":["sightseeing","culture","nature"],"interests":[],"theme":"heritage","history":"Amber Palace developed as a royal hill complex before Jaipur became the capital. Sandstone and marble buildings enclose a series of courtyards where royal and ceremonial life took place.","famous":"Palace courtyards, decorated halls and the Sheesh Mahal.","fact":"The historic complex has four main sections arranged around courtyards.","sources":["amber","jaipurCluster"],"nearby":["jaipur-city","jaipur-hawa","jaipur-jantar"],"access":"Rajasthan Tourism lists bus connections from Jaipur and auto-rickshaw or car options. Confirm last-mile arrangements.","accessSource":"amber","parking":null,"toilet":null,"food":null,"accessibility":["Check before visiting","The complex is on a hill; verify step-free routes and assistance directly.","amber"],"essentials":null,"visit":"Suggested: 120–150 min. Hilltop site; check access, tickets and transport separately.","reviewed":"2026-12-27","effort":["variable","Hilltop palace with several courtyards; allow for walking and confirm entry routes.","amber"],"fee":null},
 {"key":"jaipur-hawa","name":"Hawa Mahal","region":"jaipur","area":"Walled city, Jaipur, Rajasthan","index":15,"tags":["culture","sightseeing"],"interests":[],"theme":"heritage","history":"This distinctive palace facade was designed so members of the royal household could observe public life discreetly. Its many screened windows also admit air, creating the architectural identity of the Palace of Winds.","famous":"Honeycomb-like pink facade and decorative window screens.","fact":"Its design combines Rajput and Mughal architectural elements.","sources":["hawa"],"nearby":["jaipur-city","jaipur-jantar","jaipur-amber"],"access":"The tourism department lists local buses, taxis and auto-rickshaws in Jaipur. Verify your stop and fares.","accessSource":"hawa","parking":null,"toilet":null,"food":null,"accessibility":["Check before visiting","Interior levels and step-free routes have not been verified.","hawa"],"essentials":null,"visit":"Suggested: 45–60 min. Decide whether to view the exterior or enter; confirm hours and admission.","reviewed":"2026-12-27","effort":["variable","Multi-storey building; exterior viewing and interior access have different walking needs.","hawa"],"fee":null},
 {"key":"jaipur-jantar","name":"Jantar Mantar","region":"jaipur","area":"Walled city, Jaipur, Rajasthan","index":16,"tags":["sightseeing","culture"],"interests":[],"theme":"heritage","history":"Sawai Jai Singh II commissioned this observatory in the eighteenth century to study celestial positions and time. Its monumental instruments turn astronomical calculations into structures that visitors can examine.","famous":"Large astronomical instruments and a UNESCO-listed observatory.","fact":"The instruments were designed to measure quantities such as local time and celestial angles.","sources":["jantar","jaipurCluster"],"nearby":["jaipur-city","jaipur-hawa","jaipur-amber"],"access":"The tourism department lists local buses, taxis and auto-rickshaws. Confirm drop-off and transport details.","accessSource":"jantar","parking":null,"toilet":null,"food":null,"accessibility":null,"essentials":null,"visit":"Suggested: 60–75 min. Allow time for outdoor exhibits and check admission.","reviewed":"2026-12-27","effort":null,"fee":["Documented reference","The Rajasthan Tourism listing quotes ₹50 for Indian visitors and ₹200 for foreign visitors. This is a reference, not a current quote; verify rates, eligibility and extras.","jantar"]},
 {"key":"jaipur-city","name":"City Palace, Jaipur","region":"jaipur","area":"Walled city, Jaipur, Rajasthan","index":17,"tags":["culture","sightseeing"],"interests":[],"theme":"heritage","history":"Jaipur founder Sawai Jai Singh II commissioned the palace complex, which later rulers expanded. Part of the royal residence is private; visitor spaces include courtyards and collections.","famous":"Royal architecture, museum collections and historic textiles.","fact":"Mubarak Mahal houses a museum collection of garments and textiles.","sources":["citypalace"],"nearby":["jaipur-hawa","jaipur-jantar","jaipur-amber"],"access":"Rajasthan Tourism describes bus, auto-rickshaw and taxi connections within the city. Verify drop-off and access.","accessSource":"citypalace","parking":null,"toilet":null,"food":null,"accessibility":null,"essentials":null,"visit":"Suggested: 90–120 min. Confirm museum sections, opening arrangements and fees.","reviewed":"2026-12-27","effort":["variable","Several visitor areas; walking needs depend on which collections and courtyards you choose.","citypalace"],"fee":null},
 {"key":"lonavala-lohagad","name":"Lohagad Fort","region":"lonavala","area":"Lohagadwadi, Lonavala region, Maharashtra","index":18,"tags":["adventure","sightseeing","nature"],"interests":[],"theme":"heritage","history":"Lohagad protected important routes through the Sahyadri hills and has links to Maratha history. Its gates, ramparts and reservoirs reflect the engineering of a fortified hilltop.","famous":"Hilltop fortifications and a distinctive narrow ridge.","fact":"Approaches include a longer trail and a road towards the base; neither proves step-free visitor access.","sources":["lohagad"],"nearby":["lonavala-bhaja","lonavala-karla","lonavala-pawna"],"access":"Maharashtra Tourism describes Malavli rail access and local road options to the base villages. Confirm service and return arrangements.","accessSource":"lohagad","parking":null,"toilet":null,"food":null,"accessibility":["Check before visiting","Hiking terrain is described. A step-free visitor route is not verified.","lohagad"],"essentials":null,"visit":"Suggested: 180 min from a suitable base, adjustable; the longer approach can take substantially more time. Verify your route.","reviewed":"2026-12-27","effort":["climb","Fort exploration involves a climb or uneven trail; rain can make routes slippery.","lohagad"],"fee":null},
 {"key":"lonavala-karla","name":"Karla Caves","region":"lonavala","area":"Karla, Lonavala region, Maharashtra","index":19,"tags":["culture","sightseeing"],"interests":[],"theme":"heritage","history":"Karla is an ancient Buddhist rock-cut complex near Lonavala. Its prayer hall and monastic spaces reveal the skill of craftspeople who carved structures out of the hillside.","famous":"Large rock-cut prayer hall and carved pillars.","fact":"The tourism brochure describes a complex of sixteen caves.","sources":["karla","lonavala"],"nearby":["lonavala-bhaja","lonavala-lohagad","lonavala-pawna"],"access":"The region is served by road and rail via Lonavala. Verify the last-mile route to the cave complex.","accessSource":"lonavala","parking":null,"toilet":null,"food":null,"accessibility":["Check before visiting","Step-free access is not verified.","karla"],"essentials":null,"visit":"Suggested: 60–90 min. Confirm approach, access, opening arrangements and admission.","reviewed":"2026-12-27","effort":["variable","The cave complex is set into a hillside; confirm approach steps and walking before your visit.","karla"],"fee":null},
 {"key":"lonavala-bhaja","name":"Bhaja Caves","region":"lonavala","area":"Bhaja, Lonavala region, Maharashtra","index":20,"tags":["sightseeing","culture","nature"],"interests":[],"theme":"heritage","history":"The Bhaja rock-cut caves preserve evidence of early Buddhist religious and monastic life. Their prayer halls, dwellings and water-storage features connect ancient architecture with the hillside setting.","famous":"Rock-cut carvings, monastic spaces and hill scenery.","fact":"The approach includes a hike up the hill, as described by Maharashtra Tourism.","sources":["bhaja"],"nearby":["lonavala-karla","lonavala-lohagad","lonavala-pawna"],"access":"Malavli is a nearby railway station. Last-mile road transport and the hillside approach need checking.","accessSource":"bhaja","parking":null,"toilet":null,"food":null,"accessibility":["Check before visiting","A climb is reported; a step-free route is unverified.","bhaja"],"essentials":null,"visit":"Suggested: 60–90 min, excluding travel. Allow for the climb and verify access and weather.","reviewed":"2026-12-27","effort":["climb","The tourism department describes a hillside hike; rocky paths may become slippery.","bhaja"],"fee":null},
 {"key":"lonavala-pawna","name":"Pawna Lake","region":"lonavala","area":"Pawna reservoir, Lonavala region, Maharashtra","index":21,"tags":["nature","relaxation","leisure"],"interests":[],"theme":"nature","history":"Pawna is a reservoir in a landscape of hills and historic forts. The surrounding area has become a leisure destination for scenic visits and privately operated outdoor experiences.","famous":"Lakeside landscapes and broad hill views.","fact":"The lake is artificial rather than a natural lake.","sources":["lonavala"],"nearby":["lonavala-lohagad","lonavala-bhaja","lonavala-karla"],"access":"Lonavala has regional rail and road connections. Confirm a specific lawful lakeside access point and onward transport.","accessSource":"lonavala","parking":null,"toilet":null,"food":null,"accessibility":null,"essentials":null,"visit":"Suggested: 60–90 min for a scenic stop, not camping or water activities. Confirm access and local conditions.","reviewed":"2026-12-27","effort":null,"fee":null}
];
/* Catalogue links and inference are separate from factual fields. */
function guideByKey(key){return guideCatalog.find(g=>g.key===key);}
function guideForIndex(index){return guideCatalog.find(g=>g.index===index);}
function isGoaContext(destination=state.trip.destination){return /\b(goa|candolim|calangute|sinquerim|baga|panaji|panjim|bardez|aguada|verem|anjuna|vagator|arambol|mapusa|porvorim|margao|vasco|colva|palolem|reis magos)\b/i.test(String(destination||''));}
/* PR-014: destination matching is deliberately scoped to named coverage. A
   multi-cluster or unrecognised trip never gets automatic named-place additions. */
const GUIDE_REGIONS=Object.freeze({
 goa:{label:'North Goa',address:'Goa, India',season:'October–March is typically drier and popular; check current sea and weather conditions.',source:'goaSeason'},
 jaipur:{label:'Jaipur',address:'Rajasthan, India',season:'Winter generally offers milder conditions in Rajasthan; check actual weather and venue schedules.',source:'jaipurSeason'},
 lonavala:{label:'Lonavala region',address:'Maharashtra, India',season:'October–February is generally cooler. Monsoon conditions can make paths slippery; check restrictions and conditions.',source:'lonavala'}
});
function guideRegion(g){return g?.region||'goa';}
function destinationRegion(destination=state.trip.destination){
 const value=String(destination||'').trim();
 if(/\b(south goa|palolem|colva|agonda|margao|vasco)\b/i.test(value))return '';
 const matches=[isGoaContext(value)&&'goa',/\b(jaipur|amer|amber palace|hawa mahal|jantar mantar jaipur)\b/i.test(value)&&'jaipur',/\b(lonavala|lonavla|khandala|lohagad|karla caves|bhaja caves|pawna lake|pawana lake|pavana lake)\b/i.test(value)&&'lonavala'].filter(Boolean);
 return matches.length===1?matches[0]:'';
}
function guideInTrip(g){return !!g&&destinationRegion()===guideRegion(g);}
function guideRecommendable(p,allowBlank=false){
 const g=guideForIndex(p.key);return !g||guideInTrip(g)||(allowBlank&&!String(state.trip.destination||'').trim()&&guideRegion(g)==='goa');
}
function guideReviewDate(g){return g.reviewed||'2026-12-25';}
const GUIDE_TIME_TIPS=Object.freeze({chapora:['Tourism information recommends later in the day when the heat eases; allow safe daylight for the descent.','chapora'],'lonavala-lohagad':['Tourism information recommends early morning or later in the day; leave enough daylight to return.','lohagad'],'lonavala-bhaja':['The tourism department recommends an early visit to reduce heat exposure; confirm opening hours.','bhaja']});
function guideEffort(g){
 if(g.effort)return g.effort;
 if(g.key==='aguada')return ['variable','A steep footpath is documented; the source also describes road access. Verify visitor routes.','aguada'];
 return ['unknown','Walking effort and terrain are not verified for the visit. Check before going.',null];
}
function guideForIdea(p){return guideForIndex(p.key)||guideCatalog.find(g=>placeSeed[g.index]===p);}
function guideComfortLimit(p,d){
 const g=guideForIdea(p);if(!g||guideEffort(g)[0]!=='climb')return '';
 if(d.walking==='low'||d.access==='stepfree')return 'Climb documented; excluded from automatic suggestions for your walking or step-free preference. Manual browsing remains available';
 return '';
}
function guideSuitability(g,d=effectiveDna()){
 const p=placeSeed[g.index],effort=guideEffort(g),fit=dnaFit(p,d),limit=guideComfortLimit(p,d);
 const status=limit?'Outside comfort preference':fit.limits.length?'Outside time limit':'Check before visiting';
 return {status,effort,fit,limit};
}
function guideAutoAllowed(p,d=effectiveDna()){return guideRecommendable(p)&&!guideComfortLimit(p,d);}
function guideRegionLabel(g){return GUIDE_REGIONS[guideRegion(g)].label;}
function guideContextDescription(){
 const region=destinationRegion(),destination=String(state.trip.destination||'').trim();
 if(region)return 'Curated '+GUIDE_REGIONS[region].label+' destination guides are available. Verify travel between places.';
 if(!destination)return 'Choose a covered area below, or set your trip destination for tailored ideas.';
 return 'No single supported destination matched this trip. General activities only; browse our guide catalogue below.';
}
function sourceLink(key,label){const s=Object.hasOwn(guideSources,key)?guideSources[key]:null;return s?`<a class="source-link" target="_blank" rel="noopener noreferrer" href="${esc(s.url)}">${esc(label||s.name)} ↗</a>`:'';}
function mapSearch(g,query=''){const q=[query,g.name,g.area,guideRegion(g)==='goa'?'Goa, India':'India'].filter(Boolean).join(', ');return 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q);}
function mapLink(g,query,label){return `<a class="source-link" target="_blank" rel="noopener noreferrer" href="${esc(mapSearch(g,query))}">${esc(label)} ↗</a>`;}
function activityGuide(a){if(a.guideKey&&guideByKey(a.guideKey))return guideByKey(a.guideKey);return guideCatalog.find(g=>g.index<12&&String(a.title||'').toLowerCase().includes(g.name.toLowerCase())); /* Preserve legacy inference; new guides require explicit stable IDs. */}
function historyActivities(){
  const collect=(trip,activities)=>activities.filter(a=>a&&a.status==='Completed'&&!(trip?.id==='demo-goa-001'&&['act-1','act-2','act-3'].includes(a.id)&&a.completionConfirmed!==true));
  return [...collect(state.trip,state.activities),...state.tripArchive.flatMap(x=>x&&Array.isArray(x.activities)?collect(x.trip,x.activities):[])];
}
function visitedGuideKeys(){return new Set(historyActivities().map(a=>activityGuide(a)?.key).filter(Boolean));}
function historyTags(){const result=new Set();historyActivities().forEach(a=>{const g=activityGuide(a);if(g)g.tags.forEach(t=>result.add(t));else if(interestOptions.some(pair=>pair[0]===a.category))result.add(a.category);});return result;}
function memoryTags(){
 const map={sightseeing:/\b(history|historical|heritage|fort|monument|museum|sightseeing|architecture)\b/i,culture:/\b(culture|heritage|museum|art|architecture)\b/i,nature:/\b(nature|wildlife|scenic|garden|hiking)\b/i,adventure:/\b(adventure|trekking|water sports|snorkelling|diving)\b/i,food:/\b(food|cuisine|dining|restaurant|seafood|lunch|meal)\b/i,shopping:/\b(shopping|market|souvenir)\b/i,leisure:/\b(beach|beaches|coast|sunset)\b/i,relaxation:/\b(relaxed|quiet|peaceful|slow|rest|downtime)\b/i};
 const result=new Set();
 for(const m of state.memories.filter(m=>m.approved===true&&!m.learning)){const t=String(m.text||'');if(!/\b(love|loved|like|liked|enjoy|enjoyed|prefer|preferred|favourite|favorite|want|enjoyable)\b/i.test(t)||/\b(avoid|dislike|hate|not|never|too crowded|unsafe|bad)\b/i.test(t))continue;Object.entries(map).forEach(([key,regex])=>{if(regex.test(t))result.add(key)});}
 return result;
}
function labelInterest(tag){return interestOptions.find(x=>x[0]===tag)?.[1]||tag;}
function personalisationEnabled(){return demoMode||(!temporaryMode&&ui.personalisationConsent===true);}
/* PR-013A: explicit recommendation preferences. Reuses the existing memory list,
   schema, transaction, privacy and workspace boundaries. No implicit learning. */
function learningTarget(key){
 if(typeof key!=='string'||key.length>64)return null;
 if(key.startsWith('category:')){
  const category=key.slice(9);
  if(Object.hasOwn(DNA_FIELDS.focus.choices,category))return {key,label:labelInterest(category),category};
 }
 if(key.startsWith('place:')){
  const g=guideByKey(key.slice(6));
  if(g)return {key,label:g.name,category:placeSeed[g.index].interest};
 }
 return null;
}
function validLearningRecord(m){
 const v=m.learning;
 return plainRecord(v)&&Object.keys(v).length===4&&['target','direction','scope','tripId'].every(k=>Object.hasOwn(v,k))&&
  !!learningTarget(v.target)&&['more','less'].includes(v.direction)&&['trip','future'].includes(v.scope)&&
  typeof v.tripId==='string'&&v.tripId.length<=240&&(v.scope==='future'?v.tripId==='':!!v.tripId)&&
  typeof m.id==='string'&&m.id.length>0&&m.id.length<=240&&typeof m.approved==='boolean';
}
function learningText(v){return (v.direction==='more'?'More: ':'Less: ')+learningTarget(v.target).label;}
function learningScopeText(v){return v.scope==='future'?'Future trips':v.tripId===state.trip.id?'This trip':'Other trip';}
function learningEligible(m){
 if(!m.learning||!validLearningRecord(m)||m.approved!==true||(m.demo&&!demoMode))return false;
 return m.learning.scope==='trip'?m.learning.tripId===state.trip.id:personalisationEnabled();
}
function learningActive(){
 // Duplicate scoped keys are ambiguous. Ignore them rather than silently infer a preference.
 const rows=state.memories.filter(m=>m.learning&&validLearningRecord(m)&&(!m.demo||demoMode));
 const seen=new Map();
 for(const m of rows){const v=m.learning,k=v.scope+'|'+v.tripId+'|'+v.target;const old=seen.get(k);seen.set(k,old===undefined?m:null);}
 return [...seen.values()].filter(m=>m&&learningEligible(m));
}
function learningFit(p,guideKey=guideForIndex(p.key)?.key){
 const keys=[guideKey?'place:'+guideKey:'','category:'+p.interest].filter(Boolean);
 const active=learningActive();
 // Current trip beats future defaults; within a scope, exact place beats category.
 for(const scope of ['trip','future'])for(const key of keys){
  const m=active.find(x=>x.learning.scope===scope&&x.learning.target===key);
  if(m){const v=m.learning;return {direction:v.direction,boost:v.direction==='more'?6:-6,reason:(v.direction==='more'?'You asked for more: ':'You asked for less: ')+learningTarget(v.target).label+' · '+(scope==='trip'?'this trip':'approved future preference'),scope,target:key};}
 }
 return null;
}
function learningApply(p,guideKey){
 const fit=learningFit(p,guideKey);
 return fit?{...p,score:(p.score||0)+fit.boost,reason:[p.reason,fit.reason].filter(Boolean).join(' · '),learningFit:fit}:p;
}
function learningAutoAllowed(p,guideKey){return learningFit(p,guideKey)?.direction!=='less';}
function learningCompare(a,b){return Number(a.learningFit?.direction==='less')-Number(b.learningFit?.direction==='less');}
function learningSignature(){return learningActive().map(m=>m.learning).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));}
let learningNotice='';
function learningRerender(message){
 learningNotice=message;assistantMessages=[];
 // Recompute ranking, choices and Plan B serial without retaining stale cards.
 return go(current,current==='explore',true,true);
}
function learningControls(target){
 const t=learningTarget(target);if(!t)return '';
 const choices=state.memories.filter(m=>m.learning&&validLearningRecord(m)&&m.learning.target===target&&(!m.demo||demoMode));
 const label=scope=>{
  const row=choices.find(m=>m.learning.scope===scope&&(scope==='future'||m.learning.tripId===state.trip.id));
  if(!row)return 'No choice yet';
  return (row.learning.direction==='more'?'More':'Less')+(row.approved?(scope==='future'&&!personalisationEnabled()?' · history off':' · approved'):' · paused');
 };
 const futureDisabled=temporaryMode&&!demoMode;
 return '<div class="learning-choice"><b>'+esc(t.label)+'</b>'+
  '<small>This trip · '+esc(label('trip'))+'</small><div class="learning-buttons"><button class="btn" data-action="learningChoice" data-arg="'+esc(target)+'" data-arg2="trip:more">More this trip</button><button class="btn" data-action="learningChoice" data-arg="'+esc(target)+'" data-arg2="trip:less">Less this trip</button></div>'+
  '<small>Future trips · '+esc(label('future'))+'</small><div class="learning-buttons"><button class="btn" data-action="learningChoice" data-arg="'+esc(target)+'" data-arg2="future:more" '+(futureDisabled?'disabled':'')+'>More in future</button><button class="btn" data-action="learningChoice" data-arg="'+esc(target)+'" data-arg2="future:less" '+(futureDisabled?'disabled':'')+'>Less in future</button></div></div>';
}
function learningPanel(p,reason='',guideKey=guideForIndex(p.key)?.key){
 const cat='category:'+p.interest,place=guideKey?'place:'+guideKey:'',fit=learningFit(p,guideKey);
 if(!learningTarget(cat))return '';
 const checks=dnaFit(p),details=[reason,...checks.limits,...checks.checks].filter(Boolean);
 return '<details class="learning-panel"><summary>Why this? · Personalise</summary><div class="learning-body">'+
  '<p>'+esc(details.length?[...new Set(details)].join(' · '):'An idea to consider within your current trip.')+'</p>'+
  '<p class="muted">'+(planValidDuration(p.duration)?'Estimated visit: '+esc(p.duration)+' min. ':'')+'Actual route, costs, access and conditions are not verified.</p>'+
  (fit?.direction==='less'?'<p class="learning-warning">Lower priority by your choice. Still available manually; excluded from automatic new suggestions.</p>':'')+
  '<p class="muted">Choose more or less of an experience. Nothing is remembered until you confirm. “Less” excludes automatic additions, not manual browsing or existing plans.</p>'+
  (place?'<details class="learning-sub"><summary>This specific place</summary>'+learningControls(place)+'</details>':'')+
  learningControls(cat)+
  '<p class="muted">'+(temporaryMode&&!demoMode?'Future preferences are unavailable in a temporary guest session.':demoMode?'Practice choices disappear on exit.':personalisationEnabled()?'Future choices become defaults for this and later trips when history personalisation is enabled, unless a trip choice overrides them.':'Future choices are defaults for this and later trips, but remain inactive until you enable history personalisation.')+'</p>'+
  '<button class="btn" data-action="go" data-arg="memory">Manage preferences</button></div></details>';
}
function learningReviewCandidates(){
 // Completion is evidence of participation only, never enjoyment. Historical
 // review prompts require consent. Current completed activities can be reviewed
 // without consent; no category is inferred from unrecognised or unfinished rows.
 const completed=personalisationEnabled()?historyActivities():state.activities.filter(a=>a.status==='Completed'&&!(state.trip.id==='demo-goa-001'&&['act-1','act-2','act-3'].includes(a.id)&&a.completionConfirmed!==true));
 const counts=new Map();
 for(const a of completed){
  const g=activityGuide(a),cat=learningTarget('category:'+a.category)?.category||(g?placeSeed[g.index].interest:'');
  if(cat&&learningTarget('category:'+cat))counts.set(cat,(counts.get(cat)||0)+1);
 }
 const already=new Set(state.memories.filter(m=>m.learning&&validLearningRecord(m)&&m.learning.scope==='future'&&(!m.demo||demoMode)).map(m=>m.learning.target));
 return [...counts].filter(([cat])=>!already.has('category:'+cat)).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,4).map(([category,count])=>({target:'category:'+category,count}));
}
function learningReviewMarkup(){
 const rows=learningReviewCandidates();
 return '<details class="card learning-review"><summary>Review completed experiences</summary><p class="muted">Completion does not tell us if you enjoyed an activity. Choose for yourself. '+(personalisationEnabled()?'Current and completed journey records inform these prompts.':'Only this trip is used while history personalisation is off.')+'</p>'+
 (rows.length?rows.map(x=>'<div class="learning-review-item"><small>'+x.count+' completed '+(x.count===1?'activity':'activities')+' in this category</small>'+learningControls(x.target)+'</div>').join(''):'<p class="muted">No new categories to review yet. Complete activities or manage your existing choices.</p>')+'</details>';
}
function learningManagement(){
 const rows=state.memories.filter(m=>m.learning&&validLearningRecord(m));
 const groups=[['This trip',rows.filter(m=>m.learning.scope==='trip'&&m.learning.tripId===state.trip.id)],['Future trips',rows.filter(m=>m.learning.scope==='future')],['Other trips',rows.filter(m=>m.learning.scope==='trip'&&m.learning.tripId!==state.trip.id)]];
 const controls=m=>{
  const v=m.learning,status=!m.approved?'Paused':learningEligible(m)?'Active when applicable':v.scope==='future'?'Inactive · history personalisation off':'Inactive · different trip';
  return '<div class="learning-manage-row"><b>'+esc(learningText(v))+'</b><small>'+esc(learningScopeText(v)+' · '+status)+'</small><div class="learning-buttons">'+
   '<button class="btn" data-action="learningManage" data-arg="'+esc(m.id)+'" data-arg2="'+(v.direction==='more'?'less':'more')+'">Change to '+(v.direction==='more'?'less':'more')+'</button>'+
   '<button class="btn" data-action="learningManage" data-arg="'+esc(m.id)+'" data-arg2="toggle">'+(m.approved?'Pause':'Approve')+'</button>'+
   '<button class="btn danger" data-action="learningManage" data-arg="'+esc(m.id)+'" data-arg2="delete">Remove</button></div></div>';
 };
 return '<details class="card learning-review" '+(rows.length?'open':'')+'><summary>Recommendation preferences ('+rows.length+')</summary><p class="muted">This-trip choices override future choices. Exact place choices override categories within the same scope. Future choices are defaults for this and later trips; they only apply with history personalisation enabled. Pausing or changing preferences never edits your itinerary.</p>'+
 (rows.length?groups.filter(x=>x[1].length).map(([label,list])=>'<details class="learning-sub"><summary>'+esc(label)+' ('+list.length+')</summary>'+list.map(controls).join('')+'</details>').join('')+'<button class="btn danger" data-action="resetLearning">Reset recommendation preferences</button>':'<p class="muted">No choices yet. Open Why this? on a recommendation, or review completed experiences below.</p>')+'</details>'+learningReviewMarkup();
}
function learningActionAllowed(){
 return !entryPending&&!accountBusy()&&!navMoving&&['explore','planb','memory'].includes(current);
}
function learningChoice(target,selection){
 const t=learningTarget(target);
 if(!learningActionAllowed()||!t||!['trip:more','trip:less','future:more','future:less'].includes(selection))return false;
 const [scope,direction]=selection.split(':');
 if(scope==='future'&&temporaryMode&&!demoMode)return false;
 if(current==='memory'&&!learningReviewCandidates().some(x=>x.target===target))return false;
 if(current==='planb'&&(!planBContext||!planBPreview||!planBChoices(planBContext).some(o=>['add','replace'].includes(o.type)&&(target==='category:'+o.category||(o.guideKey&&target==='place:'+o.guideKey)))))return false;
 if(current==='explore'&&navExtraDraft()){alert('Finish or cancel the open itinerary form before changing recommendation preferences.');return false;}
 const tripId=scope==='trip'?state.trip.id:'';
 if(typeof tripId!=='string'||tripId.length>240||(scope==='trip'&&!tripId))return false;
 const v={target,direction,scope,tripId};
 const matches=state.memories.filter(m=>m.learning&&validLearningRecord(m)&&m.learning.target===target&&m.learning.scope===scope&&m.learning.tripId===tripId);
 if(matches.length>1){alert('Conflicting preference records. Remove the duplicate in My travel preferences first.');return false;}
 if(matches.length&&matches[0].approved&&matches[0].learning.direction===direction){return learningRerender('That recommendation choice is already approved.');}
 const scopeName=scope==='trip'?'this trip':'future trips';
 if(!confirm((direction==='more'?'Show more: ':'Show less: ')+t.label+' for '+scopeName+'? '+(scope==='future'?'This is a default for this and later trips unless overridden. ':'')+(scope==='future'&&!personalisationEnabled()?'Saved but inactive while history personalisation is off. ':'')+'Existing activities stay unchanged.'))return false;
 const source=current==='memory'?'Explicit completed-experience review':'Explicit recommendation feedback';
 if(!commitRecordChange(()=>{
  const record={id:matches[0]?.id||id('mem'),text:learningText(v),source,approved:true,demo:demoMode,learning:v};
  if(matches.length)state.memories[state.memories.indexOf(matches[0])]=record;else state.memories.push(record);
 })){alert('Preference not saved. Your previous records are unchanged.');return false;}
 return learningRerender('Recommendation preference updated · '+scopeName+'. '+(scope==='future'&&!personalisationEnabled()?'Inactive until history personalisation is enabled.':demoMode||temporaryMode?'Session only.':inAccountMode()?'Choose Save to account to persist.':'Saved on this device.'));
}
function learningManage(memoryId,action){
 if(!learningActionAllowed()||current!=='memory'||typeof memoryId!=='string'||memoryId.length>240||!['more','less','toggle','delete'].includes(action))return false;
 const matches=state.memories.filter(m=>m.id===memoryId);
 if(matches.length!==1||!matches[0].learning||!validLearningRecord(matches[0]))return false;
 const m=matches[0],v=m.learning;
 if(!confirm((action==='delete'?'Remove':action==='toggle'?(m.approved?'Pause':'Approve'):'Change to '+action)+' this recommendation preference: '+learningTarget(v.target).label+'? Existing activities will not change.'))return false;
 if(!commitRecordChange(()=>{if(action==='delete')state.memories=state.memories.filter(x=>x!==m);else if(action==='toggle')m.approved=!m.approved;else{v.direction=action;m.text=learningText(v);}})){alert('Preference not saved. Your previous records are unchanged.');return false;}
 return learningRerender('Recommendation preferences updated.');
}
function resetLearning(){
 if(!learningActionAllowed()||current!=='memory'||!state.memories.some(m=>m.learning)||!confirm('Remove all recommendation preferences in this workspace? Travel DNA, ordinary lessons, trips and activities are retained.'))return false;
 if(!commitRecordChange(()=>{state.memories=state.memories.filter(m=>!m.learning);})){alert('Reset was blocked. Your saved records are unchanged.');return false;}
 return learningRerender('Recommendation preferences reset. Trips and other memories were retained.');
}
function relatedGuides(anchor,mode){
 const consent=personalisationEnabled(),visited=consent?visitedGuideKeys():new Set(),completed=consent?historyTags():new Set(),learned=consent?memoryTags():new Set(),preferences=new Set(chosenInterests());
 const saved=consent?new Set(state.savedPlaces.map(s=>String(s.name||'').toLowerCase())):new Set();
 const links=anchor.key==='baga'||anchor.key==='calangute'?[...anchor.nearby,'anjuna','chapora']:anchor.nearby;
 const candidates=links.map(guideByKey).filter(Boolean).filter(g=>g.key!==anchor.key&&guideRegion(g)===guideRegion(anchor));
 if(mode==='new')return candidates.filter(g=>!visited.has(g.key)).map(g=>learningApply({...g,interest:placeSeed[g.index].interest,reason:g.theme!==anchor.theme?'A different type of experience from '+anchor.name:'Another place to discover in the '+guideRegionLabel(anchor)+' area',dnaFit:hasDna()?dnaFit(placeSeed[g.index]):undefined,visited:false},g.key)).sort((a,b)=>Number(!!a.dnaFit?.limits.length)-Number(!!b.dnaFit?.limits.length)||learningCompare(a,b));
 return candidates.map(g=>{
  const fromHistory=g.tags.filter(t=>completed.has(t));
  const fromMemories=g.tags.filter(t=>learned.has(t));
  const fromPrefs=g.tags.filter(t=>preferences.has(t));
  const isSaved=saved.has(g.name.toLowerCase());
  const score=fromHistory.length*4+fromMemories.length*3+fromPrefs.length*2+(isSaved?3:0);
  let reason=fromHistory.length?'Matches activities you completed: '+fromHistory.map(labelInterest).join(', '):fromMemories.length?'Matches approved preferences in your travel memories: '+fromMemories.map(labelInterest).join(', '):isSaved?'You saved this place earlier':fromPrefs.length?'Matches your current trip interests: '+fromPrefs.map(labelInterest).join(', '):'No recorded preference match';
  if(hasDna()){const fit=dnaFit(placeSeed[g.index]);return learningApply({...g,interest:placeSeed[g.index].interest,score:score+fit.boost,dnaFit:fit,reason:dnaReason(placeSeed[g.index],reason,fit),visited:visited.has(g.key)},g.key);}
  return learningApply({...g,interest:placeSeed[g.index].interest,score,reason,visited:visited.has(g.key)},g.key);
 }).filter(g=>g.score>0||hasDna()||g.learningFit).sort((a,b)=>Number(!!a.dnaFit?.limits.length)-Number(!!b.dnaFit?.limits.length)||learningCompare(a,b)||b.score-a.score || Number(a.visited)-Number(b.visited));
}

/* PR-011 ranking: qualitative category preferences and editable estimates.
   Unknown venue facts never count as a verified match. */
function dnaFit(p,d=effectiveDna()){
 const reasons=[],checks=[],limits=[];let boost=0;
 if(d.focus===p.interest){boost+=4;reasons.push('Matches your favourite experience');}
 if(d.pace==='relaxed'&&p.duration<=90){boost+=2;reasons.push('Shorter estimated visit for a relaxed pace');}
 if(d.walking==='low'){
  if(['relaxation','food'].includes(p.interest)){boost+=2;reasons.push('A potentially lower-effort activity category');}
  checks.push('Confirm walking distance and terrain');
 }else if(d.walking)checks.push('Confirm walking distance and terrain');
 if(d.access==='stepfree')checks.push('Step-free access not verified');
 if(d.transport)checks.push('Confirm '+DNA_FIELDS.transport.choices[d.transport].toLowerCase()+' options');
 if(d.cost)checks.push('Actual costs not verified');
 if(p.interest==='food'&&d.diet&&d.diet!=='unrestricted')checks.push('Check '+DNA_FIELDS.diet.choices[d.diet]+' options directly with the venue; dietary suitability is not verified');
 if(d.visit&&p.duration>Number(d.visit))limits.push('Estimated visit exceeds your per-activity limit');
 if(d.daily&&p.duration>Number(d.daily))limits.push('Estimated visit exceeds your daily limit');
 const comfort=guideComfortLimit(p,d);if(comfort)limits.push(comfort);
 return {boost,limits,checks,reasons,fit:limits.length?'Outside your time limit':checks.length?'Check before visiting':'Matches planning preferences'};
}
function dnaReason(p,base,fit=dnaFit(p)){
 return [base,...fit.reasons,...fit.limits,...fit.checks].filter(Boolean).join(' · ');
}
function recommendPlaces() {
  const interests = chosenInterests();
  const dna=effectiveDna(),active=Object.keys(dna).length>0,learned=active&&personalisationEnabled()?memoryTags():new Set();
  return placeSeed.map((p,index)=>{
    let score = interests.includes(p.interest) ? 3 : 0;
    if (state.trip.travellerType === 'family' && p.family) score += 1;
    if (state.trip.travellerType === 'solo' && p.solo) score += 1;
    if (state.trip.pace === 'relaxed' && p.duration <= 120) score += 1;
    const base=interests.includes(p.interest)?'Matches your selected interests':'An additional idea to consider';
    if(!active)return learningApply({...p,score,reason:base,key:index});
    const fit=dnaFit(p,dna);
    if(learned.has(p.interest)){fit.reasons.push('Matches an approved positive travel memory');score+=3;}
    return learningApply({...p,score:score+fit.boost,dnaFit:fit,reason:dnaReason(p,base,fit),key:index});
  }).filter(p=>(p.score>0||active||p.learningFit) && guideRecommendable(p,true)).sort((a,b)=>Number(!!a.dnaFit?.limits.length)-Number(!!b.dnaFit?.limits.length)||learningCompare(a,b)||b.score-a.score);
}
function feasibilityForDay(dayDate) {
  const dayActivities = state.activities.filter(a => (a.dayDate || '') === dayDate && !['Skipped','Postponed'].includes(a.status));
  const timed = dayActivities.filter(a=>!pdfUnknownDuration(a)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(a.startTime||''))
    .map(a=>({...a,startMins:Number(a.startTime.slice(0,2))*60+Number(a.startTime.slice(3,5)),duration:Number(a.durationMinutes)||60}))
    .sort((a,b)=>a.startMins-b.startMins);
  const warnings=[];
  let latestEnd=-1, latestTitle='';
  timed.forEach(item=>{if(item.startMins<latestEnd)warnings.push('Possible time overlap: '+latestTitle+' and '+item.title+'.');if(item.startMins+item.duration>latestEnd){latestEnd=item.startMins+item.duration;latestTitle=item.title;}});
  const activityMinutes=dayActivities.reduce((sum,a)=>sum+(pdfUnknownDuration(a)?0:Number(a.durationMinutes)||60),0);
  if(dayActivities.some(pdfUnknownDuration))warnings.push('Some imported durations are unknown; estimated activity totals exclude them. Review before travel.');
  const gapMinutes=Number(effectiveDna().buffer||30),bufferMinutes=Math.max(0,dayActivities.length-1)*gapMinutes;
  if(activityMinutes+bufferMinutes>600) warnings.push('This day may be too packed: activities plus '+gapMinutes+'-minute planning buffers exceed 10 hours.');
  if(dayActivities.length>=5) warnings.push('This day has '+dayActivities.length+' activities. Consider a slower pace or moving one activity.');
  const dna=effectiveDna();
  if(Object.keys(dna).length){
   const gap=Number(dna.buffer||30),validDuration=a=>Number.isFinite(Number(a.durationMinutes))&&Number(a.durationMinutes)>0&&Number(a.durationMinutes)<=600;
   const known=dayActivities.filter(validDuration),unknown=dayActivities.length-known.length;
   const estimated=known.reduce((sum,a)=>sum+Number(a.durationMinutes),0)+Math.max(0,dayActivities.length-1)*gap;
   if(dna.daily&&estimated>Number(dna.daily))warnings.push('Travel DNA: estimated activity time and planning gaps exceed your '+DNA_FIELDS.daily.choices[dna.daily]+' daily limit.');
   if(dna.visit)known.filter(a=>Number(a.durationMinutes)>Number(dna.visit)).forEach(a=>warnings.push('Travel DNA: '+a.title+' exceeds your per-activity limit.'));
   if(dna.buffer){let end=-1;for(const a of timed){if(a.startMins>=end&&end>=0&&a.startMins-end<gap)warnings.push('Travel DNA: less than '+gap+' minutes before '+a.title+'.');end=Math.max(end,a.startMins+a.duration);}}
   if(unknown||(dna.buffer&&timed.length!==dayActivities.length))warnings.push('Travel DNA: some times or durations are missing; your limits cannot be fully checked.');
   return {warnings,activityMinutes,bufferMinutes:Math.max(0,dayActivities.length-1)*gap,total:activityMinutes+Math.max(0,dayActivities.length-1)*gap,count:dayActivities.length};
  }
  return {warnings,activityMinutes,bufferMinutes,total:activityMinutes+bufferMinutes,count:dayActivities.length};
}
/* PR-009A: preferences and navigation metadata are separate from travel records. */
const UI_KEY='travelCompanion.ui.v1';
const UI_DEFAULTS={mode:'classic',theme:'light',text:'standard',density:'standard',motion:false};
const UI_CHOICES={mode:['classic','auto','family','solo','comfort','adventure'],theme:['light','dark','system'],text:['standard','large'],density:['standard','comfortable','compact']};
const MODE_NAMES={classic:'Classic teal',family:'Family experience',solo:'Solo experience',comfort:'Comfort experience',adventure:'Adventure experience'};
function readUi(savedData=hadSavedData){
 const result={...UI_DEFAULTS,sections:Object.create(null),focusedDays:Object.create(null),welcomeDone:savedData,tourStep:0,tourStatus:'new',personalisationConsent:false,proactive:proactiveDefaults()};
 try{
  const raw=localStorage.getItem(UI_KEY)||'null';if(raw.length>250000)return result;const data=JSON.parse(raw);
  if(data&&typeof data==='object'){
   for(const [key,list] of Object.entries(UI_CHOICES))if(list.includes(data[key]))result[key]=data[key];
   if(typeof data.motion==='boolean')result.motion=data.motion;
   if(typeof data.welcomeDone==='boolean')result.welcomeDone=data.welcomeDone;
   if(typeof data.personalisationConsent==='boolean')result.personalisationConsent=data.personalisationConsent;
   result.proactive=cleanProactive(data.proactive);
   if(['new','paused','completed','skipped'].includes(data.tourStatus))result.tourStatus=data.tourStatus;
   if(Number.isInteger(data.tourStep)&&data.tourStep>=0&&data.tourStep<6)result.tourStep=data.tourStep;
   if(data.focusedDays&&typeof data.focusedDays==='object')for(const [key,value] of Object.entries(data.focusedDays).slice(-100))if(!BLOCKED_KEYS.has(key)&&key.length<=240&&typeof value==='string'&&/^(?:\d{4}-\d{2}-\d{2}|__unassigned__|)$/.test(value))result.focusedDays[key]=value;
   if(data.sections&&typeof data.sections==='object')for(const [key,value] of Object.entries(data.sections).slice(-300))if(!BLOCKED_KEYS.has(key)&&typeof value==='boolean'&&key.length<=240)result.sections[key]=value;
  }
 }catch(e){/* Bad preference metadata does not affect travel records. */}
 return result;
}
let ui=entryAppearance(),uiStorageFailed=false,consentUnsaved=false;
function saveUi(explicitConsent=false){
 if(entryScratch||entryPending){uiStorageFailed=false;return;}
 if(inAccountMode()){if(explicitConsent)tcAccount.consentChanged();uiStorageFailed=false;return;} // account preferences stay in memory, consent travels only with explicit cloud save
 try{
  // Ordinary appearance/navigation writes must not restore another tab's revoked consent.
  const latest=readUi(),consent=explicitConsent?ui.personalisationConsent:latest.personalisationConsent;
  localStorage.setItem(UI_KEY,JSON.stringify({...ui,personalisationConsent:consent,proactive:latest.proactive}));uiStorageFailed=false;
  if(explicitConsent)consentUnsaved=false;
  else if(!consentUnsaved&&ui.personalisationConsent!==consent){ui.personalisationConsent=consent;assistantMessages=[];}
 }catch(e){uiStorageFailed=true;if(explicitConsent)consentUnsaved=true;}
}
function saveAppearanceSettings(){
 if(!inAccountMode()&&!entryScratch&&!entryPending){saveUi();return;}
 // Appearance is explicitly device-wide; never copy account consent, records or navigation metadata.
 try{
  const guest=readUi(localStorage.getItem(STORAGE_KEY)!==null);
  for(const key of Object.keys(UI_DEFAULTS))guest[key]=ui[key];
  localStorage.setItem(UI_KEY,JSON.stringify(guest));uiStorageFailed=false;
 }catch(e){uiStorageFailed=true;}
}
function effectiveMode(){return ui.mode==='auto'?(state.trip.travellerType==='solo'?'solo':'family'):ui.mode;}
function effectiveTheme(){return ui.theme==='system'?(window.matchMedia?.('(prefers-color-scheme: dark)').matches?'dark':'light'):ui.theme;}
function applyUi(){
 const root=document.documentElement;
 if(root?.dataset){root.dataset.mode=effectiveMode();root.dataset.theme=effectiveTheme();root.dataset.text=ui.text;root.dataset.density=ui.density;root.dataset.motion=ui.motion?'reduced':'standard';}
 const t=document.getElementById('uiPreviewTitle');if(t)t.textContent=MODE_NAMES[effectiveMode()]||'Travel Companion';
 const status=document.getElementById('uiSaveStatus');if(status)status.textContent=uiStorageFailed?'Changes apply for this session; this browser could not save preferences.':'Appearance preferences stay on this device.';
 refreshHeaderOffset();
}
function syncUiInputs(){
 for(const [key,name] of Object.entries({mode:'uiMode',theme:'uiTheme',text:'uiText',density:'uiDensity'})){const el=document.getElementById(name);if(el)el.value=ui[key];}
 const motion=document.getElementById('uiMotion');if(motion)motion.checked=ui.motion;
}
function changeUiSetting(key,value){
 if(key==='motion'){if(typeof value!=='boolean')return;}else if(!UI_CHOICES[key]?.includes(value))return;
 ui[key]=value;if(key==='mode'&&value!=='auto'){ui.text=value==='comfort'?'large':'standard';ui.density=['comfort','family'].includes(value)?'comfortable':value==='solo'?'compact':'standard';syncUiInputs();}saveAppearanceSettings();applyUi();
}
function resetUiSettings(){Object.assign(ui,UI_DEFAULTS);saveAppearanceSettings();syncUiInputs();applyUi();}
function openUiSettings(){syncUiInputs();applyUi();const dialog=document.getElementById('uiSettings');if(dialog?.showModal&&!dialog.open){dialog.showModal();navOverlayOpen('uiSettings');}}
function closeUiSettings(){const dialog=document.getElementById('uiSettings');if(dialog?.close&&dialog.open)dialog.close();}
function sectionKey(scope,key){return scope+':'+encodeURIComponent(String(key??'')).slice(0,190);}
function sectionOpen(key,defaultOpen=false){return Object.prototype.hasOwnProperty.call(ui.sections,key)?ui.sections[key]:defaultOpen;}
function rememberSection(key,open){
 if(demoMode||temporaryMode)return;
 if(!key||key.length>240)return;
 if(ui.sections[key]===open)return;
 delete ui.sections[key];ui.sections[key]=!!open;
 const keys=Object.keys(ui.sections);if(keys.length>300)delete ui.sections[keys[0]];
 saveUi();
}
function disclosure(key,title,body,defaultOpen=false,extraClass='',subtitle=''){
 // title and subtitle are trusted, already escaped HTML fragments.
 return `<details class="disclosure ${extraClass}" data-section-key="${esc(key)}" ${sectionOpen(key,defaultOpen)?'open':''}><summary><div class="disclosure-title"><h3>${title}</h3>${subtitle?`<small>${subtitle}</small>`:''}</div><span class="disclosure-chevron" aria-hidden="true">⌄</span></summary><div class="disclosure-content">${body}</div></details>`;
}
function rememberDisclosure(event){const el=event.target;if(el?.isConnected!==false&&el?.tagName==='DETAILS'&&el.dataset?.sectionKey){rememberSection(el.dataset.sectionKey,el.open);if(el.classList?.contains('itinerary-day'))updateDayButtons();}}
function currentDayKey(dates){const today=dateKey(new Date()),keys=dates.map(dateKey);return keys.includes(today)?today:(keys[0]||'');}
function tripSectionKey(key){return sectionKey('trip-'+String(state.trip.id||'current').slice(0,35),key);}
function daySectionId(index){return 'trip-day-'+index;}
let tripView='day',tripSettingsTab='details',tripNotice='',sampleDay='',tripDirty=false,pdfImportDraft=null;
function dayGroups(){
 const dates=dateRange(),keys=dates.map(dateKey),unassigned=state.activities.some(a=>!keys.includes(a.dayDate||''));
 return dates.length?[...dates.map(d=>({key:dateKey(d),label:displayDate(dateKey(d))})),...(unassigned?[{key:'__unassigned__',label:'Unassigned activities'}]:[])]:[{key:'',label:'Current plan (no dates yet)'}];
}
function focusKey(){return tripSectionKey('selectedDay');}
function focusedDay(groups=dayGroups()){
 const saved=(demoMode||temporaryMode)?sampleDay:ui.focusedDays[focusKey()];
 return groups.some(d=>d.key===saved)?saved:currentDayKey(dateRange())||groups[0].key;
}
function rememberDay(key){
 if(demoMode||temporaryMode){sampleDay=key;return;}
 const k=focusKey();delete ui.focusedDays[k];ui.focusedDays[k]=key;
 const keys=Object.keys(ui.focusedDays);if(keys.length>100)delete ui.focusedDays[keys[0]];saveUi();
}
function tripCanLeave(){return (!tripDirty||confirm('Discard unsaved trip settings, journey locations or activity details?'))&&pdfImportDiscard();}
function setTripView(view){
 if(!['day','overview','settings'].includes(view))return;
 if(current==='trip'&&!tripCanLeave())return;
 historicalDetailsTrip=null;tripDirty=false;tripNotice='';tripView=view;if(journeyReadOnly()&&view==='settings')tripSettingsTab='details';go('trip',false,false,true);
}
function jumpToDay(index){
 const groups=dayGroups();if(!Number.isInteger(index)||!groups[index]||!tripCanLeave())return;
 historicalDetailsTrip=null;tripDirty=false;tripNotice='';rememberDay(groups[index].key);tripView='day';go('trip',false,false,true);
 document.getElementById('daySelect')?.focus?.({preventScroll:true});
}
function goToday(){const i=dayGroups().findIndex(d=>d.key===dateKey(new Date()));if(i>=0)jumpToDay(i);}
function updateDayButtons(){} // older disclosure listener is harmless on the focused view
function setAllDays(open){setTripView(open?'overview':'day');}
function setupTrip(){tripSettingsTab='details';setTripView('settings');}
function setSettingsTab(tab){if(journeyReadOnly()&&tab!=='details')return false;if(!['details','build','manual','locations'].includes(tab)||!tripCanLeave())return;tripDirty=false;tripSettingsTab=tab;tripView='settings';go('trip',false,false,true);}
function openManualForDay(){if(journeyReadOnly())return false;tripSettingsTab='manual';setTripView('settings');}

let renderedRoute='home',routeScroll={},guideBackStack=[];
function captureRouteScroll(){if(typeof window.scrollY==='number')routeScroll[renderedRoute]=Math.max(0,window.scrollY);}
function routeKey(p){return p==='explore'&&selectedGuideKey?'guide:'+selectedGuideKey:p;}
function restoreRouteScroll(key,forceTop=false){
 const top=forceTop?0:(routeScroll[key]||0);
 window.scrollTo?.({top,behavior:'instant'});
}
function refreshHeaderOffset(){
 const header=document.querySelector?.('.app-header');
 if(header?.getBoundingClientRect&&document.documentElement?.style)document.documentElement.style.setProperty('--header-offset',Math.ceil(header.getBoundingClientRect().height)+'px');
 const dayNav=document.querySelector?.('.day-nav');if(dayNav?.getBoundingClientRect&&document.documentElement?.style)document.documentElement.style.setProperty('--day-nav-height',Math.ceil(dayNav.getBoundingClientRect().height)+'px');
}
const uiMedia=window.matchMedia?.('(prefers-color-scheme: dark)');
uiMedia?.addEventListener?.('change',()=>{if(ui.theme==='system')applyUi();});
/* Guided journey: goal-driven entry, transparent local rules and an optional tour. */
const guideSteps=[
 {page:'home',title:'Start with what you want to do',text:'Home suggests your next action. Plan a trip, discover places or try a sample.',target:'home-start'},
 {page:'trip',title:'Plan one day at a time',text:'Choose a day or use All days to see the whole trip. Trip settings is where you enter dates and generate a plan.',target:'trip-nav'},
 {page:'explore',title:'Discover and save places',text:'Choose a category, open a destination guide, or save a place for later. Guides explain local facilities and their limits.',target:'explore-nav'},
 {page:'help',title:'Ask Companion for help',text:'Choose a suggested question or type your own. Local rules use your trip context; this is not live AI or emergency support.',target:'ask-start'},
 {page:'review',title:'Reflect after your trip',text:'Select a trip and answer a few short questions. Your lessons stay pending until you approve them. Feedback has a similar guided form.',target:'review-start'},
 {page:'memory',title:'Control what the app remembers',text:'Approve useful lessons, edit or remove them. Choose whether to use your history in Privacy & Security; customise appearance using the header gear.',target:'memory-start'}
];
let tourActive=false,tourIndex=ui.tourStep;
function saveWelcome(){ui.welcomeDone=true;saveUi();}
function tourCoach(){
 if(!tourActive)return '';
 const step=guideSteps[tourIndex];
 return `<section class="coach" aria-label="Application tour"><div class="row"><span class="tag">Guided tour · ${tourIndex+1} of ${guideSteps.length}</span><button class="text-control" data-action="pauseTour" data-arg="skipped">Skip tour</button></div><div class="coach-progress" aria-hidden="true">${guideSteps.map((_,i)=>`<span class="${i<=tourIndex?'filled':''}"></span>`).join('')}</div><h2 id="coachTitle" tabindex="-1">${esc(step.title)}</h2><p>${esc(step.text)}</p>${current!==step.page?'<button class="btn" data-action="visitTourStep">Show me this screen</button>':''}<div class="row"><button class="btn" data-action="moveTour" data-arg="-1" ${tourIndex===0?'disabled':''}>Back</button><button class="btn" data-action="pauseTour" data-arg="paused">Pause</button><button class="btn primary" data-action="moveTour" data-arg="1">${tourIndex===guideSteps.length-1?'Finish':'Next →'}</button></div></section>`;
}
function replaceCoach(){const el=document.getElementById('tourRegion');if(el)renderMarkup(el,tourCoach());const b=document.getElementById('homeTourButton');if(b){b.textContent=ui.tourStatus==='paused'?'Resume guided tour':'Take a quick tour';b.setAttribute?.('data-arg',String(ui.tourStatus==='paused'));}highlightTour();}
function highlightTour(){
 document.querySelectorAll?.('.tour-highlight').forEach(el=>el.classList?.remove?.('tour-highlight'));
 if(tourActive&&current===guideSteps[tourIndex].page)document.querySelector?.('[data-tour="'+guideSteps[tourIndex].target+'"]')?.classList?.add?.('tour-highlight');
}
function beginTour(resume=false){
 if(!dnaCanLeave()||!priorityCanLeave())return;
 if(activeRecordForm()&&!canDiscard(activeRecordForm()))return;
 if(current==='trip'&&!tripCanLeave())return;
 closeHelpCenter();saveWelcome();tourActive=true;tourIndex=resume?ui.tourStep:0;
 ui.tourStatus='paused';ui.tourStep=tourIndex;saveUi();visitTourStep(true);
}
function visitTourStep(force=false){if(force){tripDirty=false;const active=activeRecordForm();if(active){forms[active]={edit:null,notice:''};recordTabs[active]='form';}go(guideSteps[tourIndex].page,false,true,true);}else go(guideSteps[tourIndex].page,false,false,true);document.getElementById('coachTitle')?.focus?.();}
function pauseTour(status='paused'){tourActive=false;ui.tourStatus=status;ui.tourStep=tourIndex;saveUi();replaceCoach();}
function moveTour(delta){
 if(!dnaCanLeave()||!priorityCanLeave())return;
 const next=tourIndex+delta;
 if(next<0)return;
 if(next>=guideSteps.length){pauseTour('completed');return;}
 if(activeRecordForm()&&!canDiscard(activeRecordForm()))return;
 if(current==='trip'&&!tripCanLeave())return;
 tourIndex=next;ui.tourStep=next;ui.tourStatus='paused';saveUi();visitTourStep(true);
}
function openHelpCenter(){
 const d=document.getElementById('helpCenter');if(!d)return;
 const status=document.getElementById('tourResume');if(status)status.hidden=ui.tourStatus!=='paused';
 if(d.showModal&&!d.open){d.showModal();navOverlayOpen('helpCenter');}
}
function closeHelpCenter(){const d=document.getElementById('helpCenter');if(d?.open)d.close?.();}
function helpGo(p){closeHelpCenter();if(p==='trip')setupTrip();else if(p==='journeys')openJourneys();else go(p);}
function tourButton(){return `<button class="btn" id="homeTourButton" data-action="beginTour" data-arg="${ui.tourStatus==='paused'}">${ui.tourStatus==='paused'?'Resume guided tour':'Take a quick tour'}</button>`;}
function chooseIntent(intent){
 saveWelcome();
 if(intent==='sample'){enterSample();return;}
 if(intent==='plan'){homeNewTrip();return;}
 if(intent==='travel'){if(journeyReadOnly()){homeNewTrip();return;}if(current==='trip'&&!tripCanLeave())return;tripDirty=false;tripView='settings';tripSettingsTab='details';tripNotice='Already travelling? Enter your current destination and dates to open today’s plan. You can also Ask Companion for help now.';go('trip',false,false,true);return;}
 if(intent==='explore'){go('explore',false,false,true);return;}
 if(intent==='help'){go('help',false,false,true);return;}
 go('home',false,false,true);
}
function sampleState(region='goa'){
 const sample=clone(seed),today=new Date(),base=new Date(today);base.setDate(today.getDate()-1);
 const dates=Array.from({length:4},(_,i)=>{const d=new Date(base);d.setDate(base.getDate()+i);return dateKey(d);});
 sample.trip={...sample.trip,id:'practice-goa',name:'Sample Goa getaway',startDate:dates[0],endDate:dates[3],dates:displayDate(dates[0])+' – '+displayDate(dates[3])};
 sample.activities=[['Hotel check-in','Completed',0,'10:00','leisure'],['Candolim Beach','Completed',0,'16:00','leisure','candolim'],['Fort Aguada','Planned',1,'09:00','sightseeing','aguada'],['Sinquerim Beach','Planned',1,'14:00','leisure','sinquerim'],['Local food experience','Planned',2,'12:00','food'],['Hotel checkout','Planned',3,'10:00','leisure']].map(([title,status,d,startTime,category,guideKey],i)=>({id:'practice-act-'+i,title,status,dayDate:dates[d],startTime,category,guideKey,durationMinutes:90}));
 sample.tripArchive=[{trip:{id:'practice-archived',name:'Earlier sample coastal trip',destination:'Goa'},activities:[{id:'practice-old-act',title:'Calangute Beach',guideKey:'calangute',status:'Completed',category:'leisure'}],archivedAt:'Example'}];
 sample.retrospectives=[{id:'practice-review',tripId:'practice-archived',tripName:'Earlier sample coastal trip',rating:'5',wentWell:'Enjoyed the coastal scenery.',improve:'Allow time for rest.',lesson:'I enjoyed beaches and relaxed mornings.',createdAt:'Example'}];
 sample.memories=[{id:'practice-memory',text:'I enjoyed beaches and relaxed mornings.',approved:true,source:'Sample completed trip',retrospectiveId:'practice-review',demo:true}];
 sample.savedPlaces=[{id:'practice-place',name:'Reis Magos Fort',category:'Historic attraction',guideKey:'reis'}];
 sample.issues=[{id:'practice-issue',tripId:sample.trip.id,category:'Transport delay',status:'Resolved',notes:'Sample: adjusted itinerary.',createdAt:'Example'}];
 if(region!=='goa'&&Object.hasOwn(GUIDE_REGIONS,region)){
  const local=guideCatalog.filter(g=>guideRegion(g)===region),label=GUIDE_REGIONS[region].label;
  sample.trip={...sample.trip,id:'practice-'+region,name:'Sample '+label+' journey',destination:label,interests:['sightseeing','culture','nature']};
  sample.activities=[{id:'practice-act-0',title:'Hotel check-in',status:'Completed',dayDate:dates[0],startTime:'10:00',durationMinutes:60,category:'leisure'},...local.map((g,i)=>({id:'practice-guide-'+i,title:g.name,guideKey:g.key,status:i===0?'Completed':'Planned',dayDate:dates[Math.min(i,3)],startTime:'09:00',durationMinutes:placeSeed[g.index].duration,category:placeSeed[g.index].interest})),{id:'practice-act-5',title:'Hotel checkout',status:'Planned',dayDate:dates[3],startTime:'16:00',durationMinutes:60,category:'leisure'}];
  sample.tripArchive=[{trip:{id:'practice-archived',name:'Earlier sample '+label+' journey',destination:label,lifecycle:'completed'},activities:[{id:'practice-old-act',title:local[0].name,guideKey:local[0].key,status:'Completed',category:placeSeed[local[0].index].interest}],archivedAt:'Example'}];
  sample.retrospectives=[{...sample.retrospectives[0],tripName:sample.tripArchive[0].trip.name,wentWell:'Enjoyed exploring the local heritage.',lesson:'I enjoyed cultural sightseeing.'}];
  sample.memories=[{...sample.memories[0],text:'I enjoyed cultural sightseeing.'}];
  sample.savedPlaces=[{id:'practice-place',name:local.at(-1).name,category:placeSeed[local.at(-1).index].category,guideKey:local.at(-1).key}];
  sample.issues[0].tripId=sample.trip.id;
 }
 return sample;
}
function resetJourneySession(){
 historicalDetailsTrip=null;pdfImportReset();
 budgetEditor=null;readinessEditor=null;readinessTab='essentials';
 resetDiscovery();
 resetDnaDraft();resetPlanB();resetItineraryEditor();resetPrioritiesEditor();resetPriorityTodaySession();resetUxSession();learningNotice='';
 navResetPending=true;
 clearPilotSession();
 journeyCategory='active';journeyLimit=8;journeyDetail=null;journeyActivityLimit=12;
 selectedGuideKey='';guideBackStack=[];nearbyMode='new';guideView='overview';exploreFilter='all';exploreRegion='auto';exploreDestination='';exploreMode='all';exploreList='ideas';assistantMessages=[];issue='';tripView='day';tripSettingsTab='details';tripNotice='';tripDirty=false;sampleDay='';routeScroll={};
 for(const k of ['review','feedback']){forms[k]={edit:null,notice:''};recordTabs[k]='form';recordErrorField[k]=null;}reviewStep=0;feedbackStep=0;
}
function enterSample(region='goa'){
 if(entryPending||!Object.hasOwn(GUIDE_REGIONS,region))return;
 if(!pilotCanLeave()||!dnaCanLeave()||!priorityCanLeave())return;
 if(accountBusy()){alert('Wait for the account operation to finish first.');return;}
 if(temporaryMode&&!entryScratch){alert('Exit your temporary session before trying the sample trip.');return;}
 if(demoMode){closeHelpCenter();go('home');return;}
 if(activeRecordForm()&&!canDiscard(activeRecordForm()))return;
 if(current==='trip'&&!tripCanLeave())return;
 closeHelpCenter();saveWelcome();realSession={state,assistantMessages,issue};demoMode=true;state=sampleState(region);resetJourneySession();resetProactiveSession();go('home',false,true,true);
}
function exitSample(){
 if(!demoMode||!confirm('Exit the sample trip? All practice changes will be discarded. Your actual travel data is unchanged.'))return;
 const previous=realSession;demoMode=false;realSession=null;state=previous.state;resetJourneySession();resetProactiveSession();assistantMessages=previous.assistantMessages;issue=previous.issue;go('home',false,true,true);
}
function tripStage(){
 const t=state.trip,now=dateKey(new Date());
 if(!t.destination||t.destination==='Destination to be confirmed'||!t.startDate||!t.endDate||!validDateValue(t.startDate)||!validDateValue(t.endDate)||t.endDate<t.startDate)return 'setup';
 if(now<t.startDate)return 'before';
 if(now>t.endDate)return 'after';
 return 'during';
}
function nextAction(){
 const stage=tripStage(),today=dateKey(new Date()),dates=dateRange(),valid=dates.map(dateKey);
 if(stage==='setup')return {title:'Set up your trip',text:'Add your destination, travel dates and interests so Companion can make useful suggestions.',action:'setupTrip',label:'Set trip details'};
 if(stage==='after')return {title:'How was your trip?',text:state.retrospectives.some(r=>r.tripId===state.trip.id)?'Review your saved experience or start a new trip.':'Capture what you enjoyed and what you would do differently.',action:state.retrospectives.some(r=>r.tripId===state.trip.id)?"setTripView":"go",arg:state.retrospectives.some(r=>r.tripId===state.trip.id)?"settings":"review",label:state.retrospectives.some(r=>r.tripId===state.trip.id)?'Plan another trip':'Review my trip'};
 if(stage==='during')return {title:'What’s happening today?',text:'See your plan for today, track activities and get help if something changes.',action:'openToday',label:'View today'};
 const empty=valid.find(k=>!state.activities.some(a=>a.dayDate===k&&a.status!=='Skipped'));
 if(empty)return {title:'Your plan needs a little more detail',text:'Day '+(valid.indexOf(empty)+1)+' has no planned activities. Explore ideas or generate suggestions.',action:'openDayIndex',arg:valid.indexOf(empty),label:'Plan that day'};
 return {title:'Your itinerary is ready to review',text:'Check activity timings and planning warnings before you travel.',action:"setTripView",arg:"day",label:'Review itinerary'};
}
function openDayIndex(i){jumpToDay(i);}
function openToday(){if(entryPending||accountBusy())return false;return go('today',false,false,true);}
/* PR-013: Today is a read-only projection of the active workspace.
   Device-local dates/times, never a location, route ETA or inferred completion. */
function todayClock(minutes){
 return String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
}
function todayModel(now=new Date()){
 const day=dateKey(now),mins=now.getHours()*60+now.getMinutes(),t=state.trip;
 const valid=!!t.startDate&&!!t.endDate&&validDateValue(t.startDate)&&validDateValue(t.endDate)&&t.startDate<=t.endDate;
 const dates=valid?dateRange().map(dateKey):[];
 const stage=!valid||!t.destination||t.destination==='Destination to be confirmed'?'setup':day<t.startDate?'before':day>t.endDate?'after':dates.includes(day)?'during':'setup';
 if(stage!=='during')return {stage,day,mins};
 const rows=state.activities.map((a,i)=>({a,i,start:planMins(a.startTime)})).filter(x=>x.a.dayDate===day);
 const pending=rows.filter(x=>x.a.status==='Planned');
 const timed=pending.filter(x=>x.start!==null).sort((a,b)=>a.start-b.start||a.i-b.i);
 const unknown=pending.filter(x=>x.start===null);
 const upcoming=timed.filter(x=>x.start>=mins);
 const earlier=timed.filter(x=>x.start<mins);
 const scheduledNow=timed.find(x=>x.start<=mins&&planValidDuration(x.a.durationMinutes)&&x.start+Number(x.a.durationMinutes)>mins);
 const next=scheduledNow||upcoming[0]||null;
 const lead=Number(effectiveDna().buffer||30);
 const checkTime=next?Math.max(0,next.start-lead):null;
 const reminder=!next?'':scheduledNow?'Scheduled window now · confirm actual progress':mins>=checkTime?'Check readiness now': 'Check readiness at '+todayClock(checkTime);
 const completed=rows.filter(x=>x.a.status==='Completed').length;
 const postponed=rows.filter(x=>x.a.status==='Postponed').length;
 const skipped=rows.filter(x=>x.a.status==='Skipped').length;
 const other=rows.length-pending.length-completed-postponed-skipped;
 const unassigned=state.activities.filter(a=>a.status==='Planned'&&!dates.includes(a.dayDate||'')).length;
 const priorPending=state.activities.filter(a=>a.status==='Planned'&&dates.includes(a.dayDate)&&a.dayDate<day).length;
 const issues=state.issues.filter(x=>x.tripId===t.id&&x.status!=='Resolved').length;
 return {stage,day,mins,dayNumber:dates.indexOf(day)+1,dayCount:dates.length,rows,completed,postponed,skipped,other,pending,earlier,unknown,upcoming,scheduledNow,next,lead,checkTime,reminder,unassigned,priorPending,issues,warnings:feasibilityForDay(day).warnings};
}
/* PR-015: bounded, read-only Companion check-in and explicit disruption choices.
   Derived only from the active workspace, saved dates and device-local clock.
   No live observations, background monitoring, new records or new permissions. */
const COMPANION_PROMPTS=Object.freeze({focus:'What should I focus on next?',commitments:'How do my priorities fit around this trip?'});
const COMPANION_DISRUPTIONS=Object.freeze({
 delay30:'Running 30 min late',delay60:'Running 1 hour late',delay120:'Running 2 hours late',
 weather:'Weather concern',closed:'Venue unavailable',comfort:'Need a slower plan',
 access:'Access or transport concern',budget:'Cost concern'
});
const COMPANION_CHECKS=Object.freeze({
 change:'Confirm the new plan, bookings and the time you actually have.',
 delay30:'Confirm the actual delay and fixed booking times; the proposed time is an estimate.',
 delay60:'Confirm the actual delay and fixed booking times; the proposed time is an estimate.',
 delay120:'Confirm the actual delay and fixed booking times; the proposed time is an estimate.',
 weather:'Verify current local conditions and official advice. Sheltered alternatives are not verified; do not travel in unsafe conditions.',
 closed:'Confirm closure or availability directly with the venue. Do not assume a new time will be available.',
 comfort:'Check effort, rest, seating and suitable facilities yourself.',
 budget:'Confirm total charges, fees and cancellation costs. Alternative prices are not verified.',
 access:'Confirm access, transport and realistic travel time with the provider. Suitability is not verified.'
});
function companionAvailable(){
 return !entryPending&&!accountBusy()&&(!storageReadFailed||demoMode||temporaryMode);
}
function companionContext(now=new Date(),model=null){
 if(!companionAvailable())return {stage:'unavailable'};
 const m=model||todayModel(now),t=state.trip;
 // An explicit lifecycle overrides a date-derived stage for new guidance.
 const outcome=Object.hasOwn(JOURNEY_OUTCOMES,t.lifecycle)?t.lifecycle:'';
 const stage=outcome||m.stage,issues=!!t.id&&tripHasContent(t,state.activities)?state.issues.filter(x=>x.tripId===t.id&&['Unresolved','Partially resolved'].includes(x.status)).length:0;
 const planned=state.activities.filter(a=>a.status==='Planned').length;
 const review=state.retrospectives.some(r=>r.tripId===t.id);
 let text='',action='setupTrip',arg='',label='Set trip details';
 switch(stage){
  case 'before':text='Before departure, check missing timings, estimated planning gaps and fixed arrangements.';action='setTripView';arg='overview';label='Review itinerary';break;
  case 'during':
   text=m.earlier.length?'A planned start has passed. Confirm actual progress before changing the itinerary.':m.unknown.length||m.unassigned||m.priorPending||m.other||m.warnings.length?'Review unfinished activity details and timing warnings before choosing your next step.':m.next?'Check readiness for the next scheduled activity; confirm actual conditions locally.':'Keep time flexible, or compare ideas if you want to change the day.';
   action='openToday';label='Open Today';break;
  case 'after':case 'completed':
   text=review?'Review your recorded experience and any lessons you wish to approve.':'Capture your experience; saved activity outcomes are not inferred from dates.';
   action='go';arg='review';label='Review trip';break;
  case 'postponed':case 'cancelled':
   text='This trip has an explicit '+stage+' status. Review the saved journey before choosing any new travel plan.';
   action='setTripView';arg='overview';label='View saved trip';break;
  default:text='Add your destination and valid travel dates to tailor the next steps.';
 }
 return {stage,text,action,arg,label,issues,planned,review};
}
/* PR-021B: derive chronology from canonical dates, not displayed labels or time alone.
   Elapsed and undated planned records remain planned until the traveller acts. */
function companionChronology(now=new Date()){
 const t=state.trip,day=dateKey(now),minute=now.getHours()*60+now.getMinutes();
 const valid=priorityDate(t.startDate)&&priorityDate(t.endDate)&&t.startDate<=t.endDate;
 const active=valid&&!!journeyDestination(t)&&!Object.hasOwn(JOURNEY_OUTCOMES,t.lifecycle);
 const result={upcoming:[],elapsed:[],untimed:[],unassigned:[],inactive:[]};
 for(const a of state.activities){
  if(a.status!=='Planned')continue;
  if(!active){result.inactive.push(a);continue;}
  if(!priorityDate(a.dayDate)||a.dayDate<t.startDate||a.dayDate>t.endDate){result.unassigned.push(a);continue;}
  const start=planMins(a.startTime);
  if(a.dayDate<day||(a.dayDate===day&&start!==null&&start<minute)){result.elapsed.push(a);continue;}
  if(start===null){result.untimed.push(a);continue;}
  result.upcoming.push(a);
 }
 result.upcoming.sort((a,b)=>a.dayDate.localeCompare(b.dayDate)||planMins(a.startTime)-planMins(b.startTime));
 return result;
}
function companionBudgetText(){
 if(!companionAvailable()||!budgetAvailable()||(!demoMode&&!temporaryMode&&!inAccountMode()&&!storeMatches()))return 'Trip budget is unavailable in this workspace. Reload or recover the current records before reviewing costs.';
 const t=state.trip,p=t.budgetPlan;
 if(!p)return 'No live prices or trip expense totals are available: no budget has been entered for this trip. Add estimates and payments in My Trip → Budget; missing cost is not zero.';
 const m=budgetModel(t,state.activities),money=v=>budgetMoney(v,p.currency);
 const balance=(v,label,over=' over allocation')=>label+' '+money(Math.abs(v))+(v<0?over:' remaining');
 const comparable=p.options.filter(o=>budgetCompare(t,state.activities,p,o,m)!==null).length;
 return 'Saved allocation: '+money(p.total)+'. Recorded net spend: '+money(m.spent)+'. '+balance(m.unspent,'Recorded balance:')+'. Known estimated forecast (including recorded spend): '+money(m.projected)+'. '+balance(m.balance,'Projected balance:')+'. Reserve: '+money(p.reserve)+'. '+balance(m.available,'Reserve-adjusted projected balance:',' over reserve-adjusted allowance')+'. '+
  (m.unknown||m.actualUnknown||m.orphan.length?'Incomplete ledger: '+m.unknown+' unknown forecast cost(s), '+m.actualUnknown+' unknown actual payment(s), '+m.orphan.length+' unmatched link(s). Totals may be incomplete. ':'Based only on entered costs. ')+
  (m.unsettled?m.unsettled+' unsettled ledger item(s). ':'')+
  (comparable?comparable+' comparable user-entered quote(s) available in Budget; they are not live prices or quotes for generated Plan B ideas. ':'')+
  'Alternative prices and savings are unknown unless you enter comparable quotes. Review My Trip → Budget.';
}
function companionNextAction(now=new Date(),explicit=false,surface='home'){
 const c=companionContext(now);
 if(c.stage==='unavailable')return null;
 // Reuse the same opt-in cue ranking; an explicitly requested focus may use
 // current trip data even with automatic cues off, never resurrect paused cues.
 const row=proactiveRows(now,surface,explicit)[0];
 if(!row)return null;
 const destinations={priorities:['go','priorities','My Priorities'],budget:['budgetOpen','','Budget'],readiness:['readyOpen','essentials','Trip readiness'],trip:c.stage==='after'?['go','review','Trip review']:['setTripView','overview','My trip']};
 const [action,arg,label]=destinations[row.category];
 return {...row,source:row.category,action,arg,label};
}
function companionIssueText(c){
 return c.issues?c.issues+' recorded unresolved or partially resolved issue'+(c.issues===1?'':'s')+' for this trip. Review the actual status with the provider.':'';
}
function companionHomeHint(model){
 const c=companionContext(new Date(),model);
 if(c.stage==='unavailable'||c.stage==='setup')return '';
 const issue=companionIssueText(c);
 return '<details class="companion-hint journey-checkin"><summary>Companion check-in'+(issue?' · issue to review':'')+'</summary><p>'+esc(c.text)+(issue?' '+esc(issue):'')+'</p>'+(issue?'<button class="btn" type="button" data-action="go" data-arg="help">Review issue support</button>':'')+'</details>';
}
function companionTodayPanel(m){
 const c=companionContext(new Date(),m);
 if(c.stage!=='during')return '';
 return '<details class="card companion-disruptions"><summary>Has something changed? Compare Plan B</summary><p class="muted">Choose a reason you have observed. This does not detect disruptions or change your plan. Plan B starts from today’s next or unfinished activity, or an open slot if none can be selected safely.</p><div class="row ux-wrap companion-actions">'+Object.entries(COMPANION_DISRUPTIONS).map(([reason,label])=>'<button class="btn" type="button" data-action="companionDisruption" data-arg="'+reason+'">'+esc(label)+'</button>').join('')+'</div><p class="muted">Verify real conditions and the affected activity before choosing an alternative.</p>'+(c.issues?'<p>'+esc(companionIssueText(c))+'</p><button class="btn" type="button" data-action="go" data-arg="help">Review issue support</button>':'')+'</details>';
}
function companionDisruption(reason){
 if(navMoving||current!=='today'||!companionAvailable()||!Object.hasOwn(COMPANION_DISRUPTIONS,reason)||(uxAgendaFilter==='personal'&&priorityTodayAvailable())||companionContext().stage!=='during')return false;
 return todayPlanB(reason);
}
function companionPriorityProjection(){
 if(!companionAvailable())return {kind:'unavailable',windows:[]};
 const m=priorityTravelModel();
 if(m.kind!=='ready')return {kind:m.kind,windows:[]};
 // Only opted-in unfinished schedules in the supported trip window. Do not
 // copy titles, notes, IDs, personal history or snooze dates into the preview.
 const windows=[];
 for(const row of m.groups.during){
  const minute=planMins(row.dueTime);
  if(minute===null)continue;
  for(const item of row.items)windows.push([item.date,minute]);
 }
 windows.sort((a,b)=>a[0].localeCompare(b[0])||a[1]-b[1]);
 return {kind:'ready',windows,counts:m.counts,overlaps:m.groups.during.reduce((n,row)=>n+row.items.filter(i=>i.overlap).length,0)};
}
function companionOptionOverlap(o,projection){
 const minute=planMins(o.time);
 if(projection.kind!=='ready'||minute===null||!planValidDuration(o.duration))return 0;
 return projection.windows.filter(([day,t])=>day===o.day&&t>=minute&&t<minute+Number(o.duration)).length;
}
function companionOptionHint(o,projection){
 const count=companionOptionOverlap(o,projection);
 return count?'<p class="callout companion-overlap"><b>Possible priority overlap:</b> '+count+' opted-in commitment occurrence'+(count===1?'':'s')+' scheduled within this estimated activity interval. Original due times are unchanged; confirm your arrangements before applying.</p>':'';
}
function companionPlanCheck(ctx,projection){
 if(!companionAvailable())return '';
 const note=COMPANION_CHECKS[ctx.reason];
 if(!note)return '';
 return '<section class="card companion-plan-check"><h3>Before choosing</h3><p><b>'+esc(PLAN_B_REASONS[ctx.reason])+(ctx.reason==='change'?' · default planning reason':' · selected by you')+'</b></p><p>'+esc(note)+(ctx.reason==='budget'?' '+esc(companionBudgetText()):'')+'</p><p class="muted">'+(projection.kind==='ready'?'Options also check entered times of opted-in priorities for possible overlap. Untimed commitments, travel time and actual availability are not verified.':projection.kind==='unavailable'?'Personal priority comparison is unavailable in this workspace.':'Personal overlap checks need valid trip dates and opted-in commitments with entered times.')+' Nothing changes automatically.</p></section>';
}
function companionCommitmentAnswer(){
 const projection=companionPriorityProjection();
 if(projection.kind==='unavailable')return 'Personal priority comparison is unavailable in this workspace. Manage device-local commitments in your guest workspace; they are never copied into an account.';
 if(projection.kind==='optin')return 'No unfinished travel-relevant commitments are available for comparison. You can opt in from My Priorities; Today still shows due or overdue local reminders.';
 if(projection.kind!=='ready')return 'Save valid current trip dates (up to 31 days) before comparing opted-in priorities. Today can still show in-app due reminders without a trip.';
 const c=projection.counts;
 return 'Based on your entered dates and opted-in schedules: '+c.before+' occurrence(s) before, '+c.during+' during and '+c.after+' after your trip, including the existing seven-day review window. '+projection.overlaps+' possible entered-time overlap(s) with planned activities. Open My Priorities to review details. No deadline or activity is moved automatically.';
}
function companionFocusAnswer(){
 const c=companionContext();
 if(c.stage==='unavailable')return 'Current workspace is unavailable for contextual guidance. Recover your saved records or finish the account operation before reviewing your plan.';
 const ranked=companionNextAction(new Date(),true,'focus');
 return (ranked?ranked.title+'. '+ranked.detail+' Open '+ranked.label+'. ':'')+c.text+(c.issues?' '+companionIssueText(c):'')+' Use '+(ranked?ranked.label:c.label)+' to decide your next step. Based only on saved plans and device-local time; no live conditions or bookings have been checked.';
}
function companionHelpCard(){
 const c=companionContext();
 if(c.stage==='unavailable')return '';
 return '<section class="card companion-checkin"><div class="row ux-wrap"><h3>Companion check-in</h3><span class="tag">'+esc(({setup:'Getting started',before:'Before trip',during:'During trip',after:'After trip',completed:'Completed trip',postponed:'Postponed trip',cancelled:'Cancelled trip'})[c.stage])+'</span></div><p>'+esc(c.text)+'</p>'+(c.issues?'<p>'+esc(companionIssueText(c))+'</p>':'')+'<div class="row ux-wrap companion-actions"><button class="btn primary" type="button" data-action="'+c.action+'" data-arg="'+esc(c.arg)+'">'+esc(c.label)+'</button><button class="btn" type="button" data-action="contextAssistant" data-arg="focus">Explain my next step</button><button class="btn" type="button" data-action="contextAssistant" data-arg="commitments">Check trip priorities</button></div><p class="muted">Saved plans and user-reported issues only. No live monitoring.</p></section>';
}
function contextAssistant(promptKey){
 if(navMoving||current!=='help'||!companionAvailable()||!Object.hasOwn(COMPANION_PROMPTS,promptKey))return false;
 quickAssistant(COMPANION_PROMPTS[promptKey]);return true;
}

function todayHomeCard(model=todayModel()){
 if(model.stage!=='during')return '';
 const item=model.next, title=item?esc(item.a.title):model.pending.length?'Review unfinished activities':'No pending activity today';
 return `<section class="card next-best today-home"><div class="row"><div><h3>What’s happening today?</h3><p class="muted">Day ${model.dayNumber} of ${model.dayCount} · ${esc(displayDate(model.day))}</p></div><span class="tag">${model.completed} of ${model.rows.length} done</span></div><div class="today-home-next"><b>${title}</b><small>${item?esc(item.a.startTime)+' · '+esc(model.reminder):'See today’s plan and decide what to do next.'}</small></div>${companionHomeHint(model)}<button class="btn primary" data-action="openToday">View today →</button></section>`;
}
function todayNextAction(m){
 if(m.next)return {title:m.scheduledNow?'Check your current activity':m.mins>=m.checkTime?'Get ready for your next activity':'Your next activity',text:m.reminder,action:'todayDay',label:'View today’s itinerary'};
 if(m.pending.length||m.other)return {title:'Review unfinished activities',text:'Check earlier plans or activities without a confirmed time. No activity changes automatically.',action:'todayDay',label:'Review today’s itinerary'};
 if(m.unassigned||m.priorPending)return {title:'Review unfinished activities',text:'Check earlier days and unassigned activities. No activity changes automatically.',action:'setTripView',arg:'overview',label:'Review all days'};
 if(m.issues)return {title:'Review an open travel issue',text:'You have a recorded issue that may need attention.',action:'go',arg:'help',label:'Ask Companion'};
 return {title:m.rows.length?'Enjoy your free time':'No activities scheduled today',text:'Keep some time free or compare flexible ideas with Plan B.',action:'todayPlanB',label:'Compare ideas'};
}
function todayDay(){
 if(current!=='today'||entryPending||accountBusy())return false;
 const model=todayModel(),i=dayGroups().findIndex(d=>d.key===model.day);
 if(model.stage!=='during'||i<0)return false;
 jumpToDay(i);return current==='trip';
}
function todayPlanB(reason=null){
 if(current!=='today'||entryPending||accountBusy())return false;
 const model=todayModel();
 if(model.stage!=='during')return false;
 const target=model.next||model.earlier[0]||model.unknown[0];
 if(target&&planBTargets().some(x=>x.i===target.i))return openPlanB(target.i,false,null,true,reason);
 // An explicit open slot on TODAY, independent of the previously focused day.
 return openPlanB(null,true,model.day,true,reason);
}
function todayGuide(){
 if(current!=='today'||entryPending||accountBusy())return false;
 const model=todayModel(),item=model.next||model.earlier?.[0]||model.unknown?.[0],guide=item&&activityGuide(item.a);
 if(model.stage!=='during'||!guide)return false;
 openGuide(guide.key);
 if(current==='explore'&&selectedGuideKey===guide.key){setGuideView('facilities');return true;}
 return false;
}
function refreshToday(){if(current==='today'&&!entryPending&&!accountBusy()){priorityTodayContext().notice='';return go('today',false,true,false);}return false;}
function pageToday(){
 const actual=todayModel(),inactive=journeyReadOnly()||Object.hasOwn(JOURNEY_OUTCOMES,state.trip.lifecycle),m=inactive?{stage:'inactive',day:actual.day,mins:actual.mins}:actual,showTravel=uxAgendaFilter!=='personal'||!priorityTodayAvailable();
 if(m.stage!=='during')return `<section class="panel today-panel"><h2>Today</h2><p>${Object.hasOwn(JOURNEY_OUTCOMES,state.trip.lifecycle)?'This trip is '+esc(state.trip.lifecycle)+'. Review the saved journey or reopen it before planning travel.':inactive?'No current trip day matches your device date. Review the saved journey or create another trip.':'No current trip day matches your device date. Set your dates or open your trip to plan ahead.'}</p><div class="row ux-wrap"><button class="btn primary" data-action="setupTrip">Trip settings</button><button class="btn" data-action="go" data-arg="home">Home</button><button class="btn" data-action="refreshToday">Refresh time</button></div>${proactiveRegion('today')}${uxAgendaTabs(m)}${priorityTodayPanel(m)}<details class="card journey-today-summary"><summary>Today at a glance</summary>${uxAgendaGlance(m)}</details></section>`;
 const next=m.next,context=next||m.earlier[0]||m.unknown[0],guide=context&&activityGuide(context.a),d=effectiveDna(),action=todayNextAction(m);
 const status=(x)=>x.start===null?'Time not set':planValidDuration(x.a.durationMinutes)&&x.start<=m.mins&&x.start+Number(x.a.durationMinutes)>m.mins?'Scheduled window':x.start<m.mins?'Start passed · check status':'Upcoming';
 const transport=d.transport?DNA_FIELDS.transport.choices[d.transport]:null;
 const prepare=[transport?'Check '+transport.toLowerCase()+' availability and actual travel time.':'Check transport, travel time and parking before leaving.',d.access==='stepfree'?'Confirm step-free access and suitable toilets.':d.walking==='low'?'Check walking distance, seating and rest options.':'Check opening hours, food, water and toilets.',d.cost==='budget'?'Check actual charges and free alternatives.':'Check tickets, booking details and actual costs.'];
 const counts=m.pending.length+' planned · '+m.completed+' completed'+(m.postponed?' · '+m.postponed+' postponed':'')+(m.skipped?' · '+m.skipped+' skipped':'')+(m.other?' · '+m.other+' other status':'');
 return `<section class="panel today-panel"><div class="row"><div><h2>Today</h2><p class="muted">${esc(state.trip.destination||'Destination not set')} · ${esc(displayDate(m.day))} · Day ${m.dayNumber} of ${m.dayCount}</p></div><button class="btn" data-action="refreshToday">Refresh time</button></div>
 <p class="muted today-clock">Device time: ${todayClock(m.mins)} · Check your clock and destination time zone.</p>
 ${proactiveRegion('today')}
 ${showTravel?` <article class="card today-next"><h3>${esc(action.title)}</h3>${next?`<h3 class="today-name">${esc(next.a.title)}</h3><p>${esc(next.a.startTime)} · ${planValidDuration(next.a.durationMinutes)?esc(next.a.durationMinutes)+' min':'Duration not set'} · ${esc(status(next))}</p><p><b>${esc(m.reminder)}</b></p><small class="muted">${m.lead} min planning buffer (${d.buffer?'Travel DNA':'default'}); not a departure time or travel estimate.</small>`:`<p>${esc(action.text)}</p>`}
 <div class="row today-actions"><button class="btn primary" data-action="${action.action}" data-arg="${esc(action.arg||'')}">${esc(action.label)}</button>${action.action!=='todayPlanB'?'<button class="btn" data-action="todayPlanB">Plan B</button>':''}</div></article>
 ` : ''}
 ${uxAgendaTabs(m)}
 ${priorityTodayPanel(m)}
 <details class="card journey-today-summary"><summary>Today at a glance &amp; progress</summary>${uxAgendaGlance(m)}${showTravel?`<div class="today-progress"><b>${m.completed} of ${m.rows.length} ${m.rows.length===1?'activity':'activities'} done today</b><div class="progress" role="progressbar" aria-label="Today’s activity completion" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${m.rows.length?Math.round(100*m.completed/m.rows.length):0}"><span style="width:${m.rows.length?Math.round(100*m.completed/m.rows.length):0}%"></span></div><small>${esc(counts)}</small></div>` : ''}</details>
 ${showTravel?` ${companionTodayPanel(m)}
 ${readyHasContent(state.trip.readinessPlan)?readySummary(state.trip,true,true):''}
 ${m.earlier.length||m.unknown.length||m.unassigned||m.priorPending||m.issues||m.other||m.warnings.length?`<div class="callout today-attention"><b>Needs your attention</b><ul>${m.earlier.length?'<li>'+m.earlier.length+' planned start(s) already passed — check actual status.</li>':''}${m.unknown.length?'<li>'+m.unknown.length+' activity time(s) not set.</li>':''}${m.unassigned?'<li>'+m.unassigned+' planned activity(s) outside assigned trip days.</li>':''}${m.priorPending?'<li>'+m.priorPending+' earlier-day activity(s) still planned.</li>':''}${m.issues?'<li>'+m.issues+' unresolved or partially resolved trip issue(s).</li>':''}${m.other?'<li>'+m.other+' activity record(s) with other status.</li>':''}${m.warnings.slice(0,2).map(w=>'<li>'+esc(w)+'</li>').join('')}${m.warnings.length>2?'<li>More planning warnings in My trip.</li>':''}</ul><div class="row today-actions"><button class="btn" data-action="todayDay">Review day</button><button class="btn" data-action="setTripView" data-arg="overview">All days</button></div></div>`:''}` : ''}
 ${showTravel?` <section class="card today-essentials"><h3>Before you head out</h3>${guide?`<p><b>${esc(guide.name)}</b> · curated guide, current conditions not checked.</p><button class="btn" data-action="todayGuide">Facilities &amp; transport</button>`:'<p class="muted">No matched destination guide for the selected activity. Check these basics locally.</p>'}<ul>${prepare.map(x=>'<li>'+esc(x)+'</li>').join('')}</ul>${guide?.theme==='coast'?'<p class="muted">Coastal activity: verify weather, sea conditions and local signs.</p>':''}</section>
 <div class="row today-actions"><button class="btn" data-action="go" data-arg="help">Ask Companion</button><button class="btn" data-action="go" data-arg="explore">Explore nearby ideas</button><button class="btn" data-action="go" data-arg="dna">Travel DNA</button></div><p class="footer">Local planning only. No live traffic, weather, availability or device notifications. Nothing is marked done, moved or shared automatically.</p>` : ''}</section>`;
}

/* PR-010A | Journeys are views of the existing current trip and archive.
   Dates classify journeys, never used as proof of an actual visit/completion. */
const JOURNEY_CATEGORIES=Object.freeze({active:'Active',upcoming:'Upcoming',planning:'Planning',postponed:'Postponed',completed:'Completed',cancelled:'Cancelled',past:'Past journeys'});
let journeyCategory='active',journeyLimit=8,journeyDetail=null,journeyActivityLimit=12;
function tripHasContent(t,activities=[]){
 if(!t)return false;
 return Boolean(readyHasContent(t.readinessPlan)||t.budgetPlan||(Array.isArray(activities)&&activities.length)||String(t.destination||'').trim()||t.startDate||t.endDate||t.dates||(String(t.name||'').trim()&&!['my new trip','my trip','your next trip'].includes(String(t.name).trim().toLowerCase())));
}
function establishedUser(){
 return state.onboardingComplete===true||tripHasContent(state.trip,state.activities)||state.tripArchive.some(a=>tripHasContent(a.trip,a.activities))||state.retrospectives.length>0;
}
function showSampleChoices(){return !demoMode&&!establishedUser()&&(!temporaryMode||entryScratch);}
function dismissSamples(){
 if(current!=='home'||entryPending||demoMode||accountBusy()||!showSampleChoices())return false;
 if(!commitRecordChange(()=>{state.onboardingComplete=true;}))return false;
 go('home',false,false,true);return true;
}
function journeyStatus(t,now=dateKey(new Date())){
 if(t&&Object.hasOwn(JOURNEY_OUTCOMES,t.lifecycle))return t.lifecycle;
 const start=t?.startDate,end=t?.endDate;
 if(!start||!end||!validDateValue(start)||!validDateValue(end)||end<start)return 'planning';
 return now<start?'upcoming':now>end?'past':'active';
}
/* PR-022B.1: elapsed dates are read-only, not an inferred completion.
   Explicit completed/cancelled status also protects the current workspace. */
function journeyReadOnly(t=state.trip,now=dateKey(new Date())){
 const status=journeyStatus(t,now);
 return ['past','completed','cancelled'].includes(status)||(status==='postponed'&&validDateValue(t.endDate)&&!!t.endDate&&now>t.endDate);
}
function recentJourneyReview(now=dateKey(new Date())){
 const eligible=journeyEntries().filter(e=>['past','completed'].includes(e.category)&&validDateValue(e.trip.endDate)&&e.trip.endDate&&
  now>=e.trip.endDate&&dateRangeCount(e.trip.endDate,now)-1<=7&&e.trip.id&&
  !state.retrospectives.some(r=>r.tripId===e.trip.id)&&journeyEntries().filter(x=>x.trip.id===e.trip.id).length===1);
 return eligible.sort((a,b)=>b.trip.endDate.localeCompare(a.trip.endDate))[0]||null;
}
function recentJourneyCue(){
 const e=recentJourneyReview();if(!e)return '';
 return '<section class="card next-best"><div class="row ux-wrap"><div><h3>How was your trip?</h3><p class="muted">Capture your experience · '+esc(e.trip.name||e.trip.destination||'Recent journey')+' · '+esc(journeyDateText(e.trip))+'</p></div><button class="btn primary" data-action="reviewJourney" data-arg="'+e.index+'">Review trip</button></div></section>';
}
let historicalDetailsTrip=null;
function historicalDetailsAllowed(){return historicalDetailsTrip===state.trip&&current==='trip'&&tripView==='settings'&&tripSettingsTab==='details';}
function historicalCorrectDetails(){
 if(current!=='trip'||!journeyReadOnly()||entryPending||accountBusy()||storageReadFailed||!tripCanLeave()||!confirm('Correct saved trip details? This changes historical trip information. Your recorded activity outcomes and expenses will be retained.'))return false;
 historicalDetailsTrip=state.trip;tripView='settings';tripSettingsTab='details';tripDirty=false;return go('trip',false,false,true);
}
function historicalCorrectOutcome(index){
 if(current!=='trip'||tripView!=='day'||!journeyReadOnly()||entryPending||accountBusy()||storageReadFailed||!Number.isInteger(index)||!state.activities[index])return false;
 const a=state.activities[index],scope=state,old=JSON.stringify(a);
 const value=prompt('Correct actual outcome: enter Completed, Planned (not confirmed), Skipped, or Postponed.',a.status||'Planned');
 if(!['Completed','Planned','Skipped','Postponed'].includes(value)||value===a.status)return false;
 if(!confirm('Change the saved actual outcome of this past activity? No itinerary timing or other activity will change.'))return false;
 if(state!==scope||state.activities[index]!==a||JSON.stringify(a)!==old||!journeyReadOnly())return false;
 return commitRecordChange(()=>{a.status=value;a.completionConfirmed=value==='Completed';a.statusChangedAt=new Date().toISOString();a.statusReason='';})&&go('trip',false,true,true);
}
function journeyEntries(){
 const all=[];
 if(tripHasContent(state.trip,state.activities))all.push({trip:state.trip,activities:state.activities,index:-1,category:journeyStatus(state.trip)});
 state.tripArchive.forEach((a,index)=>{if(a?.trip&&tripHasContent(a.trip,a.activities))all.push({trip:a.trip,activities:a.activities,index,category:journeyStatus(a.trip)});});
 return all;
}
function journeyCounts(entries=journeyEntries()){
 const counts=Object.fromEntries(Object.keys(JOURNEY_CATEGORIES).map(k=>[k,0]));for(const entry of entries)counts[entry.category]++;
 return counts;
}
function tripDisplayDates(t){
 const start=t.startDate,end=t.endDate;
 if(start&&end&&validDateValue(start)&&validDateValue(end)&&end>=start)return displayDate(start)+' – '+displayDate(end)+(start.slice(0,4)!==end.slice(0,4)?' ('+start.slice(0,4)+'–'+end.slice(0,4)+')':'');
 if(start||end)return 'Dates need review';
 return t.dates||'Dates not set';
}
function journeyDateText(t){return t.startDate&&t.endDate&&validDateValue(t.startDate)&&validDateValue(t.endDate)&&t.endDate>=t.startDate?t.startDate+' – '+t.endDate:(t.dates||'Dates not set');}
function sortJourneys(entries,category){
 // Current workspace is first; future dates ascend, past dates descend, archive order resolves ties.
 return entries.filter(e=>e.category===category).sort((a,b)=>{
  if(category==='upcoming')return String(a.trip.startDate||'').localeCompare(String(b.trip.startDate||''))||(a.index===-1?-1:b.index===-1?1:b.index-a.index);
  if(a.index===-1)return -1;if(b.index===-1)return 1;
  if(category==='active')return String(a.trip.startDate||'').localeCompare(String(b.trip.startDate||''))||b.index-a.index;
  if(category==='past')return String(b.trip.endDate||'').localeCompare(String(a.trip.endDate||''))||b.index-a.index;
  return b.index-a.index;
 });
}
function journeyDefault(){const counts=journeyCounts();return ['active','upcoming','planning','postponed','completed','cancelled','past'].find(c=>counts[c]>0)||'planning';}
function journeyPanel(compact='',expanded='',showRecent=true){
 const entries=journeyEntries(),counts=journeyCounts(entries),personal=!demoMode&&!temporaryMode;
 const categories=personal?Object.entries(JOURNEY_CATEGORIES).filter(([key])=>counts[key]>0).map(([key,title])=>{
  const first=sortJourneys(entries,key)[0];
  return `<button class="journey-category" data-action="selectJourneyCategory" data-arg="${key}"><span class="row"><b>${title}</b><span class="tag">${counts[key]}</span></span><small>${first?esc(first.trip.name||first.trip.destination||'Untitled trip'):'No trips yet'}</small><span class="journey-link">View ${key==='past'?'history':'trips'} ›</span></button>`;
 }).join(''):'';
 return `<section class="card journey-hub">${compact}<details>${homeGroupSummary('My journeys · '+(personal?entries.length+' saved':demoMode?'practice only':'temporary only'),'⌖',personal?'Current, upcoming and past trips':demoMode?'Current and practice journeys':'Current journey details')}<div class="home-group-content">${expanded}${personal?(entries.length?'<div class="journey-grid">'+categories+'</div>':'<p class="muted">No trips planned yet.</p>'):''}</div></details>${personal?'<button class="btn" data-action="openJourneys">View all</button>':''}${personal&&showRecent?recentJourneyCue():''}</section>`;
}
function homeRecommendations(){
 if(demoMode||temporaryMode||!establishedUser())return '';
 const tags=personalisationEnabled()?[...new Set([...historyTags(),...memoryTags()])].slice(0,3):[];
 if(tags.length)return `<section class="card next-best"><h3>Recommended for you</h3><p>Your completed activities or approved lessons suggest an interest in ${esc(tags.map(labelInterest).join(', '))}. Explore related ideas for your current destination.</p><button class="btn" data-action="go" data-arg="explore">Explore recommendations →</button></section>`;
 return `<section class="card next-best"><h3>Discover with Companion</h3><p>${personalisationEnabled()?'Explore ideas based on current trip interests while you build your travel history.':'Suggestions use your current trip interests. Past travel history is not used unless you opt in.'}</p><button class="btn" data-action="go" data-arg="explore">Explore ideas →</button></section>`;
}
function homeNewTrip(){
 if(entryPending||accountBusy())return;
 if(tripHasContent(state.trip,state.activities)){startNewTrip();return;}
 setupTrip();
}
function openJourneys(){
 journeyCategory=journeyDefault();journeyLimit=8;journeyDetail=null;journeyActivityLimit=12;go('journeys',false,false,true);
}
function selectJourneyCategory(category){
 if(!Object.hasOwn(JOURNEY_CATEGORIES,category)||entryPending)return;
 journeyCategory=category;journeyLimit=8;journeyDetail=null;journeyActivityLimit=12;go('journeys',false,false,true);
}
function journeyMore(){if(current==='journeys'&&journeyDetail===null){journeyLimit+=8;go('journeys',false,false,false);}}
function journeyMoreActivities(){if(current==='journeys'&&journeyDetail!==null){journeyActivityLimit+=12;go('journeys',false,false,false);}}
function getJourney(index){if(index===-1)return tripHasContent(state.trip,state.activities)?{trip:state.trip,activities:state.activities,index,category:journeyStatus(state.trip)}:null;const a=state.tripArchive[index];return a?.trip?{trip:a.trip,activities:a.activities,index,category:journeyStatus(a.trip)}:null;}
function viewJourney(index){
 if(entryPending||!Number.isInteger(index)||!getJourney(index))return;
 journeyDetail=index;journeyActivityLimit=12;go('journeys',false,false,true);
}
function backJourneys(){const prev=navEntries.get(navPosition-1);if(navBrowser()&&navValid(prev)&&prev.page==='journeys'&&prev.journeyIndex===null){appBack();return;}journeyDetail=null;journeyActivityLimit=12;go('journeys',false,false,true);}
function canResumeJourney(entry){
 if(!entry||entry.index===-1)return !!entry;
 const id=entry.trip.id;if(!id||state.trip.id===id)return false;
 return state.tripArchive.filter(a=>a?.trip?.id===id).length===1;
}
function resumeJourney(index){
 if(!dnaCanLeave())return;
 if(entryPending||accountBusy()||!Number.isInteger(index))return;
 const entry=getJourney(index);if(!entry)return;
 if(index===-1){setTripView('day');return;}
 if(!canResumeJourney(entry)){alert('This older trip has a missing or duplicate ID. It remains available to view, but cannot safely be reopened.');return;}
 if(current==='trip'&&!tripCanLeave())return;
 if(activeRecordForm()&&!canDiscard(activeRecordForm()))return;
 if(!confirm(Object.hasOwn(JOURNEY_OUTCOMES,entry.trip.lifecycle)?'Reopen this '+entry.trip.lifecycle+' trip for planning? Its explicit status will be cleared, dates and actual activity outcomes retained. Your current trip will be archived.':'Open this archived trip as your current trip? The current trip and activities, if any, will be kept in your journeys.'))return;
 const previous=tripHasContent(state.trip,state.activities)?{trip:clone(state.trip),activities:clone(state.activities),archivedAt:new Date().toISOString()}:null;
 // One reversible commit. Keep IDs, activities, reviews, issues and memories; no copy/overwrite.
 if(!commitRecordChange(()=>{const selected=state.tripArchive.splice(index,1)[0];if(previous)state.tripArchive.push(previous);state.trip={...blankState().trip,...clone(selected.trip)};delete state.trip.lifecycle;state.onboardingComplete=true;state.activities=clone(selected.activities);}))return;
 resetJourneySession();tripView=Object.hasOwn(JOURNEY_OUTCOMES,entry.trip.lifecycle)?'settings':'day';go('trip',false,true,true);
}
function lifecycleControls(e){
 if(!e?.trip?.id)return '';
 const tripId=esc(e.trip.id),outcome=e.trip.lifecycle;
 return `<details class="card"><summary>Manage journey</summary><p class="muted">Completing, cancelling or postponing retains your plans and actual activity outcomes. Only Delete removes records.</p><div class="row">${Object.entries(JOURNEY_OUTCOMES).filter(([k])=>k!==outcome).map(([k,label])=>`<button class="btn" data-action="journeyLifecycle" data-arg="${tripId}" data-arg2="${k}">${k==='completed'?'Complete trip':k==='cancelled'?'Cancel trip':'Postpone trip'}</button>`).join('')}${e.index===-1?`<button class="btn" data-action="journeyLifecycle" data-arg="${tripId}" data-arg2="archive">Archive trip</button>`:''}<button class="btn danger" data-action="journeyLifecycle" data-arg="${tripId}" data-arg2="delete">Delete trip</button></div></details>`;
}
function journeyLifecycle(tripId,action){
 if(entryPending||accountBusy()||storageReadFailed||!['trip','journeys'].includes(current)||typeof tripId!=='string'||!tripId||tripId.length>240||(!Object.hasOwn(JOURNEY_OUTCOMES,action)&&!['archive','delete'].includes(action)))return false;
 const matches=journeyEntries().filter(e=>e.trip.id===tripId);
 if(matches.length!==1||[state.trip,...state.tripArchive.map(a=>a.trip)].filter(t=>t?.id===tripId).length!==1){alert('This journey cannot be changed safely because its ID is missing or duplicated.');return false;}
 const e=matches[0];
 if(current==='trip'&&(e.index!==-1||!tripCanLeave()))return false;
 if(current==='journeys'&&journeyDetail!==e.index)return false;
 if(action==='archive'&&e.index!==-1)return false;
 if(action===e.trip.lifecycle)return false;
 if(action==='delete'){
  const accountText=inAccountMode()?' This change is staged until you Save to account.':'';
  if(!confirm('Permanently delete this trip, activities, linked issues, reviews and memories linked by ID, including this-trip preferences, budget records and trip readiness? Global preferences, saved places and unrelated records stay. Legacy or ambiguous linked memories and exported copies are not deleted.'+accountText))return false;
  if(prompt('Type DELETE to permanently remove this journey.')!=='DELETE')return false;
 }else if(!confirm(action==='archive'?'Archive this trip and keep every activity? You can reopen it in My journeys.':`Mark this trip ${JOURNEY_OUTCOMES[action].toLowerCase()}? Plans and actual completed activities are retained. You can reopen the trip later.`))return false;
 if(!commitRecordChange(()=>{
  state.onboardingComplete=true;
  if(action==='delete'){
   const reviewIds=new Set(state.retrospectives.filter(r=>r.tripId===tripId&&r.id&&!state.retrospectives.some(other=>other.id===r.id&&other.tripId!==tripId)).map(r=>r.id));
   state.issues=state.issues.filter(r=>r.tripId!==tripId);
   state.retrospectives=state.retrospectives.filter(r=>r.tripId!==tripId);
   state.memories=state.memories.filter(m=>!reviewIds.has(m.retrospectiveId)&&!(m.learning?.scope==='trip'&&m.learning.tripId===tripId));
   if(e.index===-1){state.trip=blankState().trip;state.activities=[];}else state.tripArchive.splice(e.index,1);
  }else{
   if(action!=='archive')e.trip.lifecycle=action;
   if(e.index===-1){state.tripArchive.push({trip:clone(e.trip),activities:clone(e.activities),archivedAt:new Date().toISOString()});state.trip=blankState().trip;state.activities=[];}
  }
 }))return false;
 resetJourneySession();
 journeyCategory=action==='delete'||action==='archive'?journeyDefault():action;
 go('journeys',false,true,true);return true;
}
function reviewJourney(index){
 if(!dnaCanLeave())return;
 const entry=getJourney(index);if(!entry?.trip?.id||entryPending)return;
 if(!tripChoices().some(t=>t.id===entry.trip.id))return;
 if(!go('review',false,false,true))return;
 const selection=document.getElementById('retroTrip');if(selection){selection.value=entry.trip.id;reviewTripChanged();}const visit=document.getElementById('experienceTrip');if(visit){visit.value=entry.trip.id;experienceTripChanged(entry.trip.id);}
}
function pageJourneys(){
 const entries=journeyEntries(),counts=journeyCounts(entries);
 if(journeyDetail!==null){
  const e=getJourney(journeyDetail);if(!e){journeyDetail=null;return pageJourneys();}
  const done=e.activities.filter(a=>a.status==='Completed').length;
  const label=JOURNEY_CATEGORIES[e.category];
  const outcomeLabel=e.category==='past'?'Past':JOURNEY_OUTCOMES[e.category]||label;
  return `<section class="panel journey-library"><button class="btn" data-action="backJourneys">← Back to my journeys</button><div class="row"><div><h2>${esc(e.trip.name||'Untitled trip')}</h2><p class="muted">${esc(e.trip.destination||'Destination not set')} · ${esc(journeyDateText(e.trip))}</p></div><span class="tag">${label}</span></div><p>${journeyReadOnly(e.trip)?esc(outcomeLabel)+' journey · saved activity outcomes below.':done+' of '+e.activities.length+' activities marked completed.'}${e.index===-1?' This is your current trip.':' This is an archived trip; viewing it does not change your current plan.'}</p><div class="row">${canResumeJourney(e)?`<button class="btn primary" data-action="resumeJourney" data-arg="${e.index}">${e.index===-1?'Open current trip':Object.hasOwn(JOURNEY_OUTCOMES,e.trip.lifecycle)?'Reopen journey (confirm)':e.category==='past'?'Open saved trip':'Resume trip'}</button>`:''}${e.trip.id?`<button class="btn" data-action="reviewJourney" data-arg="${e.index}">Review this trip</button>`:''}</div>${lifecycleControls(e)}${priorityJourneyHistory(e.trip)}${journeyArchiveLocations(e.trip)}${budgetReview(e.trip,e.activities)}${readySummary(e.trip,false)}
  <section class="card"><h3>Activities</h3>${e.activities.length?e.activities.slice(0,journeyActivityLimit).map(a=>`<div class="journey-row"><div><b>${esc(a.title||'Untitled activity')}</b><small>${esc(a.dayDate||'No date')}${a.startTime?' · '+esc(a.startTime):''}</small>${experienceLabel(a,e.trip)}</div><span class="tag">${esc(a.status||'Not set')}</span></div>`).join(''):'<p class="muted">No activities saved.</p>'}
  ${e.activities.length>journeyActivityLimit?`<button class="btn" data-action="journeyMoreActivities">Show more activities (${Math.min(journeyActivityLimit,e.activities.length)} of ${e.activities.length})</button>`:''}</section><p class="muted">Past dates do not mean all activities were completed. The saved outcomes above are the record.</p></section>`;
 }
 const visible=sortJourneys(entries,journeyCategory);
 return `<section class="panel journey-library"><div class="row"><div><h2>My journeys</h2><p class="muted">One category at a time. Open any trip without losing your current plan.</p></div><button class="btn primary" data-action="homeNewTrip">+ Create a new trip</button></div>
 <div class="journey-filter" aria-label="Journey categories">${Object.entries(JOURNEY_CATEGORIES).map(([key,title])=>`<button class="btn ${journeyCategory===key?'primary':''}" aria-pressed="${journeyCategory===key}" data-action="selectJourneyCategory" data-arg="${key}">${title} · ${counts[key]}</button>`).join('')}</div>
 <h3>${JOURNEY_CATEGORIES[journeyCategory]}</h3>
 ${visible.length?visible.slice(0,journeyLimit).map(e=>`<article class="journey-card"><div class="row"><div><h3>${esc(e.trip.name||'Untitled trip')}</h3><p class="muted">${esc(e.trip.destination||'Destination not set')} · ${esc(journeyDateText(e.trip))}</p></div>${e.index===-1?'<span class="tag">Current trip</span>':''}</div><small>${journeyReadOnly(e.trip)?esc(e.category==='past'?'Past':JOURNEY_OUTCOMES[e.category]||JOURNEY_CATEGORIES[e.category])+' journey':e.activities.filter(a=>a.status==='Completed').length+' of '+e.activities.length+' activities completed'}</small><div class="row"><button class="btn" data-action="viewJourney" data-arg="${e.index}">View trip</button>${canResumeJourney(e)?`<button class="btn primary" data-action="resumeJourney" data-arg="${e.index}">${e.index===-1?'Open current':e.category==='past'?'Reopen':'Resume'} trip</button>`:''}</div></article>`).join(''):'<div class="card empty-state"><h3>No trips in this category</h3><p class="muted">Create a new trip or choose another category.</p><button class="btn" data-action="homeNewTrip">Create a new trip</button></div>'}
 ${visible.length>journeyLimit?`<button class="btn" data-action="journeyMore">Show more (${Math.min(journeyLimit,visible.length)} of ${visible.length})</button>`:''}
 <p class="muted">Active and upcoming are based on saved dates. Past journeys without an explicit outcome are not assumed completed.</p></section>`;
}

function sampleOptions(allowDismiss=false){
 return `<details class="card"><summary>More sample journeys</summary><div class="row"><button class="btn" data-action="chooseSample" data-arg="jaipur">Jaipur</button><button class="btn" data-action="chooseSample" data-arg="lonavala">Lonavala</button></div><p class="muted">Practice changes are never saved to your personal journeys.</p></details>${allowDismiss?'<button class="text-control" data-action="dismissSamples">Hide sample journeys</button>':''}`;
}
/* PR-022B.3: Home has three task groups. Only the current journey's
   essential action and optional recent review stay visible outside disclosure.
   Rendering and expanding are read-only; original action guards remain. */
function homeGroupSummary(title,icon,description){
 return `<summary class="home-group-summary"><span class="home-group-icon" aria-hidden="true">${icon}</span><span class="home-group-name"><span>${esc(title)}</span><small>${esc(description)}</small></span><span class="home-group-chevron" aria-hidden="true"></span></summary>`;
}
function homePlanPanel(){
 const sample=showSampleChoices(),first=!establishedUser()&&!demoMode;
 const choices=[['plan','▣','Create a new trip','Plan a new trip or import a PDF itinerary'],['travel','⌖','I’m already travelling','Set your current journey'],['explore','✦','Explore destinations','Get ideas for your next trip'],...(sample?[['sample','▷','Try a sample trip','North Goa · practise without touching your own data']]:[['help','?','Ask Companion','Get practical help with travel plans']])];
 return `<section class="card home-plan"><details>${homeGroupSummary('Plan your next journey','✦','New trips, PDF import and inspiration')}<div class="home-group-content">${first?'<p class="muted">No trips planned yet. Start planning a new trip.</p>':''}<div class="intent-grid">${choices.map(([key,icon,name,description])=>`<button class="intent-card" data-action="chooseIntent" data-arg="${key}"><span class="quick-icon" aria-hidden="true">${icon}</span><span><b>${name}</b><small>${description}</small></span><span aria-hidden="true">›</span></button>`).join('')}</div>${sample?sampleOptions(true):''}${homeRecommendations()}</div></details></section>`;
}
function homePriorityPanel(){
 const card=priorityHomeCard(),m=priorityTodayAvailable()?priorityTodayModel():null;
 return `<section class="card home-priorities"><details>${homeGroupSummary('My Priorities'+(m?' · '+m.visible.length+' visible today':''),'✓','Reminders and personal commitments')}<div class="home-group-content">${card||'<p class="muted">My Priorities stays in the device-local guest workspace. Open My Priorities for access information.</p><button class="btn" data-action="go" data-arg="priorities">My Priorities →</button>'}</div></details></section>`;
}
/* PR-022B.4: prioritize an actionable journey without switching the selected
   workspace. Preview archived plans read-only; only the existing explicit
   resume flow may change selection. All labels derive from saved data. */
function homeJourneyChoice(now=new Date()){
 const entries=journeyEntries(),currentEntry=entries.find(e=>e.index===-1),day=dateKey(now);
 const eligible=(demoMode||temporaryMode?entries.filter(e=>e.index===-1):entries).filter(e=>['active','upcoming'].includes(journeyStatus(e.trip,day))&&journeyDestination(e.trip));
 const running=eligible.filter(e=>journeyStatus(e.trip,day)==='active');
 if(running.length)return running.find(e=>e.index===-1)||running.slice().sort((a,b)=>a.trip.startDate.localeCompare(b.trip.startDate)||b.index-a.index)[0];
 const future=eligible.filter(e=>journeyStatus(e.trip,day)==='upcoming').sort((a,b)=>a.trip.startDate.localeCompare(b.trip.startDate)||(a.index===-1?-1:b.index===-1?1:b.index-a.index));
 return future[0]||(currentEntry&&!journeyReadOnly(currentEntry.trip,day)?currentEntry:null);
}
function homeNextPlanned(entry,now=new Date()){
 const t=entry.trip,day=dateKey(now),minute=now.getHours()*60+now.getMinutes();
 if(!journeyDestination(t)||!priorityDate(t.startDate)||!priorityDate(t.endDate)||t.endDate<t.startDate||Object.hasOwn(JOURNEY_OUTCOMES,t.lifecycle))return null;
 return entry.activities.filter(a=>a.status==='Planned'&&priorityDate(a.dayDate)&&a.dayDate>=t.startDate&&a.dayDate<=t.endDate&&a.dayDate>=day&&(a.dayDate>day||planMins(a.startTime)===null||planMins(a.startTime)>=minute)).slice().sort((a,b)=>a.dayDate.localeCompare(b.dayDate)||(planMins(a.startTime)??1440)-(planMins(b.startTime)??1440))[0]||null;
}
function homeDeparture(t,now=new Date()){
 if(journeyStatus(t,dateKey(now))!=='upcoming')return '';
 const days=priorityDayNumber(t.startDate)-priorityDayNumber(dateKey(now));
 return Number.isInteger(days)&&days>0?days+' day'+(days===1?'':'s')+' until departure':'';
}
function homeJourneyHero(entry,today){
 if(!entry)return '';
 const t=entry.trip,selected=entry.index===-1,category=journeyStatus(t),stage=selected?tripStage():category==='active'?'during':'before',active=category==='active'&&stage==='during',archived=!selected;
 const context=selected?companionContext():null,explicit=Object.hasOwn(JOURNEY_OUTCOMES,t.lifecycle);
 const suggestion=archived?{title:'Saved itinerary',action:'viewJourney',arg:entry.index,label:'View saved itinerary'}:explicit?{title:context.label||'View saved trip',action:context.action||'openJourneys',arg:context.arg||'',label:context.label||'My journeys'}:nextAction();
 const action=selected&&stage==='before'&&suggestion.label==='Review itinerary'?{...suggestion,arg:'overview'}:suggestion;
 const next=!explicit?(selected&&active?today.next?.a||(!today.pending.length?homeNextPlanned(entry):null):homeNextPlanned(entry)):null,departure=homeDeparture(t);
 const nextLabel=active&&selected?'What’s happening today?':active?'Next planned activity':'First planned activity';
 const preview=next?`<div class="home-next-preview ${active&&selected?'today-home-next':''}"><small>${nextLabel}</small><b class="home-activity-title">${esc(next.title||'Untitled activity')}</b><span>${esc(displayDate(next.dayDate))} · ${esc(planMins(next.startTime)===null?'Time not set':next.startTime)}</span></div>`:selected&&active?'<div class="home-next-preview today-home-next"><small>What’s happening today?</small><b>'+esc(today.pending.length?'Review unfinished activities':'No pending activity today')+'</b></div>':'';
 return `<section class="panel trip-hero guided-hero journey-hero home-current-journey" aria-label="Priority journey"><div><div class="home-hero-status"><span class="tag">${explicit?esc(JOURNEY_OUTCOMES[t.lifecycle]):stage==='setup'?'Getting started':stage==='before'?'Before your trip':'Travelling now'}</span>${departure?`<small>${esc(departure)}</small>`:''}</div><h3>${esc(t.name||'Your next trip')}</h3><p class="muted">${esc(t.destination||'No destination yet')} · ${esc(tripDisplayDates(t))}</p>${archived?'<p class="home-selected-note">Saved journey · your selected trip is unchanged.</p>':''}${preview}${!active||archived?`<p class="home-hero-action-text">${esc(action.title)}</p>`:''}<div class="row ux-wrap home-hero-actions"><button class="btn primary" data-action="${action.action}" data-arg="${esc(action.arg??'')}">${esc(active&&selected?'Today’s plan':action.label)} →</button>${selected?'<button class="btn" data-action="viewJourney" data-arg="-1">Manage journey</button>':''}</div></div></section>`;
}
function pageHome(){
 const has=tripHasContent(state.trip,state.activities),historical=has&&journeyReadOnly(),active=has&&!historical&&journeyStatus(state.trip)==='active',today=todayModel();
 const focus=homeJourneyChoice(),hero=homeJourneyHero(focus,today),recent=!focus&&!demoMode&&!temporaryMode?recentJourneyCue():'';
 const selectedOther=focus&&focus.index!==-1&&has?`<div class="card"><b>Selected trip · ${esc(state.trip.name||'Your trip')}</b><button class="btn" data-action="setTripView" data-arg="day">Open selected trip</button><button class="btn" data-action="viewJourney" data-arg="-1">Manage selected journey</button></div>`:'';
 const expanded=selectedOther+(has&&!historical?`${companionHomeHint(today)}<div class="hero-progress"><b>Trip progress</b><span id="progressLabel"> ${completedCount()} of ${state.activities.length} activities</span><div class="progress"><span id="progressBar" style="width:${state.activities.length?Math.round(completedCount()/state.activities.length*100):0}%"></span></div></div>${budgetSummary(state.trip,state.activities)}${readySummary(state.trip,true,true)}`:'');
 const journeys=journeyPanel('',expanded,!recent);
 const plan=homePlanPanel(),priority=homePriorityPanel();
 const cue=!historical?proactiveRegion('home'):'';
 const top=focus&&focus.index===-1?cue+hero:hero+recent+cue;
 const copy=inAccountMode()&&!temporaryMode&&tcAccount.canCopyLocal()?'<section class="card"><h3>Already planned a trip on this device?</h3><p>Optionally copy your guest travel records into this empty account. My Priorities stays on this device. Nothing is uploaded automatically.</p><button class="btn" data-action="go" data-arg="account">Manage guest record copy</button></section>':'';
 return `<div class="home-heading row" data-tour="home-start"><div><h2>${establishedUser()&&!demoMode&&!temporaryMode?'Welcome back, traveller!':active?'Enjoy your journey':'Welcome, traveller!'}</h2><p class="muted">${demoMode?'You are exploring a practice trip.':temporaryMode?'Temporary session · changes are not saved.':!establishedUser()?'Your journey, made easier.':'Choose what you need for your journey.'}</p></div><button class="btn" data-action="openUiSettings">⚙ Appearance</button></div>${copy}
 <div class="home-task-groups">${top}${plan}${priority}${journeys}</div>
 <div class="row welcome-actions">${tourButton()}<button class="text-control" data-action="openHelpCenter">How to use the app</button><button class="text-control" data-action="go" data-arg="privacy">Privacy &amp; Security</button>${!inAccountMode()&&!demoMode&&!temporaryMode?'<button class="text-control" data-action="entryWelcome">Return to welcome</button>':''}</div><p class="footer">${inAccountMode()?'Account records stay in this session until you choose Save to account.':temporaryMode?'Temporary changes are discarded on exit or reload.':'Your data stays in this browser.'} No live travel information is fetched.</p>`;
}
/* PR-014C: user-entered location context and route-readiness, independent of any
   discovery provider. No lookup, geocoding, traffic, coordinate or API calls. */
const JOURNEY_ARRIVAL_TYPES=Object.freeze({airport:'Airport',station:'Railway station',bus:'Bus terminal',road:'Road arrival',other:'Other'});
const JOURNEY_MODES=Object.freeze({car:'Car / self-drive',taxi:'Taxi / ride',public:'Public transport',walk:'Walking',other:'Other / undecided'});
function journeyText(v,max=120){return typeof v==='string'&&v.length<=max&&v===v.trim()&&!/[\x00-\x1f\x7f]/.test(v);}
function journeyDestination(t=state.trip){
 const v=String(t.destination||'').trim();
 return journeyText(v)&&v&&v.toLowerCase()!=='destination to be confirmed'?v:'';
}
function journeyNorm(v){return String(v||'').trim().toLowerCase().replace(/\s+/g,' ');}
function validJourneyContext(v){
 if(!plainRecord(v)||!Object.keys(v).every(k=>['destination','stayName','stayArea','arrivalName','arrivalArea','arrivalType','mode','transfer'].includes(k)))return false;
 if(!journeyText(v.destination)||!v.destination||!['stayName','stayArea','arrivalName','arrivalArea'].every(k=>journeyText(v[k]))||
 ![v.stayName,v.stayArea,v.arrivalName,v.arrivalArea].some(Boolean)||typeof v.mode!=='string'||!Object.hasOwn(JOURNEY_MODES,v.mode)||
 !(typeof v.arrivalType==='string'&&(v.arrivalType===''||Object.hasOwn(JOURNEY_ARRIVAL_TYPES,v.arrivalType)))||(!v.arrivalName&&(v.arrivalArea||v.arrivalType))||(v.arrivalName&&!v.arrivalType))return false;
 if(!Object.hasOwn(v,'transfer'))return true;
 const a=v.transfer;
 return !!v.stayName&&!!v.arrivalName&&v.mode!=='other'&&plainRecord(a)&&Object.keys(a).every(k=>['distanceKm','minutes'].includes(k))&&Object.keys(a).length>0&&
 (!Object.hasOwn(a,'distanceKm')||(typeof a.distanceKm==='number'&&Number.isFinite(a.distanceKm)&&a.distanceKm>=0&&a.distanceKm<=5000))&&
 (!Object.hasOwn(a,'minutes')||(Number.isInteger(a.minutes)&&a.minutes>=1&&a.minutes<=4320));
}
function journeyCurrent(t=state.trip){
 const v=t.journeyContext,d=journeyDestination(t);
 return d&&validJourneyContext(v)&&journeyNorm(v.destination)===journeyNorm(d)?v:null;
}
function journeyAnchorFields(v){return ['stayName','stayArea','arrivalName','arrivalArea','arrivalType','mode'].map(k=>v[k]);}
function journeyLocationForm(){
 const d=journeyDestination(),old=state.trip.journeyContext,v=journeyCurrent()||{},t=v.transfer||{};
 if(!d)return '<section class="card"><h3>Journey locations</h3><p>Save your trip destination first, then add your accommodation and arrival hub.</p><button class="btn primary" data-action="setSettingsTab" data-arg="details">Edit trip details</button></section>';
 const field=(id,label,value,placeholder='')=>'<label for="'+id+'"><b>'+label+'</b><input class="field" id="'+id+'" maxlength="120" autocomplete="off" value="'+esc(value||'')+'" placeholder="'+placeholder+'"></label>';
 const modes=Object.entries(JOURNEY_MODES).map(([k,l])=>'<option value="'+k+'" '+(k===(v.mode||effectiveDna().transport||'other')?'selected':'')+'>'+l+'</option>').join('');
 const types='<option value="">Choose when arrival is entered</option>'+Object.entries(JOURNEY_ARRIVAL_TYPES).map(([k,l])=>'<option value="'+k+'" '+(v.arrivalType===k?'selected':'')+'>'+l+'</option>').join('');
 return '<section class="card journey-location-card"><h3>Journey locations · '+esc(d)+'</h3>'+
 (old&&!journeyCurrent()?'<p class="callout">Saved locations belong to '+esc(old.destination)+'. They are inactive for this destination. Saving here replaces those details only.</p>':'')+
 '<p class="muted">Enter the names and localities you know. They are your trip notes, not verified addresses. Do not enter booking references, room numbers or personal contact details.</p>'+
 '<form data-submit="saveJourneyContext" id="journeyLocationForm"><h4>Accommodation</h4>'+field('journeyStayName','Hotel / accommodation name',v.stayName,'e.g. your hotel name')+field('journeyStayArea','Locality or neighbourhood',v.stayArea,'e.g. Viman Nagar')+
 '<h4>Arrival</h4><label for="journeyArrivalType"><b>Arrival type</b><select class="field" id="journeyArrivalType">'+types+'</select></label>'+field('journeyArrivalName','Airport, station or other arrival point',v.arrivalName,'e.g. your arrival airport')+field('journeyArrivalArea','Arrival locality (optional)',v.arrivalArea)+
 '<label for="journeyMode"><b>Transfer mode</b><select class="field" id="journeyMode">'+modes+'</select></label>'+
 '<details class="card" '+(t.distanceKm!==undefined||t.minutes!==undefined?'open':'')+'><summary>Arrival to accommodation estimate (optional)</summary><p class="muted">Enter an estimate you already know. The app does not calculate road distance, traffic or journey time yet. Estimates are cleared if saved locations or mode change.</p><div class="grid"><label for="journeyKm"><b>Distance (km)</b><input class="field" id="journeyKm" inputmode="decimal" maxlength="10" value="'+esc(t.distanceKm??'')+'" placeholder="Unknown"></label><label for="journeyMinutes"><b>Time (minutes)</b><input class="field" id="journeyMinutes" inputmode="numeric" maxlength="4" value="'+esc(t.minutes??'')+'" placeholder="Unknown"></label></div></details>'+
 '<div class="row"><button class="btn primary" type="submit">Save journey locations</button>'+(old?'<button class="btn" type="button" data-action="clearJourneyContext">Remove manual locations</button>':'')+'</div></form>'+
 '<p class="muted">'+(demoMode||temporaryMode?'Practice or temporary session only; changes are not saved to personal trips.':inAccountMode()?'Changes are staged in your account workspace. Use Save to account to sync.':'Saved as part of this trip on this device.')+'</p></section>';
}
function journeyCanEdit(){return !entryPending&&!accountBusy()&&!storageReadFailed&&current==='trip'&&tripView==='settings'&&tripSettingsTab==='locations';}
function saveJourneyContext(){if(journeyReadOnly())return false;
 if(!journeyCanEdit())return false;
 const destination=journeyDestination();if(!destination)return false;
 const read=k=>String(document.getElementById(k)?.value||'').trim();
 const v={destination,stayName:read('journeyStayName'),stayArea:read('journeyStayArea'),arrivalName:read('journeyArrivalName'),arrivalArea:read('journeyArrivalArea'),arrivalType:read('journeyArrivalType'),mode:read('journeyMode')};
 if(!validJourneyContext(v)){alert('Enter a hotel, locality or arrival point. Choose an arrival type when entering an arrival point. Use at most 120 characters per field.');return false;}
 const km=read('journeyKm'),mins=read('journeyMinutes'),old=state.trip.journeyContext,prior=journeyCurrent();
 const changed=!!old&&(!prior||JSON.stringify(journeyAnchorFields(prior))!==JSON.stringify(journeyAnchorFields(v)));
 if(changed&&(km||mins)){
  if(!confirm('The transfer endpoints or mode changed. Save the new locations and clear the previous transfer estimate? You can enter a new estimate after saving.'))return false;
 }else if(km||mins){
  if((km&&!/^\d{1,4}(?:\.\d{1,3})?$/.test(km))||(mins&&!/^\d{1,4}$/.test(mins))){alert('Enter a non-negative distance in kilometres (up to 3 decimals) and a whole number of minutes.');return false;}
  v.transfer={...(km?{distanceKm:Number(km)}:{}),...(mins?{minutes:Number(mins)}:{})};
  if(!validJourneyContext(v)){alert('Estimates need both named locations, a specific mode, distance 0–5,000 km and time 1–4,320 minutes (if entered).');return false;}
 }
 if(old&&!prior&&!confirm('Replace the inactive manual locations saved for '+old.destination+' with locations for '+destination+'? Existing trip activities and live references are retained.'))return false;
 if(!commitRecordChange(()=>{state.trip.journeyContext=v;state.onboardingComplete=true;}))return false;
 tripDirty=false;tripNotice='Journey locations saved. '+(changed?'Previous transfer estimate cleared. ':'')+'No itinerary activities were changed.';
 go('trip',false,false,false);return true;
}
function clearJourneyContext(){if(journeyReadOnly())return false;
 if(!journeyCanEdit()||!Object.hasOwn(state.trip,'journeyContext')||!confirm('Remove manual journey locations and the transfer estimate for this trip? Other trip records and live location references stay unchanged.'))return false;
 if(!commitRecordChange(()=>{delete state.trip.journeyContext;}))return false;
 tripDirty=false;tripNotice='Manual journey locations removed.';go('trip',false,false,false);return true;
}
function journeyTransferText(v){
 if(!v||!v.arrivalName||!v.stayName)return 'Add both arrival and accommodation names to prepare a transfer.';
 if(!v.transfer)return 'Distance and travel time unknown. No route provider is connected.';
 const a=v.transfer;
 return 'Your estimate · '+(a.distanceKm!==undefined?a.distanceKm+' km':'distance unknown')+' · '+(a.minutes!==undefined?a.minutes+' min':'time unknown')+' · '+JOURNEY_MODES[v.mode]+'. Not a live route.';
}
function journeyArchiveLocations(t){
 const v=journeyCurrent(t);
 if(!t.journeyContext)return '';
 return '<details class="card journey-location-card"><summary>Saved journey locations</summary>'+(v?'<p><b>Accommodation:</b> '+esc(v.stayName||'Not entered')+(v.stayArea?' · '+esc(v.stayArea):'')+'</p><p><b>Arrival:</b> '+esc(v.arrivalName||'Not entered')+(v.arrivalName?' · '+esc(JOURNEY_ARRIVAL_TYPES[v.arrivalType]):'')+(v.arrivalArea?' · '+esc(v.arrivalArea):'')+'</p><p>'+esc(journeyTransferText(v))+'</p>':'<p class="muted">These manual locations belong to a previous destination ('+esc(t.journeyContext.destination)+') and are inactive.</p>')+'</details>';
}
function journeyLocationSummary(items){
 const d=journeyDestination(),v=journeyCurrent(),old=state.trip.journeyContext;
 if(!d&&!old)return '';
 const arrival=v?.arrivalName||'';
 const planned=items.filter(a=>a.status==='Planned').slice().sort((a,b)=>(a.startTime||'99:99').localeCompare(b.startTime||'99:99'));
 const route=v?.stayName&&planned.length?'<h4>Accommodation to planned visits</h4>'+(planned.length>4?'<p class="muted">First four planned visits shown.</p>':'')+'<ul>'+planned.slice(0,4).map(a=>{const g=guideByKey(a.guideKey);return '<li>'+esc(a.title||'Untitled activity')+(g&&guideInTrip(g)?' · '+esc(g.area):' · exact venue/location not verified')+' · distance and time unknown</li>';}).join('')+'</ul>':'';
 return '<details class="card journey-location-card"><summary>Journey locations'+(v?' · '+esc(v.stayArea||v.stayName||v.arrivalName):'')+'</summary>'+
 (old&&!v?'<p class="callout">Manual locations saved for '+esc(old.destination)+' are inactive here.</p>':'')+
 (v?'<dl><dt>Accommodation</dt><dd>'+esc(v.stayName||'Not entered')+(v.stayArea?' · '+esc(v.stayArea):'')+'</dd><dt>Arrival</dt><dd>'+esc(arrival||'Not entered')+(arrival?' · '+esc(JOURNEY_ARRIVAL_TYPES[v.arrivalType]):'')+(v.arrivalArea?' · '+esc(v.arrivalArea):'')+'</dd><dt>Arrival transfer</dt><dd>'+esc(journeyTransferText(v))+'</dd></dl>'+route:'<p class="muted">Add a hotel, neighbourhood or arrival point to plan your journey.</p>')+
 '<div class="row"><button class="btn" data-action="setSettingsTab" data-arg="locations">'+(v||old?'Edit journey locations':'Add journey locations')+'</button>'+(v?.stayArea?'<button class="btn primary" data-action="journeyExplore">Explore your area</button>':'')+'</div></details>';
}
function journeyExplore(){
 if(current!=='trip'||!journeyCurrent()?.stayArea||!tripCanLeave())return false;
 tripDirty=false;resetDiscovery();exploreRegion='auto';exploreDestination='';exploreFilter='all';exploreLimit=6;exploreList='ideas';selectedGuideKey='';guideBackStack=[];go('explore',false,false,true);return true;
}
function journeyExploreArea(){
 const v=journeyCurrent();if(!v?.stayArea)return '';
 // No cross-city leakage or locality inference for different browsed destinations.
 return exploreRegion==='auto'||(exploreRegion==='custom'&&journeyNorm(exploreDestination)===journeyNorm(v.destination))?v.stayArea:'';
}
function journeyGuideMatch(g,area,region){return !!g&&!!area&&guideRegion(g)===region&&journeyNorm(g.area.split(',')[0])===journeyNorm(area);}
function journeyExploreHint(area,region){
 if(!area)return '';
 const matches=guideCatalog.filter(g=>journeyGuideMatch(g,area,region)).length;
 return '<div class="card journey-location-card"><h3>Explore around '+esc(area)+'</h3><p class="muted">'+(matches?'Catalogue locality matches are highlighted below. A matching locality is not a distance or walking-time check.':'No matching curated guide in this locality yet. Activity ideas below can help you decide what to look for locally; specific venues, proximity and opening hours are not verified.')+'</p></div>';
}

function pageTrip(){
 resetItineraryEditor();
 const historical=journeyReadOnly(),correcting=historical&&historicalDetailsAllowed();
 const dates=dateRange(),validDayKeys=dates.map(dateKey),grouped=dayGroups(),key=focusedDay(grouped),selected=grouped.findIndex(d=>d.key===key);
 const summaries=grouped.map((day,idx)=>{
  const items=day.key==='__unassigned__'?state.activities.filter(a=>!validDayKeys.includes(a.dayDate||'')):day.key?state.activities.filter(a=>a.dayDate===day.key):state.activities;
  const check=day.key&&day.key!=='__unassigned__'?feasibilityForDay(day.key):{warnings:[]};
  const complete=items.filter(a=>a.status==='Completed').length,skip=items.filter(a=>a.status==='Skipped').length,postpone=items.filter(a=>a.status==='Postponed').length;
  const name=day.key==='__unassigned__'?day.label:day.key?'Day '+(idx+1)+' · '+day.label:day.label;
  const today=day.key===dateKey(new Date())?' · Today':'';
  const summary=historical?`${items.length} saved ${items.length===1?'activity':'activities'}`:`${items.length} ${items.length===1?'activity':'activities'} · ${complete} done${skip?' · '+skip+' skipped':''}${postpone?' · '+postpone+' postponed':''}${!historical&&check.warnings.length?' · ⚠ '+check.warnings.length+' planning warning(s)':''}`;
  return {day,items,check,name:name+today,summary};
 });
 const active=summaries[selected],totalWarnings=summaries.reduce((n,x)=>n+x.check.warnings.length,0);
 const overview=summaries.map((d,i)=>`<button class="day-summary" data-action="jumpToDay" data-arg="${i}"><span><b>${esc(d.name)}</b><small>${esc(d.summary)}</small></span><span aria-hidden="true">›</span></button>`).join('');
 const dayNav=`<div class="focused-day-nav"><button class="btn" aria-label="Previous day" data-action="jumpToDay" data-arg="${selected-1}" ${selected<=0?'disabled':''}>‹</button><label class="day-selector" for="daySelect"><span class="sr-only">Select itinerary day</span><select class="field" id="daySelect" data-change="jumpToDay">${summaries.map((d,i)=>`<option value="${i}" ${i===selected?'selected':''}>${esc(d.name)}</option>`).join('')}</select></label><button class="btn" aria-label="Next day" data-action="jumpToDay" data-arg="${selected+1}" ${selected>=grouped.length-1?'disabled':''}>›</button></div>`;
 const activeBody=`<div class="focused-day" id="focusedDay"><div class="row"><div><h3>${esc(active.name)}</h3><p class="muted">${esc(active.summary)}</p></div>${historical?'':'<button class="btn" data-action="openManualForDay">+ Add activity</button>'}</div>${historical?'':'<div class="planb-entry"><div><b>Plans changed?</b><small>Compare alternatives or fill an open slot.</small></div><button class="btn" data-action="openPlanBSlot">Plan B</button></div>'}${hasDna()?dnaDaySummary(active.check):''} ${(historical?[]:active.check.warnings).map(w=>`<div class="callout">⚠ ${esc(w)}</div>`).join('')}${active.items.length?active.items.slice().sort((a,b)=>(a.startTime||'').localeCompare(b.startTime||'')).map(activityMarkup).join(''):historical?'<div class="empty-state"><h3>No saved activities for this day</h3></div>':'<div class="empty-state"><h3>Nothing planned yet</h3><p>Discover ideas or add an activity for this day.</p><button class="btn primary" data-action="go" data-arg="explore">Explore activities</button></div>'}</div>`;
  const interestChecks=interestOptions.map(([value,label])=>`<label style="display:inline-flex;align-items:center;gap:5px;margin:4px 10px 4px 0;font-size:13px"><input type="checkbox" name="tripInterest" value="${value}" ${chosenInterests().includes(value)?'checked':''}> ${label}</label>`).join('');

 const profile=`<div id="pdfManualTripFields"><div class="row ux-wrap"><button class="btn" type="button" data-action="pdfImportOpen" ${storageReadFailed?'disabled':''}>Import itinerary (PDF)</button><button class="btn" type="button" data-action="startNewTrip">+ New trip</button></div><label><b>Trip name</b><input class="field" id="tripName" maxlength="120" value="${esc(state.trip.name)}"></label><label><b>Destination</b><input class="field" id="tripDestination" maxlength="120" value="${esc(state.trip.destination||'')}" placeholder="e.g. Goa"></label><div class="grid"><label><b>Start date</b><input class="field" id="tripStartDate" type="date" value="${esc(state.trip.startDate||'')}"></label><label><b>End date</b><input class="field" id="tripEndDate" type="date" value="${esc(state.trip.endDate||'')}"></label></div><div class="grid"><label><b>Traveller type</b><select class="field" id="tripType"><option value="family" ${(state.trip.travellerType||'family')==='family'?'selected':''}>Family</option><option value="solo" ${state.trip.travellerType==='solo'?'selected':''}>Solo</option></select></label><label><b>Number of travellers</b><input class="field" id="travellerCount" type="number" min="1" max="20" value="${Number(state.trip.travellerCount)||1}"></label></div><div class="grid"><label><b>Travel pace</b><select class="field" id="tripPace"><option value="relaxed" ${state.trip.pace==='relaxed'?'selected':''}>Relaxed</option><option value="balanced" ${(state.trip.pace||'balanced')==='balanced'?'selected':''}>Balanced</option><option value="packed" ${state.trip.pace==='packed'?'selected':''}>Packed</option></select></label><label><b>Budget preference</b><select class="field" id="tripBudget"><option value="budget" ${state.trip.budgetRange==='budget'?'selected':''}>Budget-conscious</option><option value="moderate" ${(state.trip.budgetRange||'moderate')==='moderate'?'selected':''}>Moderate</option><option value="premium" ${state.trip.budgetRange==='premium'?'selected':''}>Premium</option></select></label></div><label><b>What do you enjoy?</b><div style="margin:5px 0 12px">${interestChecks}</div></label><div class="row"><button class="btn primary" data-action="savePlannerProfile">Save trip preferences →</button><button class="btn" data-action="go" data-arg="help">Ask Companion</button></div></div><div id="pdfImportRegion" hidden></div>`;
 const builder=`${dnaEntryCard()}<p class="muted">Generate varied ideas from your saved dates and interests (up to 14 days). The planner avoids repeated suggestions, can include flexible short generic ideas for tight time limits, and leaves gaps when nothing distinct fits. You can change every activity before travelling.</p><button class="btn primary" data-action="generateItinerary">Generate day-wise itinerary</button> <button class="btn" data-action="go" data-arg="explore">Browse recommendations</button>`;
 const manual=`<label><span class="muted" style="font-size:12px">Activity name</span><input class="field" id="newActivity" maxlength="200" placeholder="e.g. Visit a local market"></label><div class="grid"><label><span class="muted" style="font-size:12px">Start time</span><input class="field" id="newStartTime" type="time" value="10:00"></label><label><span class="muted" style="font-size:12px">Duration (minutes)</span><input class="field" id="newDuration" type="number" min="15" max="600" value="90"></label></div><label><span class="muted" style="font-size:12px">Day</span><select class="field" id="newDayDate">${dates.map((d,i)=>`<option value="${dateKey(d)}" ${key===dateKey(d)?'selected':''}>Day ${i+1} · ${displayDate(dateKey(d))}</option>`).join('')+(key==='__unassigned__'||!dates.length?'<option value="" selected>Unscheduled</option>':'')}</select></label><label><span class="muted" style="font-size:12px">Category</span><select class="field" id="newCategory">${interestOptions.map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select></label><details class="card"><summary>Place details (optional)</summary><label for="newPlaceName">Place / venue name</label><input class="field" id="newPlaceName" maxlength="120" placeholder="e.g. Restaurant or museum"><label for="newPlaceArea">Locality / neighbourhood</label><input class="field" id="newPlaceArea" maxlength="120" placeholder="e.g. Viman Nagar"><p class="muted">Enter your own place details; live lookup is not connected. Do not enter booking or contact information.</p></details><button class="btn primary" data-action="addPlannedActivity">Add activity</button>`;
 const nav=`<div class="view-tabs" data-tour="trip-nav" aria-label="Trip views">${[['day','Day view'],['overview','All days'],['settings','Trip settings']].map(([v,l])=>`<button class="filter-btn ${tripView===v?'active':''}" aria-pressed="${tripView===v}" data-action="setTripView" data-arg="${v}">${l}</button>`).join('')}</div>`;
 return `<section class="panel trip-panel journey-trip-panel"><div class="row"><div><h2>${esc(state.trip.name||'My Trip')}</h2><p class="muted">${esc(state.trip.destination||'Destination not set')} · ${esc(tripDisplayDates(state.trip))}</p></div><button class="btn" data-action="openHelpCenter">?</button></div>${!historical&&tripStage()==='before'?`<p class="trip-stage-note"><b>${esc(homeDeparture(state.trip))}</b> · ${esc(nextAction().title)}</p>`:!historical&&tripStage()==='during'?'<p class="trip-stage-note">Travelling now · use Day view for activities and All days for the full plan.</p>':''}${tripHasContent(state.trip,state.activities)?lifecycleControls(getJourney(-1)):''}  ${nav}
 ${historical?'<p class="muted">Past journey · view saved plans and actual outcomes. Planning changes are restricted.</p>':''}
 ${tripNotice?`<div class="record-message" role="status">${esc(tripNotice)}</div>`:''}
 ${tripView==='day'?`<div class="day-nav">${dayNav}${!historical&&grouped.some(d=>d.key===dateKey(new Date()))?'<button class="text-control" data-action="goToday">Today</button><button class="text-control" data-action="openToday">Today dashboard</button>':''}</div>${!dates.length?'<div class="callout">Set travel dates in Trip settings to organise your plan by day. Your activities are preserved. <button class="btn" data-action="setupTrip">Set dates</button></div>':''}${activeBody}`:tripView==='overview'?(historical?'<p class="muted">Choose any day to view saved activities.</p>':'<p class="muted">Choose any day to view its activities and warnings.</p>')+'<div class="day-overview">'+overview+'</div>'+(historical?'':itineraryEntry()):''}
 ${historical?`<div id="tripSettingsView" ${tripView==='settings'?'':'hidden'}><div class="card"><h3>Manage past journey</h3>${correcting?profile:`<div id="pdfManualTripFields"><p class="muted">Your saved itinerary is retained. Create a different trip or explicitly correct trip details.</p><div class="row ux-wrap"><button class="btn" data-action="startNewTrip">+ New trip</button><button class="btn" data-action="pdfImportOpen" ${storageReadFailed?'disabled':''}>Import itinerary (PDF)</button><button class="btn" data-action="historicalCorrectDetails">Correct trip details</button></div></div><div id="pdfImportRegion" hidden></div>`}</div></div>`:`<div id="tripSettingsView" ${tripView==='settings'?'':'hidden'}><div class="view-tabs" aria-label="Trip settings">${[['details','Trip details'],['build','Build plan'],['manual','Add activity'],['locations','Journey locations']].map(([v,l])=>`<button class="filter-btn ${tripSettingsTab===v?'active':''}" aria-pressed="${tripSettingsTab===v}" data-action="setSettingsTab" data-arg="${v}">${l}</button>`).join('')}</div><div class="card" ${tripSettingsTab==='details'?'':'hidden'}><h3>Trip details</h3><p class="muted">Choose where, when and how you want to travel.</p>${profile}${dnaEntryCard()}</div><div class="card" ${tripSettingsTab==='build'?'':'hidden'}><h3>Build your itinerary</h3>${builder}<button class="btn" data-action="setSettingsTab" data-arg="details">Edit trip details</button></div><div class="card" ${tripSettingsTab==='manual'?'':'hidden'}><h3>Add your own activity</h3>${manual}</div>${tripView==='settings'&&tripSettingsTab==='locations'?journeyLocationForm():''}</div>`}
 <div class="journey-trip-extras">${historical?'<div class="trip-compact-progress"><b>'+(journeyStatus(state.trip)==='completed'?'Completed journey':journeyStatus(state.trip)==='cancelled'?'Cancelled journey':journeyStatus(state.trip)==='postponed'?'Postponed journey':'Past journey')+'</b><span class="muted">Actual activity outcomes are shown in the itinerary.</span></div>':`<div class="trip-compact-progress"><b>${completedCount()} of ${state.activities.length} done</b><div class="progress"><span style="width:${state.activities.length?Math.round(completedCount()/state.activities.length*100):0}%"></span></div>${!historical&&totalWarnings?`<button class="warning-link" data-action="setTripView" data-arg="overview">⚠ ${totalWarnings} planning warning(s) across your trip</button>`:''}</div>`}
 ${historical?'':uxTripOverview(totalWarnings)}
 ${budgetSummary(state.trip,state.activities)}
 ${readySummary(state.trip,true,true)}
</div>
 ${historical?journeyArchiveLocations(state.trip):tripView!=='settings'?journeyLocationSummary(tripView==='day'?active.items:[]):''}${discoveryTripPanel()}${historical?priorityJourneyHistory(state.trip):priorityTravelPanel('trip')}${tripView!=='settings'?'<div class="row trip-secondary"><button class="btn" data-action="go" data-arg="explore">Explore places</button><button class="btn" data-action="go" data-arg="review">Review trip</button></div>':''}<p class="footer">Planning warnings use estimated durations and buffers, not live travel times.</p></section>`;
}

/* PR-014D.1: user-authored optional place and experience review, never provider content.
   Activity IDs and existing trip ownership define the visit, not its name. */
function validExperience(v){
 return plainRecord(v)&&Object.keys(v).length===3&&['destination','placeName','area'].every(k=>Object.hasOwn(v,k)&&journeyText(v[k]))&&!!v.destination&&!!v.placeName;
}
function validExperienceReview(v){
 return plainRecord(v)&&Object.keys(v).length===3&&Object.hasOwn(v,'rating')&&Object.hasOwn(v,'revisit')&&Object.hasOwn(v,'notes')&&Number.isInteger(v.rating)&&v.rating>=1&&v.rating<=5&&['yes','no','unsure'].includes(v.revisit)&&journeyText(v.notes,1000);
}
function experienceLabel(a,t){
 if(!validExperience(a.experience))return '';
 const v=a.experience,stale=journeyNorm(v.destination)!==journeyNorm(t.destination);
 return '<br><small class="muted">Place (your entry): '+esc(v.placeName)+(v.area?' · '+esc(v.area):'')+' · '+esc(v.destination)+(stale?' · saved for a different destination':'')+'</small>';
}
function experienceForInput(name,area){
 if(!name&&!area)return null;
 const v={destination:journeyDestination(),placeName:name,area};
 if(!validExperience(v)){alert('Save your trip destination and enter a place name (1–120 characters); locality is optional.');return false;}
 return v;
}
function experienceEdit(tripId,activityId){
 if(current!=='trip'||tripView!=='day'||entryPending||accountBusy()||storageReadFailed||state.trip.id!==tripId||!experienceJourneys().some(e=>e.trip===state.trip)||!tripCanLeave())return false;
 const match=state.activities.filter(a=>a.id===activityId);if(!validExperienceId(activityId)||match.length!==1)return false;
 const a=match[0],old=a.experience;
 const name=prompt('Place name (your own entry; leave empty to remove):',old?.placeName||'');if(name===null)return false;
 const area=name.trim()?prompt('Locality / neighbourhood (optional):',old?.area||''):'';if(area===null)return false;
 const v=experienceForInput(name.trim(),area.trim());if(v===false)return false;
 if(JSON.stringify(v)===JSON.stringify(old||null))return true;
 if((old||a.experienceReview)&&!confirm('Change or remove this place? Any experience feedback for this activity will be cleared to prevent attributing it to a different venue. Separately approved preferences remain unchanged.'))return false;
 if(!commitRecordChange(()=>{if(v)a.experience=v;else delete a.experience;delete a.experienceReview;}))return false;
 tripDirty=false;return go('trip',false,false,true);
}
function activityMarkup(a) {
  const guide=activityGuide(a),i=state.activities.indexOf(a),outcome=['Skipped','Postponed'].includes(a.status);
  if(journeyReadOnly())return `<div class="activity"><span style="flex:1;min-width:130px"><b>${esc(a.title)}</b><br><small class="muted">${esc(a.startTime||'Time not set')} · ${pdfUnknownDuration(a)?'Duration not set':(Number(a.durationMinutes)||60)+' min'} · ${esc(a.category||'activity')}</small>${experienceLabel(a,state.trip)}${a.statusReason?'<br><small class="muted">'+esc(a.statusReason)+'</small>':''}</span><span class="tag">${esc(a.status)}</span>${guide?`<button class="btn" data-action="openGuide" data-arg="${guide.key}">View guide</button>`:''}<details class="activity-options"><summary>Review &amp; corrections</summary><div class="activity-option-buttons"><button class="btn" data-action="historicalCorrectOutcome" data-arg="${i}">Correct actual outcome</button><button class="btn" data-action="experienceEdit" data-arg="${esc(state.trip.id)}" data-arg2="${esc(a.id||'')}">Correct place details</button>${budgetId(a.id)?budgetButton('budgetFromActivity','Record activity cost',a.id):''}</div></details></div>`;
  return `<div class="activity"><span style="flex:1;min-width:130px"><b>${esc(a.title)}</b><br><small class="muted">${esc(a.startTime||'Time not set')} · ${pdfUnknownDuration(a)?'Duration not set':(Number(a.durationMinutes)||60)+' min'} · ${esc(a.category||'activity')}</small>${experienceLabel(a,state.trip)}${outcome&&a.statusReason?`<br><small class="muted">${esc(a.statusReason)}</small>`:''}${!outcome&&String(a.recommendationReason||'').startsWith('Plan B:')?'<br><small class="muted">'+esc(a.recommendationReason)+'</small>':''}${!outcome&&a.generated&&String(a.recommendationReason||'').includes('Flexible generic idea;')?'<br><small class="muted">Flexible generic idea · choose and verify a venue.</small>':''}</span><span class="tag">${esc(a.status)}</span>${guide?`<button class="btn" data-action="openGuide" data-arg="${guide.key}">View guide</button>`:''}<button class="btn primary" type="button" data-action="setActivityDone" data-arg="${i}">${a.status==='Planned'?'Done':'Reopen'}</button><details class="activity-options"><summary>More actions</summary><div class="activity-option-buttons">${a.status==='Planned'?`<button class="btn" type="button" data-action="openPlanBForActivity" data-arg="${i}">Find alternatives</button><button class="btn" type="button" data-action="changeActivityOutcome" data-arg="${i}" data-arg2="Skipped">Skip</button><button class="btn" type="button" data-action="changeActivityOutcome" data-arg="${i}" data-arg2="Postponed">Postpone</button>`:''}${a.status==='Postponed'?`<button class="btn" type="button" data-action="rescheduleActivity" data-arg="${i}">Reschedule</button>`:''}<button class="btn" type="button" data-action="experienceEdit" data-arg="${esc(state.trip.id)}" data-arg2="${esc(a.id||'')}">${a.experience?'Edit place':'Add place name'}</button>${budgetId(a.id)?budgetButton('budgetFromActivity',state.trip.budgetPlan?.entries.some(e=>e.link==='activity:'+a.id)?'Edit activity cost':'Add activity cost',a.id):''}<button class="btn" type="button" data-action="editActivityByIndex" data-arg="${i}">Edit</button><button class="btn" type="button" data-action="deleteActivityByIndex" data-arg="${i}">Delete</button></div></details></div>`;
}
function editActivityByIndex(index){const a=state.activities[index];if(a)editActivity(a.id);}
function deleteActivityByIndex(index){const a=state.activities[index];if(a)deleteActivity(a.id);}
function setActivityDone(index){const a=state.activities[index];if(a)toggleActivity(a.id,a.status==='Planned');}
function changeActivityOutcome(index,status){if(journeyReadOnly())return false;
 const a=state.activities[index];if(!a||a.status!=='Planned'||!['Skipped','Postponed'].includes(status))return;
 const reason=prompt(status==='Skipped'?'Why are you skipping this activity?':'Why are you postponing this activity?');
 if(reason===null)return;
 if(!reason.trim()||reason.trim().length>500){alert('Enter a reason between 1 and 500 characters.');return;}
 if(commitRecordChange(()=>{a.status=status;a.statusReason=reason.trim();a.completionConfirmed=false;a.statusChangedAt=new Date().toISOString();}))go('trip');
}
function rescheduleActivity(index){if(journeyReadOnly())return false;
 const a=state.activities[index];if(!a||a.status!=='Postponed')return;
 const days=dateRange().map(dateKey);
 if(!days.length){alert('Set and save your trip dates first.');return;}
 const day=prompt('New date (YYYY-MM-DD):',days.includes(a.dayDate)?a.dayDate:days[0]);
 if(day===null)return;if(!days.includes(day)){alert('Choose a date within your trip.');return;}
 const time=prompt('New start time (HH:MM):',a.startTime||'10:00');
 if(time===null)return;if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)){alert('Enter a valid 24-hour time.');return;}
 if(commitRecordChange(()=>{a.dayDate=day;a.startTime=time;a.status='Planned';a.statusReason='';a.statusChangedAt=new Date().toISOString();a.completionConfirmed=false;}))go('trip');
}
let selectedGuideKey='';
let nearbyMode='new',guideView='overview';
function setGuideView(view){if(!['overview','nearby','facilities','sources'].includes(view))return;const planner=document.getElementById('guidePlanner');if(planner&&!planner.hidden&&!confirm('Close the unsaved add-to-trip form?'))return;guideView=view;go('explore',true,false,true);}
let exploreFilter='all',exploreRegion='auto',exploreDestination='';
let exploreMode='all',exploreList='ideas',exploreLimit=6;
function setExploreList(view){if(!['ideas','saved'].includes(view))return;if(view==='saved')resetDiscovery();exploreList=view;selectedGuideKey='';go('explore',false,false,true);}
function selectExploreRegion(key){if(key!=='auto'&&!Object.hasOwn(GUIDE_REGIONS,key))return;resetDiscovery();exploreDestination='';exploreRegion=key;exploreLimit=6;selectedGuideKey='';guideBackStack=[];go('explore',false,false,true);}
function searchExploreDestination(){
 if(entryPending||current!=='explore'||selectedGuideKey||accountBusy())return false;
 const name=String(document.getElementById('exploreDestination')?.value||'').trim();
 if(!name||name.length>120||/[\x00-\x1f\x7f]/.test(name)){alert('Enter a destination of 1–120 characters.');return false;}
 resetDiscovery();exploreDestination=name;exploreRegion='custom';exploreLimit=6;selectedGuideKey='';guideBackStack=[];go('explore',false,false,true);return true;
}
function exploredRegion(){
 const value=exploreRegion==='custom'?exploreDestination:state.trip.destination;
 // Recognize only the catalogue's North Goa coverage, not explicitly southern areas.
 if(exploreRegion==='custom'){
  const normalized=String(value||'').trim().toLowerCase().replace(/\s+/g,' ');
  // A free-text search is not geocoding. Match only explicit curated aliases
  // or known guide names, not unrelated cities containing a similar word.
  const aliases={goa:['goa','north goa','goa, india','north goa, india','candolim','calangute','sinquerim','baga','anjuna','chapora','vagator','reis magos'],jaipur:['jaipur','jaipur, rajasthan','jaipur, india','jaipur, rajasthan, india','amer'],lonavala:['lonavala','lonavala region','lonavala, maharashtra','lonavala, india','lonavla','khandala']};
  const direct=Object.keys(aliases).find(k=>aliases[k].includes(normalized));
  if(direct)return direct;
  const named=guideCatalog.filter(g=>g.name.toLowerCase()===normalized);
  return named.length===1?guideRegion(named[0]):'';
 }
 if(exploreRegion==='auto')return destinationRegion(value);
 return Object.hasOwn(GUIDE_REGIONS,exploreRegion)?exploreRegion:'';
}
function moreExplore(){exploreLimit+=6;go('explore');}
function selectExploreFilter(key){changeDiscoveryTopic();exploreLimit=6;exploreFilter=key;selectedGuideKey='';guideBackStack=[];go('explore',false,false,true);}
function setExploreMode(mode){exploreLimit=6;exploreMode=mode;selectedGuideKey='';guideBackStack=[];go('explore',false,false,true);}
function openGuide(key){
 if(!guideByKey(key))return;
 if(current==='explore'&&selectedGuideKey===key)return;
 const pending=navExtraDraft();if(current==='explore'&&selectedGuideKey&&pending){if(!confirm(pending))return;closeGuidePlanner();}
 resetDiscovery();captureRouteScroll();guideBackStack.push({page:current,key:current==='explore'?selectedGuideKey:'',mode:nearbyMode,view:guideView});
 selectedGuideKey=key;nearbyMode='new';guideView='overview';go('explore',true,false,true);
}
function closeGuide(){
 const prev=navEntries.get(navPosition-1),origin=guideBackStack.at(-1);
 if(navBrowser()&&navValid(prev)&&origin&&prev.page===origin.page&&(origin.page!=='explore'||prev.guide===origin.key)){appBack();return;}
 const pending=navExtraDraft();if(pending&&!confirm(pending))return;if(pending)closeGuidePlanner();
 captureRouteScroll();const previous=guideBackStack.pop();selectedGuideKey=previous?.key||'';nearbyMode=previous?.mode||'new';guideView=previous?.view||'overview';
 go(previous?.page||'explore',!!selectedGuideKey);
}
function selectNearby(mode){if(!['new','personal'].includes(mode))return;nearbyMode=mode;const target=document.getElementById('nearbyResults');if(target&&selectedGuideKey){renderMarkup(target,nearbyMarkup(guideByKey(selectedGuideKey)));const a=document.getElementById('nearbyNew'),b=document.getElementById('nearbyPersonal');[a,b].forEach((el,i)=>{if(el?.classList)el.classList.toggle('active',mode===(i?'personal':'new'));if(el?.setAttribute)el.setAttribute('aria-pressed',String(mode===(i?'personal':'new')));});navRefresh();}else go('explore');}
const guideStatus=(g)=>!personalisationEnabled()?'History personalisation off':visitedGuideKeys().has(g.key)?'Visited':'Not recorded as visited';
function guideSaveText(g){return state.savedPlaces.some(x=>x.name===g.name)?'Saved ✓':'♡ Save place';}
function guideCard(g, compact=false){
 const p=placeSeed[g.index],reason=g.reason||'Read the story and practical visit information.';
 const saved=state.savedPlaces.some(x=>x.name===g.name);
 return `<article class="recommend-card guide-card"><button type="button" class="guide-visual ${g.theme}" data-action="openGuide" data-arg="${g.key}" aria-label="Read guide for ${esc(g.name)}"><span aria-hidden="true">${p.icon}</span><span class="visual-label">${g.theme==='heritage'?'Historic place':g.theme==='nature'?'Nature &amp; scenery':'Coastal escape'}</span></button><div class="recommend-body"><span class="muted">${esc(g.area)}</span><button class="guide-title" data-action="openGuide" data-arg="${g.key}">${esc(g.name)} <span aria-hidden="true">↗</span></button><p class="guide-reason">${esc(reason)}</p>${g.dnaFit?dnaBadge(g.dnaFit):''}${compact?`<span class="tag">${esc(g.visited?'Previously visited':'Not recorded as visited')}</span>`:''}<div class="recommend-actions"><button class="btn primary" data-action="openGuide" data-arg="${g.key}">View guide</button><button class="btn" data-action="savePlace" data-arg="${g.index}" ${saved?'disabled':''}>${saved?'Saved ✓':'♡ Save'}</button></div>${learningPanel(p,reason,g.key)}</div></article>`;
}
function nearbyMarkup(g){
 const matches=relatedGuides(g,nearbyMode);
 const consent=personalisationEnabled(),hasHistory=consent&&(historyActivities().length>0||memoryTags().size>0||state.savedPlaces.length>0);
 return `<p class="muted guide-hint">${nearbyMode==='new'?(consent?'Explore places not recorded as completed in your travel history.':'Explore other nearby places. History personalisation is off, so previously visited places may appear.'):(consent?'Ranked by completed activities, approved travel memories, saved places and explicit recommendation preferences. '+(!hasHistory?'No confirmed visit history yet; current preferences are used.':'Complete your own activities and approve preferences to improve future suggestions.'):'Ranked using current trip interests and explicit current-trip choices. Enable history personalisation in Privacy & Security to use past visits and approved lessons.')}</p>${hasDna()&&nearbyMode==='personal'?'<p class="muted">Travel DNA also adjusts the ranking and highlights estimated time limits; venue suitability must be confirmed.</p>':''}<div class="recommend-grid nearby-grid">${matches.length?matches.map(g=>guideCard(g,true)).join(''):`<div class="card"><b>${nearbyMode==='new'?'You have explored our available nearby catalogue.':'No matching preferences yet.'}</b><p class="muted">${nearbyMode==='new'?'Switch to Recommended for you to revisit a favourite.':'Add interests in My Trip or approve a preference in Travel Memory.'}</p><button class="btn" data-action="selectNearby" data-arg="${nearbyMode==='new'?'personal':'new'}">${nearbyMode==='new'?'Recommended for you':'Discover something new'}</button></div>`}</div>`;
}
function amenityCard(g,icon,title,item,query){
 const entry=item||['Not verified','No reliable place-specific information is available in our catalogue. Confirm locally before your visit.',null];
 return `<article class="essential-card"><div class="essential-head"><span aria-hidden="true">${icon}</span><b>${esc(title)}</b></div><span class="status-pill ${entry[0]==='Documented'?'documented':'unverified'}">${esc(entry[0])}</span><p>${esc(entry[1])}</p><div class="essential-links">${entry[2]?sourceLink(entry[2],'Source'):''}${query?mapLink(g,query,'Check nearby'):''}</div></article>`;
}
/* PR-014: collapsed guide suitability and manual catalogue browsing. No location,
   personal preference or guide browsing data is stored by these read-only views. */
function guideSuitabilityMarkup(g){
 const p=placeSeed[g.index],d=effectiveDna(),meta=guideSuitability(g,d),region=GUIDE_REGIONS[guideRegion(g)],fee=g.fee;
 const match=chosenInterests().includes(p.interest)||d.focus===p.interest;
 const effort=meta.effort,fit=meta.fit;
 const profile=state.trip.travellerType==='family'?'Family trip: check walking, rest breaks and facilities for every traveller.':state.trip.travellerType==='solo'?'Solo trip: confirm return transport, access and conditions.':'Check the needs of your travelling group.';
 const row=(label,value,source)=>`<div class="suitability-row"><b>${esc(label)}</b><p>${esc(value)}${source?' '+sourceLink(source,'Source'):''}</p></div>`;
 return `<details class="card guide-suitability"><summary>Visit suitability <span class="status-pill unverified">${esc(meta.status)}</span></summary>
 <p class="muted">${match?'Matches your chosen interests. ':'An additional type of experience to consider. '}${esc(profile)} This is planning guidance, not an access or safety guarantee.</p>
 ${meta.limit?'<p class="callout">'+esc(meta.limit)+'. Confirm your own arrangements if you choose to add this manually.</p>':''}
 ${row('Estimated visit',p.duration+' min · editable; travel and queues are not included.',null)}
 ${row('Walking & terrain',effort[1],effort[2])}
 ${row('When to visit',region.season,region.source)}
 ${Object.hasOwn(GUIDE_TIME_TIPS,g.key)?row('Time of day',GUIDE_TIME_TIPS[g.key][0],GUIDE_TIME_TIPS[g.key][1]):''}
 ${row('Cost & admission',fee?fee[1]:'Current admission, transport and other costs are not verified. Check before budgeting.',fee?.[2])}
 ${row('Practical tip',g.visit,null)}
 ${fit.limits.filter(x=>x!==meta.limit).length?'<p class="callout">'+esc(fit.limits.filter(x=>x!==meta.limit).join(' · '))+'</p>':''}
 <p class="muted">Regional season guidance reviewed 27 December 2026; guide content reviewed ${esc(guideReviewDate(g))}. No live updates.</p>
 </details>`;
}
function guideDirectory(recs=[]){
 const matched=destinationRegion();
 const regions=Object.entries(GUIDE_REGIONS).sort(([a],[b])=>Number(b===matched)-Number(a===matched));
 return `<details class="card guide-directory"><summary>Browse all covered destinations <span class="tag">${guideCatalog.length} guides</span></summary><p class="muted">Choose an area to see its places. Recommendations use your saved trip destination; browsing another area does not change your trip.</p>
 ${regions.map(([key,region])=>{
 const guides=guideCatalog.filter(g=>guideRegion(g)===key),ranked=key===matched?recs.filter(p=>guideForIndex(p.key)&&guideRegion(guideForIndex(p.key))===key):[];
 const remaining=guides.filter(g=>!ranked.some(p=>p.key===g.index));
 return `<details class="guide-directory-group"><summary>${esc(region.label)} · ${guides.length} places${key===matched?' · Your trip':''}</summary>${ranked.length?`<div class="recommend-grid">${ranked.map(p=>guideCard({...guideForIndex(p.key),reason:p.reason,dnaFit:p.dnaFit})).join('')}</div>`:''}${remaining.length?`<p class="muted">${key===matched?'Other guides in this area':'Browse guides manually · not recommendations for your current trip'}</p><div class="recommend-grid">${remaining.map(g=>guideCard({...g,reason:"Manual browsing · not a ranked recommendation",dnaFit:dnaFit(placeSeed[g.index])})).join('')}</div>`:''}</details>`;
 }).join('')}</details>`;
}
function pageDestinationGuide(g){
 const p=placeSeed[g.index],days=dateRange(),saved=state.savedPlaces.some(s=>s.name===g.name);
 const isCurrentRegion=guideInTrip(g);
 const arrivalOptions=days.map((d,i)=>`<option value="${dateKey(d)}" ${dateKey(d)===focusedDay()?'selected':''}>Day ${i+1} · ${esc(displayDate(dateKey(d)))}</option>`).join('');
 const availableSources=[...new Set([...g.sources,g.accessSource||'transport',GUIDE_REGIONS[guideRegion(g)].source,guideEffort(g)[2],g.fee?.[2],...['parking','toilet','food','accessibility','essentials'].map(key=>g[key]?.[2]).filter(Boolean)])].filter(Boolean);
 const history=`<div class="insight-grid"><article class="card insight-history"><h4>History &amp; significance</h4><p>${esc(g.history)}</p></article><article class="card"><h4>Why it is famous</h4><p>${esc(g.famous)}</p><h4>Did you know?</h4><p>${esc(g.fact)}</p></article></div><p class="source-trail">${g.sources.map(k=>sourceLink(k)).join(' · ')}</p>`;
 const essentials=`<p class="muted guide-hint">Documented = reported in a source, not a live guarantee. A place-specific availability check is still needed.</p><div class="essentials-grid">
   ${amenityCard(g,'🚕','Transport',['Regional guidance',g.access,g.accessSource||'transport'],'transport bus stop taxi')}
   ${amenityCard(g,'🅿️','Parking',g.parking,'parking')}
   ${amenityCard(g,'🍽️','Eateries',g.food,'restaurants')}
   ${amenityCard(g,'🚻','Toilets',g.toilet,'public toilets')}
   ${amenityCard(g,'♿','Accessibility',g.accessibility,'accessible entrance')}
   ${amenityCard(g,'ℹ️','Other essentials',g.essentials,'pharmacy ATM medical services')}
  </div><div class="card visit-tip"><b>Planning your visit</b><p>${esc(g.visit)}</p><p class="muted">Opening hours, fees, lifeguard coverage, traffic and real-time conditions are not verified.</p></div>`;
 const nearby=`<p class="muted guide-hint">Curated nearby area suggestions, not measured route distances or live availability.</p><div class="guide-tabs" aria-label="Nearby recommendation category"><button id="nearbyNew" class="filter-btn ${nearbyMode==='new'?'active':''}" aria-pressed="${nearbyMode==='new'}" data-action="selectNearby" data-arg="new">Discover something new</button><button id="nearbyPersonal" class="filter-btn ${nearbyMode==='personal'?'active':''}" aria-pressed="${nearbyMode==='personal'}" data-action="selectNearby" data-arg="personal">Recommended for you</button></div><div id="nearbyResults">${nearbyMarkup(g)}</div>`;
 const statusList=[['Transport','Regional guidance'],['Parking',g.parking?.[0]||'Not verified'],['Eateries',g.food?.[0]||'Not verified'],['Toilets',g.toilet?.[0]||'Not verified'],['Accessibility',g.accessibility?.[0]||'Not verified'],['Other essentials',g.essentials?.[0]||'Not verified']];
 return `<section class="panel guide-panel">
  <div class="guide-breadcrumb"><button class="btn" data-action="closeGuide">← ${guideBackStack.at(-1)?.page==='trip'?'My Trip':guideBackStack.at(-1)?.key?'Previous guide':'Explore'}</button><span class="muted">Destination guide</span></div>
  <div class="destination-hero ${g.theme}"><div class="destination-hero-content"><span class="guide-hero-kicker">${esc(g.area)}, India</span><h2>${esc(g.name)}</h2><p>${esc(g.famous)}</p><div class="guide-tags">${g.tags.slice(0,3).map(t=>`<span class="tag">${esc(labelInterest(t))}</span>`).join('')}<span class="tag">${esc(guideStatus(g))}</span></div></div><span class="guide-hero-icon" aria-hidden="true">${p.icon}</span></div>
  <div class="guide-actions">${journeyReadOnly()?'':'<button class="btn primary" data-action="openGuidePlanner">+ Add to itinerary</button>'}<button class="btn" data-action="savePlace" data-arg="${g.index}" ${saved?'disabled':''}>${guideSaveText(g)}</button><a class="btn" href="${esc(mapSearch(g))}" target="_blank" rel="noopener noreferrer">Open map ↗</a></div>
  <section id="guidePlanner" class="card guide-planner" hidden><h3>Add ${esc(g.name)} to My Trip</h3>${isCurrentRegion?'':'<div class="callout">This guide is for '+esc(guideRegionLabel(g))+', outside or not matched to your current trip destination. Change the trip destination or explicitly confirm if you still want to add it.</div>'}<div class="grid"><label>Day<select class="field" id="guideDay"><option value="">Unscheduled</option>${arrivalOptions}</select></label><label>Start time (optional)<input type="time" class="field" id="guideTime"></label></div><label>Visit duration (minutes · estimate)<input class="field" type="number" id="guideDuration" min="15" max="600" value="${p.duration||90}"></label><button class="btn primary" data-action="addGuideToTrip" data-arg="${g.key}">Add activity</button><button class="btn" data-action="closeGuidePlanner">Cancel</button></section>

  ${hasDna()?dnaGuideSummary(p):''}
  ${guideSuitabilityMarkup(g)}
  ${learningPanel(p,learningApply({...p,score:0,reason:'Curated destination guide'},g.key).reason,g.key)}
  <div class="guide-status-overview"><h3>Visit at a glance</h3><div class="status-summary">${statusList.map(([name,status])=>`<div><b>${esc(name)}</b><span class="status-pill ${status==='Documented'?'documented':'unverified'}">${esc(status)}</span></div>`).join('')}</div><p class="muted">Documented does not mean open now. Opening hours, charges and current conditions are not verified. ${esc(g.visit)}</p></div>
  <div class="view-tabs" aria-label="Destination information">${[['overview','Overview'],['nearby','Nearby'],['facilities','Facilities & transport'],['sources','Sources']].map(([v,l])=>`<button class="filter-btn ${guideView===v?'active':''}" aria-pressed="${guideView===v}" data-action="setGuideView" data-arg="${v}">${l}</button>`).join('')}</div>
  <section class="guide-tab-content">${guideView==='overview'?`<h3>Know before you go</h3>${history}`:guideView==='nearby'?`<h3>Explore nearby</h3>${nearby}`:guideView==='facilities'?`<h3>Travel essentials</h3>${essentials}`:`<h3>Information sources and limitations</h3><ul>${availableSources.map(k=>`<li>${sourceLink(k)}</li>`).join('')}</ul><p class="muted">Guide content reviewed: ${esc(guideReviewDate(g))}. Regional season guidance reviewed: 27 December 2026. Source publication dates vary; these dates are editorial review dates, not live verification. The app does not fetch current availability or transport data. Suggested visit durations are editable estimates. Maps open externally.</p><button class="btn" data-action="reportGuide">Report outdated information</button>`}</section>
 </section>`;
}
function openGuidePlanner(){if(journeyReadOnly())return false;const el=document.getElementById('guidePlanner');if(el){el.hidden=false;if(el.scrollIntoView)el.scrollIntoView({block:'nearest',behavior:'smooth'});}}
function closeGuidePlanner(){const el=document.getElementById('guidePlanner');if(el)el.hidden=true;}
function addGuideToTrip(key){if(journeyReadOnly())return false;
 const g=guideByKey(key);if(!g)return;
 if(!guideInTrip(g)&&!confirm('This place is in '+guideRegionLabel(g)+', which does not match your current trip destination. Add anyway?'))return;
 const day=String(document.getElementById('guideDay')?.value||'');
 const time=String(document.getElementById('guideTime')?.value||'');
 const duration=Number(document.getElementById('guideDuration')?.value||placeSeed[g.index].duration);
 if(day&&!dateRange().some(d=>dateKey(d)===day)){alert('Choose a valid trip day.');return;}
 if(time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)){alert('Enter a valid time.');return;}
 if(!Number.isFinite(duration)||duration<15||duration>600){alert('Enter a visit duration from 15 to 600 minutes.');return;}
 if(guideComfortLimit(placeSeed[g.index],effectiveDna())&&!confirm('This place has a documented climb and conflicts with your walking or step-free preference. Add manually after checking access?'))return;
 if(state.activities.some(a=>activityGuide(a)?.key===key && (a.dayDate||'')===day)&&!confirm('This place is already on that day. Add another visit?'))return;
 const activity={id:id('act'),guideKey:key,title:g.name,dayDate:day,startTime:time,durationMinutes:Math.round(duration),category:placeSeed[g.index].interest,timing:(time||'Flexible time')+' · Destination guide',status:'Planned',recommendationReason:'Added from destination guide'};
 state.activities.push(activity);
 if(!persist()){state.activities.pop();return;}
 closeGuidePlanner();selectedGuideKey='';rememberDay(day||'__unassigned__');tripView='day';go('trip',false,false,true);
}
/* PR-014B: location discovery is opt-in and transient. Only place IDs are persisted. */
const DISCOVERY_TOPICS=Object.freeze({sightseeing:'Sightseeing',nature:'Nature',adventure:'Adventure',culture:'Culture',food:'Food',shopping:'Shopping',leisure:'Beaches and leisure',relaxation:'Relaxation',walking:'Walking',stay:'Accommodation',airport:'Airports',station:'Railway stations',bus:'Bus stations',essentials:'Essential services'});
function discoveryValidId(v){return typeof v==='string'&&/^[A-Za-z0-9_-]{1,512}$/.test(v);}
function validLocationContext(v){return plainRecord(v)&&Object.keys(v).every(k=>['provider','destination','regionId','accommodationId','arrivalId','arrivalType'].includes(k))&&v.provider==='google-maps'&&typeof v.destination==='string'&&v.destination.trim().length>0&&v.destination.length<=120&&discoveryValidId(v.regionId)&&(!Object.hasOwn(v,'accommodationId')||discoveryValidId(v.accommodationId))&&((!Object.hasOwn(v,'arrivalId')&&!Object.hasOwn(v,'arrivalType'))||(discoveryValidId(v.arrivalId)&&['airport','station','bus'].includes(v.arrivalType)));}
/* PR-023A.1: versioned references are read-compatible, not written by the mock.
   Legacy IDs retain their original Google namespace. Mock IDs are never saved. */
function validProviderReference(v){return plainRecord(v)&&Object.keys(v).length===3&&['version','provider','id'].every(k=>Object.hasOwn(v,k))&&v.version===1&&['google-maps','mappls'].includes(v.provider)&&discoveryValidId(v.id)&&!v.id.startsWith('mock_');}
function validDiscoveryLocationRefs(v){return plainRecord(v)&&Object.keys(v).every(k=>['version','destination','region','accommodation','arrival','arrivalType'].includes(k))&&v.version===1&&typeof v.destination==='string'&&v.destination.trim().length>0&&v.destination.length<=120&&validProviderReference(v.region)&&(!Object.hasOwn(v,'accommodation')||(validProviderReference(v.accommodation)&&v.accommodation.provider===v.region.provider))&&((!Object.hasOwn(v,'arrival')&&!Object.hasOwn(v,'arrivalType'))||(validProviderReference(v.arrival)&&v.arrival.provider===v.region.provider&&['airport','station','bus'].includes(v.arrivalType)));}
function discoveryPlaceReference(a){return validProviderReference(a.discoveryPlaceRef)?a.discoveryPlaceRef:discoveryValidId(a.discoveryPlaceId)?{version:1,provider:'google-maps',id:a.discoveryPlaceId}:null;}
function discoveryLocationReferences(t){if(validDiscoveryLocationRefs(t.discoveryLocationRefs))return t.discoveryLocationRefs;const v=t.locationContext;if(!validLocationContext(v))return null;const ref=id=>({version:1,provider:'google-maps',id});return {version:1,destination:v.destination,region:ref(v.regionId),...(v.accommodationId?{accommodation:ref(v.accommodationId)}:{}),...(v.arrivalId?{arrival:ref(v.arrivalId),arrivalType:v.arrivalType}:{})};}
// Only the isolated loopback preview can opt in. Public HTML never contains this marker.
function discoveryMockOrigin(){const o=globalThis.location?.origin||'';return document.documentElement?.dataset?.discoveryMock==='local'&&/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(o)&&Number(o.split(':').at(-1))<=65535&&document.documentElement.dataset.discoveryOrigin===''?o:'';}
function discoveryOrigin(){if(document.documentElement?.dataset?.discoveryMock!==undefined)return discoveryMockOrigin();const raw=document.documentElement?.dataset?.discoveryOrigin||'';try{const u=new URL(raw);return u.protocol==='https:'&&u.origin===raw&&!u.username&&!u.password&&!u.port&&/^[a-z0-9.-]+$/.test(u.hostname)&&u.hostname.includes('.')?raw:'';}catch{return '';}}
function discoveryAllowed(){return !!discoveryOrigin()&&!entryPending&&!demoMode&&!temporaryMode&&!storageReadFailed&&!accountBusy()&&current==='explore'&&!selectedGuideKey&&exploreList==='ideas';}
function discoveryLabel(){return String(exploreRegion==='custom'?exploreDestination:exploreRegion==='auto'?state.trip.destination||'':GUIDE_REGIONS[exploreRegion]?.label||'').trim();}
function discoveryScope(){return JSON.stringify([state.trip.id||'',state.trip.destination||'',discoveryLabel(),exploreRegion]);}
function discoveryTopic(){return Object.hasOwn(DISCOVERY_TOPICS,exploreFilter)?exploreFilter:chosenInterests().find(k=>Object.hasOwn(DISCOVERY_TOPICS,k))||'sightseeing';}
function freshDiscovery(){return {scope:'',code:'',mockSession:'',mockExpiry:0,mockTimer:null,region:null,regions:[],items:[],topic:'',query:'',checkedAt:'',notice:'',busy:false,controller:null,kind:''};}
let discovery=freshDiscovery(),discoverySerial=0;
function discoveryRevokeMock(origin,token){if(origin&&/^[a-f0-9]{64}$/.test(token))void fetch(origin+'/v1/mock/revoke',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:'{}',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(3000)}).catch(()=>{});}
function resetDiscovery(){discoverySerial++;discovery.controller?.abort();if(discovery.mockTimer!==null)clearTimeout(discovery.mockTimer);const origin=discoveryMockOrigin(),token=discovery.mockSession;discovery=freshDiscovery();discoveryRevokeMock(origin,token);}
function changeDiscoveryTopic(){discoverySerial++;discovery.controller?.abort();discovery.controller=null;discovery.busy=false;discovery.items=[];discovery.kind='';discovery.query='';discovery.checkedAt='';discovery.notice='Find matching places to refresh this category.';}
function discoveryRender(){if(current==='explore'&&!selectedGuideKey){const box=document.getElementById('discoveryPanel');if(box)renderMarkup(box,discoveryContent());}}
function discoveryText(v,max){return typeof v==='string'&&v.length<=max&&!/[\x00-\x1f\x7f]/.test(v);}
function discoveryResponse(raw){
 if(!plainRecord(raw)||raw.provider!=='Google Maps'||!Array.isArray(raw.items)||raw.items.length>10||typeof raw.checkedAt!=='string'||raw.checkedAt.length>32||!Number.isFinite(Date.parse(raw.checkedAt)))throw Error('invalid response');
 const seen=new Set(),items=[];
 for(const x of raw.items){if(!plainRecord(x)||!discoveryValidId(x.id)||!discoveryText(x.name,240)||!x.name.trim()||!discoveryText(x.address,400)||!['OPERATIONAL','CLOSED_TEMPORARILY','UNKNOWN'].includes(x.status))throw Error('invalid item');if(!seen.has(x.id)){seen.add(x.id);items.push({id:x.id,name:x.name,address:x.address,status:x.status});}}
 return {items,checkedAt:raw.checkedAt};
}
function discoveryTripMatch(){return !!state.trip.destination&&state.trip.destination.trim().toLowerCase()===discoveryLabel().toLowerCase();}
function discoverySaved(){const v=state.trip.locationContext;return validLocationContext(v)&&v.destination===state.trip.destination?v:null;}
function discoveryCanUse(){return !discoveryMockOrigin()&&discoveryAllowed()&&discovery.scope===discoveryScope()&&!!discovery.region&&discoveryTripMatch();}
function discoveryReadCode(){
 if(discoveryMockOrigin()){
  if(discovery.mockSession&&discovery.mockExpiry>Date.now())return true;
  const entered=String(document.getElementById('discoveryInvite')?.value||'').trim();
  if(entered){if(!/^[a-f0-9]{64}$/.test(entered)){alert('Enter the synthetic local preview invite. Never enter an API key.');return false;}discovery.code=entered;}
  if(!discovery.code){alert('A fresh synthetic preview invite is required.');return false;}return true;
 }
 const entered=String(document.getElementById('discoveryInvite')?.value||'').trim();
 if(entered){if(!/^[A-Za-z0-9_-]{32,128}$/.test(entered)){alert('Enter the invite code provided by the application owner, not an API key.');return false;}discovery.code=entered;}
 if(!discovery.code){alert('Live discovery requires the pilot invite code. Curated and general ideas remain available.');return false;}return true;
}
/* PR-016: outbound discovery is limited to the active selection; never send workspace records. */
function discoveryPayloadAllowed(body,kind){
 if(!plainRecord(body)||body.op!==kind)return false;
 const fields=Object.keys(body);
 const only=keys=>fields.length===keys.length&&keys.every(k=>Object.hasOwn(body,k));
 if(discoveryMockOrigin()){
  if(kind==='regions')return only(['op','query'])&&body.query===discoveryLabel()&&['pune','goa','jaipur'].includes(body.query.toLowerCase());
  if(kind==='places')return only(['op','regionId','topic','query'])&&discovery.scope===discoveryScope()&&discovery.region?.id===body.regionId&&/^mock_region_(pune|goa|jaipur)$/.test(body.regionId)&&body.topic===discoveryTopic()&&Object.hasOwn(DISCOVERY_TOPICS,body.topic)&&typeof body.query==='string'&&/^[a-zA-Z0-9 ]{0,40}$/.test(body.query);
  if(kind==='details')return only(['op','id'])&&discovery.scope===discoveryScope()&&discoveryValidId(body.id)&&body.id.startsWith('mock_')&&discovery.items.some(x=>x.id===body.id);
  return false;
 }
 if(kind==='regions')return only(['op','query'])&&discoveryText(body.query,120)&&!!body.query.trim()&&body.query===discoveryLabel();
 if(kind==='places')return only(['op','regionId','topic','query'])&&discovery.scope===discoveryScope()&&!!discovery.region&&body.regionId===discovery.region.id&&discoveryValidId(body.regionId)&&body.topic===discoveryTopic()&&Object.hasOwn(DISCOVERY_TOPICS,body.topic)&&discoveryText(body.query,120);
 if(kind==='details'){
  const saved=discoverySaved();
  return only(['op','id'])&&discoveryValidId(body.id)&&!!saved&&[saved.regionId,saved.accommodationId,saved.arrivalId].includes(body.id);
 }
 return false;
}
async function discoveryMockJson(response,max=65536){
 if(!response.ok)throw Error(response.status===401?'invite':response.status===429?'limit':'unavailable');
 if(!/^application\/json(?:;|$)/i.test(response.headers.get('content-type')||''))throw Error('invalid response');
 const reader=response.body.getReader(),decoder=new TextDecoder();let total=0,raw='';
 for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>max){await reader.cancel();throw Error('invalid response');}raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();return JSON.parse(raw);
}
function discoveryMockResponse(raw,body){
 const only=(v,keys)=>plainRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
 if(!only(raw,['schemaVersion','provider','attribution','checkedAt','items'])||raw.schemaVersion!==1||raw.provider!=='mappls-mock'||raw.attribution!=='Synthetic test data — not Mappls results'||!Array.isArray(raw.items)||raw.items.length>10||!discoveryText(raw.checkedAt,32)||!Number.isFinite(Date.parse(raw.checkedAt))||Date.parse(raw.checkedAt)<Date.now()-60000||Date.parse(raw.checkedAt)>Date.now()+5000)throw Error('invalid response');
 const seen=new Set(),items=[],city=body.op==='places'?body.regionId.slice('mock_region_'.length):'';
 for(const x of raw.items){
  if(!only(x,['id','name','address','status'])||!discoveryValidId(x.id)||!discoveryText(x.name,240)||!x.name.trim()||!discoveryText(x.address,400)||x.status!=='UNKNOWN'||!x.id.startsWith('mock_')||seen.has(x.id))throw Error('invalid response');
  if(body.op==='regions'&&x.id!=='mock_region_'+body.query.toLowerCase()||body.op==='places'&& ![1,2].some(n=>x.id==='mock_place_'+city+'_'+body.topic+'_'+n)||body.op==='details'&&x.id!==body.id)throw Error('invalid response');
  seen.add(x.id);items.push({id:x.id,name:x.name,address:x.address,status:x.status});
 }
 if(body.op==='details'&&items.length>1)throw Error('invalid response');return {items,checkedAt:raw.checkedAt};
}
async function discoveryMockRequest(body,kind){
 if(!discoveryAllowed()||!discoveryPayloadAllowed(body,kind)||!discoveryReadCode())return false;
 const origin=discoveryMockOrigin(),scope=discoveryScope(),topic=discoveryTopic(),workspace=state;
 if(!origin)return false;
 if(discovery.scope!==scope){const code=discovery.code;resetDiscovery();discovery.code=code;discovery.scope=scope;}
 const session=discovery,serial=++discoverySerial;session.controller?.abort();const controller=new AbortController();session.controller=controller;session.busy=true;session.notice='Checking synthetic fixtures…';
 // Details uses the current list as a selection capability; other searches clear it.
 if(kind!=='details')session.items=[];if(kind==='regions'){session.region=null;session.regions=[];}session.kind='';discoveryRender();
 const timer=setTimeout(()=>controller.abort(),12000);
 const valid=()=>serial===discoverySerial&&session===discovery&&workspace===state&&scope===discoveryScope()&&discoveryAllowed()&&origin===discoveryMockOrigin()&&topic===discoveryTopic();
 const post=(path,data,token)=>fetch(origin+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{'Authorization':'Bearer '+token}:{})},body:JSON.stringify(data),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
 try{
  if(!session.mockSession||session.mockExpiry<=Date.now()){
   const code=session.code;session.code='';session.mockSession='';session.mockExpiry=0;
   if(!code||!confirm('Start a local synthetic Mappls preview? Only fixture searches will run; no live data or API key is used. Nothing from mock results is saved.')){session.notice='Preview not started.';return false;}
   const auth=await discoveryMockJson(await post('/v1/mock/session',{invite:code}),4096);
   const expiry=Date.parse(auth?.expiresAt);
   if(!plainRecord(auth)||Object.keys(auth).length!==4||auth.schemaVersion!==1||auth.provider!=='mappls-mock'||typeof auth.session!=='string'||!/^[a-f0-9]{64}$/.test(auth.session)||!Number.isFinite(expiry)||expiry<=Date.now()||expiry>Date.now()+605000)throw Error('invalid response');
   if(!valid()||controller.signal.aborted){discoveryRevokeMock(origin,auth.session);return false;}
   session.mockSession=auth.session;session.mockExpiry=expiry;
   if(session.mockTimer!==null)clearTimeout(session.mockTimer);
   session.mockTimer=setTimeout(()=>{if(discovery!==session)return;resetDiscovery();if(discoveryAllowed()){discovery.scope=discoveryScope();discovery.notice='Preview session expired. Use a new local invite.';discoveryRender();}},Math.max(0,expiry-Date.now()));
   session.mockTimer?.unref?.();
  }
  const raw=await discoveryMockJson(await post('/v1/discovery',body,session.mockSession));
  const data=discoveryMockResponse(raw,body);if(!valid())return false;if(controller.signal.aborted)throw Error('unavailable');
  session.checkedAt=data.checkedAt;session.kind=kind;session.topic=topic;
  if(kind==='regions'){session.regions=data.items;session.notice=data.items.length?'Confirm the synthetic region.':'No synthetic matches.';}
  else{session.items=data.items;session.notice=data.items.length?'Synthetic results only. No real location, hours or address.':'No synthetic matches.';}return true;
 }catch(e){if(!valid())return false;session.items=[];session.regions=[];if(e.message==='invite'){if(session.mockTimer!==null)clearTimeout(session.mockTimer);session.mockTimer=null;session.mockSession='';session.mockExpiry=0;session.code='';}session.notice=e.message==='invite'?'Preview invite or session expired. Start a new preview.':e.message==='limit'?'Mock quota reached. Existing local tools are unchanged.':'Mock preview unavailable. Saved data is unchanged.';return false;}
 finally{clearTimeout(timer);if(serial===discoverySerial&&session===discovery){session.busy=false;session.controller=null;discoveryRender();}}
}
async function discoveryRequest(body,kind){
 if(discoveryMockOrigin())return discoveryMockRequest(body,kind);
 if(!discoveryAllowed()||!discoveryPayloadAllowed(body,kind)||!discoveryReadCode())return false;
 const origin=discoveryOrigin(),scope=discoveryScope(),topic=discoveryTopic(),workspace=state;
 if(discovery.scope!==scope){const code=discovery.code;resetDiscovery();discovery.code=code;discovery.scope=scope;}
 const serial=++discoverySerial,session=discovery;
 session.controller?.abort();const controller=new AbortController();session.controller=controller;session.busy=true;session.items=[];session.kind='';session.notice='Searching…';discoveryRender();
 const timer=setTimeout(()=>controller.abort(),12000);
 const valid=()=>serial===discoverySerial&&session===discovery&&workspace===state&&scope===discoveryScope()&&discoveryAllowed()&&origin===discoveryOrigin()&&topic===discoveryTopic();
 try{
  const response=await fetch(origin+'/v1/discovery',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+session.code},body:JSON.stringify(body),credentials:'omit',cache:'no-store',redirect:'error',signal:controller.signal,referrerPolicy:'no-referrer'});
  if(!response.ok){if(response.status===401){if(valid())session.code='';throw Error('invite');}throw Error(response.status===429?'limit':'unavailable');}
  const reader=response.body.getReader(),decoder=new TextDecoder();let total=0,raw='';
  for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>65536){await reader.cancel();throw Error('invalid response');}raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();
  const data=discoveryResponse(JSON.parse(raw));if(!valid())return false;if(kind==='details'&&(data.items.length>1||data.items.some(x=>x.id!==body.id)))throw Error('invalid response');session.checkedAt=data.checkedAt;session.kind=kind;session.topic=topic;
  if(kind==='regions'){session.regions=data.items;session.notice=data.items.length?'Confirm the matching city or locality.':'No matching city or area returned. Try a more specific location.';}
  else{session.items=data.items;session.notice=data.items.length?'Source-listed matches. Check suitability and current hours before visiting.':'No source-listed matches returned. Try another area or category.';}return true;
 }catch(e){if(!valid())return false;session.notice=e.message==='invite'?'Invite not authorised. Re-enter your code.':e.message==='limit'?'Live search limit reached. Try later; existing ideas remain available.':'Live discovery is unavailable. Your saved trip and curated ideas are unchanged.';return false;}
 finally{clearTimeout(timer);if(valid()){session.busy=false;session.controller=null;discoveryRender();}}
}
function discoveryFindRegions(){if(!discoveryAllowed()||!discoveryLabel()||discoveryLabel().length>120){alert('Choose or enter a city or locality first.');return false;}if(!discoveryReadCode())return false;discovery.region=null;discovery.regions=[];discovery.query='';void discoveryRequest({op:'regions',query:discoveryLabel()},'regions');return true;}
function discoverySelectRegion(value){if(!discoveryAllowed()||discovery.scope!==discoveryScope()||discovery.busy||!discoveryValidId(value))return false;const row=discovery.regions.find(x=>x.id===value);if(!row)return false;discovery.region=row;discovery.regions=[];discovery.items=[];discovery.query='';discovery.notice='Location selected. Find places for the selected category.';discoveryRender();return true;}
function discoveryFindPlaces(){if(!discoveryAllowed()||discovery.scope!==discoveryScope()||!discovery.region||discovery.busy)return false;const query=String(document.getElementById('discoveryName')?.value||'').trim();if(!discoveryText(query,120)){alert('Enter a place name of up to 120 characters.');return false;}discovery.query=query;void discoveryRequest({op:'places',regionId:discovery.region.id,topic:discoveryTopic(),query},'places');return true;}
function discoverySaveRegion(){if(journeyReadOnly())return false;
 if(Object.hasOwn(state.trip,'discoveryLocationRefs')){alert('Remove the existing provider references explicitly before saving a different provider.');return false;}
 if(!discoveryCanUse()||discovery.busy)return false;const existing=discoverySaved();if(existing?.regionId===discovery.region.id)return false;
 if(!confirm('Save the selected location reference for this trip? Previous accommodation and arrival references for a different area will be replaced. Trip name, dates and itinerary remain unchanged.'))return false;
 if(!commitRecordChange(()=>{state.trip.locationContext={provider:'google-maps',destination:state.trip.destination,regionId:discovery.region.id};}))return false;
 discovery.notice='Location reference saved for your trip.';discoveryRender();return true;
}
function discoverySaveAnchor(value){if(journeyReadOnly())return false;
 if(!discoveryCanUse()||discovery.busy||discovery.kind!=='places'||discovery.topic!==discoveryTopic()||!['stay','airport','station','bus'].includes(discovery.topic))return false;
 const row=discovery.items.find(x=>x.id===value);if(!row||row.status==='CLOSED_TEMPORARILY')return false;const existing=discoverySaved();
 if(!existing||existing.regionId!==discovery.region.id){alert('Save the selected city/area for My Trip first.');return false;}const stay=discovery.topic==='stay';
 if(!confirm('Use this selected '+(stay?'accommodation':'arrival location')+' for your trip? This replaces only that location reference; no booking is made.'))return false;
 if(!commitRecordChange(()=>{if(stay)state.trip.locationContext.accommodationId=row.id;else{state.trip.locationContext.arrivalId=row.id;state.trip.locationContext.arrivalType=discovery.topic;}}))return false;
 discovery.notice='Reference saved. Transfer distances and travel times will be added in PR-014C.';discoveryRender();return true;
}
function discoveryShowSaved(kind){if(discoveryMockOrigin()||!discoveryAllowed()||!['regionId','accommodationId','arrivalId'].includes(kind))return false;const value=discoverySaved()?.[kind];if(!discoveryValidId(value))return false;void discoveryRequest({op:'details',id:value},'details');return true;}
function discoveryClearSaved(){if(journeyReadOnly())return false;
 if(entryPending||demoMode||temporaryMode||storageReadFailed||accountBusy()||current!=='trip'||(!Object.hasOwn(state.trip,'locationContext')&&!Object.hasOwn(state.trip,'discoveryLocationRefs'))||!tripCanLeave())return false;
 if(!confirm('Remove the saved location references for this trip only? Your activities and other records stay.'))return false;
 if(!commitRecordChange(()=>{delete state.trip.locationContext;delete state.trip.discoveryLocationRefs;}))return false;go('trip',false,true,true);return true;
}
function discoveryPlanVisit(value){if(journeyReadOnly())return false;
 if(!discoveryCanUse()||discovery.busy||discovery.kind!=='places'||discovery.topic!==discoveryTopic()||['stay','airport','station','bus','essentials'].includes(discovery.topic))return false;
 const row=discovery.items.find(x=>x.id===value);if(!row||row.status==='CLOSED_TEMPORARILY')return false;
 const title=prompt('Enter your own activity name for this place (no confirmed booking).');if(!discoveryText(title,200)||!title.trim())return false;
 const duration=Number(prompt('Your estimated visit duration in minutes (15–600):'));if(!Number.isInteger(duration)||duration<15||duration>600)return false;
 if(state.activities.some(a=>{const ref=discoveryPlaceReference(a);return ref?.provider==='google-maps'&&ref.id===row.id;})){alert('This location is already in your trip. Edit its existing activity instead.');return false;}
 const category=interestOptions.some(x=>x[0]===discovery.topic)?discovery.topic:'nature';
 if(!commitRecordChange(()=>{state.activities.push({id:id('act'),title:title.trim(),discoveryPlaceId:row.id,dayDate:'',startTime:'',durationMinutes:duration,category,timing:'Time not set · '+category,status:'Planned'});}))return false;
 rememberDay(dateRange().length?'__unassigned__':'');tripView='day';tripNotice='Visit added without a date or time. Choose a day and check real opening hours before visiting.';go('trip',false,true,true);return true;
}
function discoveryMockDetails(value){if(!discoveryMockOrigin()||!discoveryAllowed()||discovery.busy||!discovery.items.some(x=>x.id===value))return false;void discoveryRequest({op:'details',id:value},'details');return true;}
function discoveryMockContent(){
 const d=discovery.scope===discoveryScope()&&(!discovery.mockSession||discovery.mockExpiry>Date.now())?discovery:freshDiscovery(),topic=discoveryTopic(),disabled=d.busy?'disabled':'';
 return '<p class="callout">LOCAL MOCK PREVIEW · Synthetic test data — not Mappls results. Choose Pune, Goa or Jaipur. No data from this preview can be added to a trip. Never enter personal information or API credentials.</p>'+
 (!d.mockSession||d.mockExpiry<=Date.now()?'<label for="discoveryInvite">Local synthetic invite</label><input class="field" type="password" id="discoveryInvite" maxlength="64" autocomplete="off">':'<button class="btn" data-action="discoveryDisconnect">End mock session</button>')+
 '<div class="row"><button class="btn primary" data-action="discoveryFindRegions" '+disabled+'>Find city or area</button></div>'+
 (d.regions.length?'<div class="card">'+d.regions.map(r=>'<button class="btn" data-action="discoverySelectRegion" data-arg="'+esc(r.id)+'">'+esc(r.name)+'</button>').join('')+'</div>':'')+
 (d.region?'<div class="card"><h4>'+esc(d.region.name)+'</h4><h4>'+esc(DISCOVERY_TOPICS[topic])+'</h4><label for="discoveryName">Optional synthetic name</label><input class="field" id="discoveryName" maxlength="40" value="'+esc(d.query)+'" placeholder="e.g. mock"><button class="btn primary" data-action="discoveryFindPlaces" '+disabled+'>Find matching places</button></div>':'')+
 (d.notice?'<p class="muted" role="status">'+esc(d.notice)+'</p>':'')+(d.items.length?'<div class="card"><h4>Synthetic location results</h4>'+d.items.map(r=>'<article class="card"><h4>'+esc(r.name)+'</h4><p>'+esc(r.address||'Address unavailable')+'</p><p class="muted">Operating status unknown · synthetic fixture</p>'+(d.kind==='places'?'<button class="btn" data-action="discoveryMockDetails" data-arg="'+esc(r.id)+'" '+disabled+'>View synthetic details</button>':'')+'</article>').join('')+'<p class="muted">Synthetic test data — not Mappls results · retrieved '+esc(d.checkedAt)+'</p></div>':'');
}
function discoveryContent(){
 if(demoMode||temporaryMode)return '<p class="muted">Live discovery is paused in sample and temporary sessions.</p>';
 if(discoveryMockOrigin())return discoveryMockContent();
 if(!discoveryOrigin())return '<p class="muted">Live destination lookup is not connected yet. Existing guide and general activity ideas remain available. No search data leaves this device.</p>';
 const d=discovery.scope===discoveryScope()?discovery:freshDiscovery(),saved=discoverySaved(),topic=discoveryTopic(),matched=discoveryTripMatch()&&!journeyReadOnly();
 const attrs='<p class="muted"><span translate="no" style="white-space:nowrap">Google Maps</span> · provider-supplied results, not independently verified'+(d.checkedAt?' · retrieved '+esc(d.checkedAt):'')+'.</p>';
 const status=d.notice?'<p class="muted" role="status">'+esc(d.notice)+'</p>':'';
 const disabled=d.busy?'disabled':'';
 return '<p class="muted">Search the selected city or area using the selected category. Only your search term, category and selected place reference go to the connected search service. Do not enter personal booking or payment details. No GPS tracking.</p>'+
 (!d.code?'<label for="discoveryInvite">Pilot invite code (not an API key)</label><input class="field" type="password" id="discoveryInvite" maxlength="128" autocomplete="off">':'<button class="btn" data-action="discoveryDisconnect">End live search session</button>')+
 '<div class="row"><button class="btn primary" data-action="discoveryFindRegions" '+disabled+'>Find city or area</button></div>'+
 (d.regions.length?'<div class="card">'+d.regions.map(r=>'<button class="btn" data-action="discoverySelectRegion" data-arg="'+esc(r.id)+'">'+esc(r.name)+'</button>').join('')+attrs+'</div>':'')+
 (d.region?'<div class="card"><h4>'+esc(d.region.name)+'</h4>'+attrs+(matched?'<button class="btn" data-action="discoverySaveRegion" '+(saved?.regionId===d.region.id||d.busy?'disabled':'')+'>'+(saved?.regionId===d.region.id?'Location saved':'Save location to My Trip')+'</button>':'<p class="muted">Browsing only. Choose My trip or match the saved destination before adding references.</p>')+
 '<h4>'+esc(DISCOVERY_TOPICS[topic])+'</h4><label for="discoveryName">Optional place name</label><input class="field" id="discoveryName" maxlength="120" value="'+esc(d.query)+'" placeholder="e.g. restaurant or hotel name"><button class="btn primary" data-action="discoveryFindPlaces" '+disabled+'>Find matching places</button></div>':'')+
 (saved?'<div class="row"><button class="btn" data-action="discoveryShowSaved" data-arg="regionId" '+disabled+'>View saved city</button>'+(saved.accommodationId?'<button class="btn" data-action="discoveryShowSaved" data-arg="accommodationId" '+disabled+'>View saved accommodation</button>':'')+(saved.arrivalId?'<button class="btn" data-action="discoveryShowSaved" data-arg="arrivalId" '+disabled+'>View saved arrival</button>':'')+'</div>':'')+status+
 (d.items.length?'<div class="card"><h4>Live location results</h4>'+d.items.map(r=>'<article class="card"><h4>'+esc(r.name)+'</h4><p>'+esc(r.address||'Address unavailable')+'</p><p class="muted">'+esc(r.status==='OPERATIONAL'?'Listed as operational; hours not checked':r.status==='CLOSED_TEMPORARILY'?'Listed as temporarily closed':'Operating status unavailable')+'</p>'+(d.kind==='places'&&d.region&&matched&&r.status!=='CLOSED_TEMPORARILY'?['stay','airport','station','bus'].includes(d.topic)?'<button class="btn" data-action="discoverySaveAnchor" data-arg="'+esc(r.id)+'">'+(d.topic==='stay'?'Use as accommodation':'Use as arrival')+'</button>':d.topic==='essentials'?'':'<button class="btn" data-action="discoveryPlanVisit" data-arg="'+esc(r.id)+'">Plan this visit</button>':'')+'</article>').join('')+attrs+'</div>':'');
}
function discoveryPanel(){return '<details class="card" '+(discovery.scope===discoveryScope()&&(discovery.code||discovery.mockSession)?'open':'')+'><summary>Live destination discovery</summary><div id="discoveryPanel">'+discoveryContent()+'</div></details>';}
function discoveryTripPanel(){if(journeyReadOnly()){const t=state.trip;return validDiscoveryLocationRefs(t.discoveryLocationRefs)||Object.hasOwn(t,'locationContext')?'<details class="card"><summary>Saved location references</summary><p class="muted">Provider references retained with this journey. Browse locations in Explore; past-trip references cannot be changed through planning actions.</p></details>':'';}if(validDiscoveryLocationRefs(state.trip.discoveryLocationRefs)){const v=discoveryLocationReferences(state.trip);return '<details class="card"><summary>Saved location references</summary><p class="muted">'+esc(v.region.provider)+' · provider references retained; lookup is not enabled. No provider fields or estimates are saved here.</p><button class="btn" data-action="discoveryClearSaved">Remove location references</button></details>';}const saved=discoverySaved();if(!Object.hasOwn(state.trip,'locationContext'))return '';return '<details class="card"><summary>Live location references</summary>'+(saved?'<p>Selected area · '+(saved.accommodationId?'Accommodation selected':'Accommodation not selected')+' · '+(saved.arrivalId?'Arrival selected':'Arrival not selected')+'</p><p class="muted">Only provider IDs are saved. View fresh details in Explore when connected. Distances and travel times are not yet calculated.</p>':'<p class="muted">These references belong to a previous destination. Select the new city before using them.</p>')+'<div class="row"><button class="btn" data-action="go" data-arg="explore">Explore locations</button><button class="btn" data-action="discoveryClearSaved">Remove location references</button></div></details>';}

/* PR-014D: local, explainable ranking. No venue assertions or provider calls.
   Exact repeats are lower priority, not hidden. Completion is not enjoyment. */
function discoverySameTrip(region){
 return exploreRegion==='auto'||(exploreRegion==='custom'&&!!journeyNorm(exploreDestination)&&journeyNorm(exploreDestination)===journeyNorm(state.trip.destination))||(exploreRegion!=='custom'&&!!region&&region===destinationRegion());
}
function discoveryRepeat(p,region){
 const g=guideForIndex(p.key),same=discoverySameTrip(region);
 const matches=a=>g?activityGuide(a)?.key===g.key:journeyNorm(a.title)===journeyNorm(p.name);
 if(same&&state.activities.some(a=>['Planned','Completed'].includes(a.status)&&matches(a)))return 'Already in this trip';
 // Specific, stable catalogue IDs only; generic completed categories are not repeat visits.
 if(g&&personalisationEnabled()&&visitedGuideKeys().has(g.key))return 'Previously recorded as visited';
 return '';
}
function discoveryPersonalRank(p,region){
 const fit=dnaFit(p),g=guideForIndex(p.key),learn=learningFit(p,g?.key),repeat=discoveryRepeat(p,region);
 const interest=chosenInterests().includes(p.interest);
 const approved=personalisationEnabled()&&memoryTags().has(p.interest);
 const score=(interest?3:0)+(state.trip.travellerType==='family'&&p.family?1:0)+(state.trip.travellerType==='solo'&&p.solo?1:0)+(state.trip.pace==='relaxed'&&p.duration<=120?1:0)+fit.boost+(learn?.boost||0)+(approved?3:0);
 const notes=[...String(p.reason||'').split(' · '),interest?'Matches your selected interests':null,...fit.reasons,...fit.limits,...fit.checks,learn?.reason,approved?'Matches an approved positive travel memory':null,repeat?repeat+'; still available if you want to revisit':null];
 return {...p,dnaFit:fit,learningFit:learn,repeat,score,reason:[...new Set(notes.filter(Boolean))].join(' · ')};
}
function discoveryPracticalMarkup(region){
 if(!discoverySameTrip(region))return '';
 const v=journeyCurrent(),d=effectiveDna(),items=[];
 if(v?.arrivalType)items.push('Confirm onward transport from your '+(v.arrivalType==='airport'?'airport':v.arrivalType==='station'?'railway station':v.arrivalType==='bus'?'bus arrival point':'arrival point')+'.');
 if(v?.stayArea)items.push('Check groceries, meals and transport around '+v.stayArea+'.');
 else items.push('Add your stay locality in My Trip to plan nearby essentials.');
 if(d.diet&&d.diet!=='unrestricted')items.push('Confirm '+DNA_FIELDS.diet.choices[d.diet]+' availability and preparation directly.');
 if(d.access==='stepfree'||d.walking==='low')items.push('Confirm walking distance, access and rest stops before visiting.');
 if(d.cost||state.trip.budgetRange)items.push('Check actual prices against your trip budget.');
 if(d.visit||d.daily)items.push('Allow time for travel and rest in addition to estimated activities.');
 return '<details class="card"><summary>Practical checks for this trip</summary><ul>'+items.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul><p class="muted">Planning reminders, not verified local businesses, opening hours, costs or route estimates.</p><button class="btn" data-action="go" data-arg="dna">Edit Travel DNA</button></details>';
}
function pageExplore(){
 if(selectedGuideKey&&guideByKey(selectedGuideKey))return pageDestinationGuide(guideByKey(selectedGuideKey));
 const region=exploredRegion(), matched=region===destinationRegion()&&!!region, locality=journeyExploreArea();
 const recs=recommendPlaces(), filters=[['all','All'],...interestOptions,['walking','Walking'],...(discoveryOrigin()&&!demoMode&&!temporaryMode?Object.entries(DISCOVERY_TOPICS).filter(([k])=>['stay','airport','station','bus','essentials'].includes(k)):[])];
 const matches=p=>exploreFilter==='all'||p.interest===exploreFilter||(exploreFilter==='walking'&&p.name==='Local culture walk');
 const guides=guideCatalog.filter(g=>guideRegion(g)===region).map(g=>{const p=placeSeed[g.index],rank=matched?recs.find(r=>r.key===g.index):null;return {...p,key:g.index,reason:[journeyGuideMatch(g,locality,region)?'Catalogue locality matches your stay area':null,rank?.reason||'Browse this local guide; verify suitability.'].filter(Boolean).join(' · '),learningFit:rank?.learningFit,dnaFit:rank?.dnaFit||dnaFit(p),score:rank?.score||0};});
 const choices=[...guides,...placeSeed.map((p,key)=>recs.find(r=>r.key===key)||{...p,key,score:0,reason:'General planning idea'}).filter(p=>!guideForIndex(p.key))].filter(matches).map(p=>discoveryPersonalRank(p,region)).sort((a,b)=>(region&&exploreRegion!=='auto'&&!matched?Number(!!guideForIndex(b.key))-Number(!!guideForIndex(a.key)):0)||Number(!!a.dnaFit?.limits.length)-Number(!!b.dnaFit?.limits.length)||learningCompare(a,b)||Number(!!a.repeat)-Number(!!b.repeat)||Number(journeyGuideMatch(guideForIndex(b.key),locality,region))-Number(journeyGuideMatch(guideForIndex(a.key),locality,region))||b.score-a.score);
 const label=exploreRegion==='custom'?exploreDestination:region?GUIDE_REGIONS[region].label:state.trip.destination||'your destination';
 return `<section class="panel"><h2>Explore ${esc(label)}</h2><p class="muted">Discover worthwhile places, read their stories and plan your visit. ${exploreRegion==='auto'?(region?esc(guideContextDescription()):(state.trip.destination?'No single supported destination matched this trip.':'Choose a destination. No curated guides are available for this selection.')):'Browsing does not change your saved trip.'}</p>${tripHasContent(state.trip,state.activities)?'<section class="card readiness-summary"><div class="row ux-wrap"><div><h3>Current-trip essentials</h3><small>'+esc(readyDestination(state.trip)||'Destination not set')+' · public references and checks</small></div>'+readyButton('readyOpen','View essentials','essentials')+'</div></section>':''}<div class="view-tabs" data-tour="explore-nav"><button class="filter-btn ${exploreList==='ideas'?'active':''}" aria-pressed="${exploreList==='ideas'}" data-action="setExploreList" data-arg="ideas">Discover</button><button class="filter-btn ${exploreList==='saved'?'active':''}" aria-pressed="${exploreList==='saved'}" data-action="setExploreList" data-arg="saved">Saved places (${state.savedPlaces.length})</button></div><div ${exploreList==='ideas'?'':'hidden'}><div class="card hero"><div class="row"><div><h3>Your travel style</h3><div class="muted">${esc(state.trip.travellerType||'family')} · ${esc(state.trip.pace||'balanced')} pace · ${chosenInterests().length} interests</div></div><button class="btn" data-action="setupTrip">Edit preferences</button></div></div>
 ${dnaEntryCard()}<div class="card"><form data-submit="searchExploreDestination"><label for="exploreDestination"><b>Destination</b></label><div class="row"><input class="field" id="exploreDestination" maxlength="120" value="${esc(exploreRegion==='custom'?exploreDestination:region?GUIDE_REGIONS[region].label:state.trip.destination||'')}" placeholder="Enter any city or area" required><button class="btn primary" type="submit">Explore</button></div></form><div class="filter-row category-chips">${[['auto','My trip'],...(showSampleChoices()||demoMode?Object.entries(GUIDE_REGIONS).map(([k,v])=>[k,v.label]):[])].map(([key,name])=>`<button class="filter-btn ${exploreRegion===key?'active':''}" aria-pressed="${exploreRegion===key}" data-action="selectExploreRegion" data-arg="${key}">${esc(name)}</button>`).join('')}</div><p class="muted">Explore any destination without changing your trip. Live lookup requires a configured, invited pilot session.</p></div>
 ${uxExploreFilters(filters)}${discoveryPanel()}${journeyExploreHint(locality,region)}${discoveryPracticalMarkup(region)}<div class="row"><h3>Recommended activity ideas</h3><span class="tag">${choices.length} idea${choices.length===1?'':'s'}</span></div><p class="muted">${guides.some(matches)?'Local guides and general planning ideas.':'No curated local guides for this selection yet. General planning ideas are not verified local experiences.'}</p>
 <div class="recommend-grid">${choices.slice(0,exploreLimit).map(p=>guideForIndex(p.key)?guideCard({...guideForIndex(p.key),reason:p.reason,dnaFit:p.dnaFit}):`<article class="recommend-card"><div class="recommend-visual ${esc(p.interest)}" aria-hidden="true">${p.icon}</div><div class="recommend-body"><span class="muted">${esc(p.category)} · approx. ${p.duration} min</span><h3>${esc(p.name)}</h3><p class="muted">${esc(p.reason)} · General activity, not a specific venue.${locality?' Consider options in '+esc(locality)+'; proximity not checked.':''}</p>${p.dnaFit?dnaBadge(p.dnaFit):''}<div class="recommend-actions">${journeyReadOnly()?'':'<button class="btn primary" data-action="addRecommendation" data-arg="'+p.key+'">Add to trip</button>'}<button class="btn" data-action="savePlace" data-arg="${p.key}" ${state.savedPlaces.some(x=>x.name===p.name)?'disabled':''}>${state.savedPlaces.some(x=>x.name===p.name)?'Saved ✓':'♡ Save'}</button></div>${learningPanel(p,p.reason)}</div></article>`).join('')||'<p class="muted">No matching ideas. Try another category.</p>'}</div>${choices.length>exploreLimit?'<button class="btn" data-action="moreExplore">Show more ideas</button>':''}</div>
 <section ${exploreList==='saved'?'':'hidden'} class="saved-list"><h3>Your saved places (${state.savedPlaces.length})</h3>${state.savedPlaces.length?state.savedPlaces.map(p=>{const g=guideCatalog.find(g=>g.name===p.name);return `<div class="place"><span>${esc(p.name)}</span><div class="row">${g?`<button class="btn" data-action="openGuide" data-arg="${g.key}">View guide</button>`:''}<button class="btn" data-action="removePlaceByIndex" data-arg="${state.savedPlaces.indexOf(p)}">Remove</button></div></div>`;}).join(''):'<p class="muted">Save a place to find it again later.</p>'}</section><p class="footer">Curated facts and regional suggestions; no live routes, opening hours or amenities checked.</p></section>`;
}
function assistantResponse(question) {
  const q=String(question||'').toLowerCase().trim();
  if(q===COMPANION_PROMPTS.focus.toLowerCase()||/^what should i (do|focus on) (today|next)\??$/.test(q))return companionFocusAnswer();
  if(q===COMPANION_PROMPTS.commitments.toLowerCase()||/^how do my priorities fit (around|with|into) (my|this) trip\??$/.test(q))return companionCommitmentAnswer();
  const trip=state.trip;
  const activities=state.activities||[];
  const pending=activities.filter(a=>a.status==='Planned');
  if(/\b(budget|spend|spent|expenses?|costs?|reserve|afford|balance)\b/.test(q)&&!/alternative|rain|weather|cancel|closed|change|delay|late/.test(q))return companionBudgetText();
  const approved=personalisationEnabled()?(state.memories||[]).filter(m=>m.approved===true&&(!m.learning||learningEligible(m))):[];
  if(/\b(distance|transfer|route|how far|travel time|journey time|eta)\b/.test(q)&&/\b(hotel|accommodation|stay|airport|station|arrival|bus terminal)\b/.test(q)){
    const v=journeyCurrent();return v?'For your saved arrival-to-accommodation leg in '+v.destination+': '+(v.arrivalName||'Arrival not entered')+' to '+(v.stayName||'Accommodation not entered')+'. '+journeyTransferText(v)+' For a different route or a hotel-to-visit journey, distance and time are unknown. Open My Trip → Trip settings → Journey locations to review your details.':'Open My Trip → Trip settings → Journey locations to enter your arrival and accommodation. I cannot calculate live distances or travel times without a connected route provider.';
  }
  if(/itinerary|schedule|plan|day/.test(q) && !/alternative|rain|weather|cancel|closed|change|delay|late|memory|memories|remember|learn/.test(q)) {
    const days=dateRange();
    const chronology=companionChronology(),next=chronology.upcoming[0];
    return `I can help review your ${trip.destination||'trip'} plan. You currently have ${activities.length} activities, with ${pending.length} still planned across ${days.length||'your configured'} travel days. ${next?'One upcoming item is “'+next.title+'”'+' on '+next.dayDate+' at '+next.startTime+'. ':''}${chronology.elapsed.length?chronology.elapsed.length+' elapsed planned item(s) need status review. ':''}${chronology.untimed.length+chronology.unassigned.length?chronology.untimed.length+' untimed and '+chronology.unassigned.length+' unassigned item(s) need review. ':''}${chronology.inactive.length?'Trip dates or lifecycle do not support upcoming activity guidance. ':''}Open My Trip to review timings and use the feasibility notes before confirming the schedule.${hasDna()?' Travel DNA is active: I check declared time limits and gaps using estimates; actual travel time and access remain unverified.':''}`;
  }
  if(/alternative|rain|weather|cancel|closed|change|delay|late/.test(q)) {
    return `If a plan changes, first protect any fixed commitments and move flexible activities around them. For your ${trip.pace||'balanced'} pace, consider keeping a buffer between activities. Open Plan B to compare estimated alternatives for a selected activity, or fill an open slot. I don't have live weather, traffic, venue availability or opening-hour data in this prototype, so please verify conditions before changing plans.`;
  }
  if(/family|child|kids|senior|slow|rest/.test(q)) {
    const memory=approved.length?` One approved travel memory to consider: “${approved[0].learning?learningText(approved[0].learning):approved[0].text}”`:personalisationEnabled()?' You can approve useful lessons in My travel preferences.':' History personalisation is off; current trip details are still used.';
    return `For a ${trip.travellerType==='solo'?'solo':'family'} trip, avoid stacking too many activities and leave time for meals, rest and unexpected delays. Your current pace is ${trip.pace||'balanced'}.${memory}`;
  }
  if(/recommend|explore|food|activity|place|visit/.test(q) && !/memory|memories|remember|learn/.test(q)) {
    return `Your current interests are ${(trip.interests||[]).join(', ')||'not yet selected'}. I can show sample ideas matched to these preferences. Choose Explore to review them and add suitable activities to your itinerary. Our North Goa, Jaipur and Lonavala-region catalogues include source-backed destination guides; generic activities and live availability remain unverified. Explore uses explicit preferences, checks time and comfort, and lowers the priority of exact repeats. Food preferences are reminders to confirm with the venue, not verified dietary matches.${hasDna()?' Travel DNA also ranks matching experiences and flags activities outside your chosen time limits.':''}`;
  }
  if(/memory|memories|remember|previous|last trip|learn/.test(q)) {
    if(!personalisationEnabled())return 'History personalisation is off. Your saved history and approvals are preserved. Explicit this-trip choices still apply. Enable it in Privacy & Security to use future preferences and past visits.';
    return approved.length?`You have ${approved.length} approved travel ${approved.length===1?'memory':'memories'}. The first is: “${approved[0].learning?learningText(approved[0].learning):approved[0].text}” You can review or revoke approvals in Travel Memory.`:'There are no approved travel memories yet. After a trip, add a lesson in Trip Retrospective and approve it in Travel Memory when you want it used in future suggestions.';
  }
  return `I’m looking at your ${trip.destination||'current'} trip context. I can help you review the itinerary, think through alternatives, explore activity ideas or use approved travel memories when history personalisation is enabled. Tell me what you would like to change. Remember, this prototype uses local sample logic and does not connect to live travel services.`;
}
function pageHelp() {
  const history = state.issues.slice().reverse().map(x=>`<div class="step"><b>${esc(x.category)}</b> · ${esc(x.status)}<div class="muted" style="font-size:12px">${esc(x.createdAt)}${x.notes ? ' · '+esc(x.notes) : ''}</div></div>`).join('');
  const messages = assistantMessages.map(m=>`<div class="step message-bubble ${m.role==='user'?'user-message':'assistant-message'}" style="border:0;padding:10px 12px;margin:8px 0;border-radius:13px;max-width:92%;${m.role==='user'?'margin-left:auto':'margin-right:auto'}"><div style="font-size:10px;font-weight:800;letter-spacing:.08em;color:#176b87;margin-bottom:4px">${m.role==='user'?'YOU':'TRAVEL COMPANION'}</div><div>${esc(m.text)}</div></div>`).join('');
  return `<section class="panel" data-tour="ask-start"><div class="row" style="align-items:flex-start;flex-wrap:wrap"><div><h2>Ask Companion ✦</h2><p class="muted">A trip-aware place to think through plans, changes and travel questions.</p></div><span class="tag">Prototype assistant</span></div>
  ${companionHelpCard()}
  <details class="card assistant-context" style="margin:14px 0"><summary>Trip context and progress</summary><div class="row"><div><div class="eyebrow">ACTIVE TRIP CONTEXT</div><h3 style="margin:4px 0">${esc(state.trip.name||'Your trip')}</h3><div class="muted" style="font-size:13px">${esc(state.trip.destination||'Destination not set')} · ${esc(state.trip.dates||'Dates to be planned')} · ${esc(state.trip.type||'Family trip')}</div></div><div class="big">🧭</div></div><div class="grid" style="margin-top:12px"><div><b>${state.activities.length}</b><div class="muted" style="font-size:11px">Total activities</div></div><div><b>${state.activities.filter(a=>a.status==='Completed').length}</b><div class="muted" style="font-size:11px">Completed</div></div></div></details>
  <div class="row" style="margin:12px 0 8px"><b>What can I help you with?</b><span class="muted" style="font-size:11px">Choose a prompt</span></div>
  <div class="grid" style="gap:8px"><button class="btn" style="text-align:left" data-action="quickAssistant" data-arg="Review my itinerary and tell me what to watch for.">🗓️ Review my itinerary</button><button class="btn" style="text-align:left" data-action="quickAssistant" data-arg="Suggest alternatives if an activity changes.">🔄 Suggest alternatives</button><button class="btn" style="text-align:left" data-action="quickAssistant" data-arg="Recommend activities based on my interests.">✨ Recommend activities</button><button class="btn" style="text-align:left" data-action="quickAssistant" data-arg="Use my approved travel memories.">♡ Use my travel memories</button></div>
  ${journeyReadOnly()?'':'<div class="planb-entry"><div><b>Plan B · Compare alternatives</b><small>Choose an affected activity or open slot and a reason.</small></div><button class="btn" data-action="openPlanB">Open Plan B</button></div>'}<div class="card" style="margin-top:14px;padding:12px"><div id="assistantMessages" style="max-height:360px;overflow:auto"><div class="step message-bubble assistant-message" style="border:0;padding:10px 12px;border-radius:13px"><div style="font-size:10px;font-weight:800;letter-spacing:.08em;color:#176b87;margin-bottom:4px">TRAVEL COMPANION</div>Hello! I can use your current trip details, planned activities and, when enabled, approved travel memories to help you think through your plans. What would you like help with?</div>${messages}</div><form data-submit="sendAssistantMessage" style="margin-top:10px"><label for="assistantInput" class="muted" style="font-size:12px">Ask about your trip</label><div class="row" style="align-items:stretch"><input class="field" style="margin:5px 0;flex:1;min-width:0" id="assistantInput" placeholder="e.g. Is my itinerary too packed?"><button class="btn primary" type="submit">Send</button></div></form><div class="muted" style="font-size:11px">Prototype responses use local rules and your saved trip context. No live AI, web search, bookings or emergency monitoring.</div></div>
  <details class="card"><summary>Change plans or record a travel problem</summary><div class="row" style="margin:16px 0 8px"><b>Quick actions</b></div><div class="grid"><button class="card" style="text-align:left;cursor:pointer" data-action="go" data-arg="trip"><div class="big">🧳</div><b>Modify itinerary</b><div class="muted" style="font-size:12px">Edit activities and timings</div></button><button class="card" style="text-align:left;cursor:pointer" data-action="go" data-arg="explore"><div class="big">📍</div><b>Explore ideas</b><div class="muted" style="font-size:12px">Browse sample recommendations</div></button></div>
  <div class="divider" style="margin:18px 0;border-top:1px solid #dce5e2"></div><div class="eyebrow">TRAVEL ISSUE SUPPORT</div><h3 style="margin-top:5px">Need help with a specific problem?</h3><p class="muted" style="font-size:13px">Record a sample issue and its outcome.</p><div class="grid">${[['🚕','Transport delay'],['🏨','Hotel or booking issue'],['🧳','Lost item'],['🗣️','Language barrier']].map(x=>`<button class="card" style="text-align:left;cursor:pointer" data-action="showIssue" data-arg="${x[1]}"><div class="big">${x[0]}</div><b>${x[1]}</b></button>`).join('')}</div><div id="issueResult" style="margin-top:14px">${issue?issueMarkup():''}</div>${disclosure('help:issues','Issue history ('+state.issues.length+')',history||'<p class="muted">No issues recorded yet.</p>',false,'issue-history','Previous problems and outcomes')}</details><div class="callout" style="margin-top:14px;font-size:13px">For emergencies or immediate danger, contact local emergency services. This assistant is not an emergency service and does not verify live travel conditions.</div></section>`;
}
function issueMarkup() {
  return `<div class="card"><b>Suggested steps for: ${esc(issue)}</b><div class="step">1. Confirm the latest status with the service provider or an official source.</div><div class="step">2. Keep your booking reference, contact details and trip information ready.</div><div class="step">3. Compare safe alternatives before changing your plan.</div><div class="step">4. Record what happened and whether the issue was resolved.</div><label><b>Notes (optional)</b><textarea class="field" id="issueNotes" placeholder="Add a short note about this issue..."></textarea></label><button class="btn primary" data-action="recordIssue" data-arg="Resolved">Resolved</button> <button class="btn" data-action="recordIssue" data-arg="Partially resolved">Partially resolved</button> <button class="btn" data-action="recordIssue" data-arg="Unresolved">Unresolved</button><p class="muted" style="font-size:12px;margin-top:10px">Sample guidance only. This prototype does not contact providers or verify live information.</p></div>`;
}
/* PR-009: data-entry lifecycle. Saved records and unsaved form values are separate. */
const feedbackOptions={
 traveller:['Family traveller','Solo traveller','Senior traveller','Business traveller','Student / group traveller','Other'],
 feature:['Trip planning and itinerary','Map and place discovery','Travel problem-solving assistant','Activity tracking','Trip retrospective and travel memory','Meeting other travellers / community'],
 category:['User experience','Trip planning','Recommendations','Smart assistant','Activity tracking','Retrospective and travel memory','Other'],
 use:['Definitely','Maybe','Probably not']
};
const recordFields={feedback:{rating:'fbRating',category:'fbCategory',traveller:'fbTraveller',feature:'fbFeature',missing:'fbMissing',use:'fbUse',other:'fbOther'},review:{tripId:'retroTrip',rating:'retroRating',wentWell:'wentWell',improve:'improve',lesson:'lesson'}};
const forms={feedback:{edit:null,notice:''},review:{edit:null,notice:''}};
const recordErrorField={feedback:null,review:null};
const listFor=kind=>kind==='feedback'?'feedback':'retrospectives';
const blankRecord=kind=>Object.fromEntries(Object.keys(recordFields[kind]).map(k=>[k,'']));
function legacyRating(value){return ({'😕':'2','🙂':'3','😍':'5'})[value]||(/^[1-5]$/.test(String(value))?String(value):'');}
function ratingText(value){const r=String(value??'');return /^[1-5]$/.test(r)?r+'/5':r||'Not recorded';}
function tripChoices(){
 const all=[state.trip,...state.tripArchive.map(a=>a.trip)].filter(t=>t&&t.id);
 return all.filter((t,i)=>all.findIndex(x=>x.id===t.id)===i);
}
function tripLabel(tripId){const t=tripChoices().find(t=>t.id===tripId);return t?t.name||'Unnamed trip':'Older trip (not in archive)';}
function recordValue(kind){
 const edit=forms[kind].edit;
 const record=edit===null?null:state[listFor(kind)][edit];
 const values=blankRecord(kind);
 if(record)for(const k of Object.keys(values))values[k]=String(record[k]??'');
 if(kind==='review')values.rating=legacyRating(values.rating);
 return values;
}
function formValues(kind){
 const values=blankRecord(kind);
 for(const [key,element] of Object.entries(recordFields[kind]))values[key]=String(document.getElementById(element)?.value??'');
 return values;
}
function formDirty(kind){return JSON.stringify(formValues(kind))!==JSON.stringify(recordValue(kind));}
function activeRecordForm(){return ['feedback','review'].includes(current)?current:null;}
function canDiscard(kind){return !formDirty(kind)||confirm('Discard unsaved changes? Saved records and travel memories will not be affected.');}
function resetRecordForm(kind){if(!canDiscard(kind))return;forms[kind]={edit:null,notice:''};renderRecordPage(kind);}
function editRecord(kind,index){if(!state[listFor(kind)][index]||!canDiscard(kind))return;forms[kind]={edit:index,notice:''};renderRecordPage(kind);}
function renderRecordPage(kind){recordErrorField[kind]=null;if(kind==='review'){reviewStep=0;uxReviewQuick=false;}else feedbackStep=0;recordTabs[kind]=forms[kind].notice==='Record deleted.'?'history':'form';go(kind,false,true,true);}
function showRecordMessage(kind,message,error=false){
 const el=document.getElementById(kind+'Message');
 if(el){el.textContent=message;el.hidden=!message;el.classList.toggle('record-error',error);el.setAttribute('role',error?'alert':'status');if(error&&el.focus)el.focus();}
}
function clearFieldErrors(kind){recordErrorField[kind]=null;for(const elId of Object.values(recordFields[kind])){const el=document.getElementById(elId);el?.removeAttribute?.('aria-invalid');}}
function fieldError(kind,key,message){recordErrorField[kind]=key;if(kind==='review')setReviewStep(['tripId','rating'].includes(key)?0:['wentWell','improve'].includes(key)?1:2);else setFeedbackStep(['rating','category','traveller','feature'].includes(key)?0:1);const el=document.getElementById(recordFields[kind][key]);el?.setAttribute?.('aria-invalid','true');showRecordMessage(kind,message,true);el?.focus?.();return false;}
function optionMarkup(options,value){return '<option value="">Choose one</option>'+options.map(o=>{const item=Array.isArray(o)?o:[o,o];return '<option value="'+esc(item[0])+'" '+(String(item[0])===value?'selected':'')+'>'+esc(item[1])+'</option>';}).join('');}
function feedbackSelect(k,label,v){return '<label for="'+recordFields.feedback[k]+'">'+esc(label)+' *</label><select class="field" id="'+recordFields.feedback[k]+'" required>'+optionMarkup(feedbackOptions[k],v[k])+'</select>';}
function ratingMarkup(kind,v){
 const name=recordFields[kind].rating;
 return '<label for="'+name+'">Overall experience *</label><select class="field" id="'+name+'" required>'+optionMarkup([['1','1 — Very poor'],['2','2 — Poor'],['3','3 — Okay'],['4','4 — Good'],['5','5 — Excellent']],v.rating)+'</select>';
}
function textareaMarkup(kind,key,label,value,limit,placeholder,required=false){
 const name=recordFields[kind][key];
 return '<label for="'+name+'">'+esc(label)+(required?' *':'')+'</label><textarea class="field" id="'+name+'" maxlength="'+limit+'" '+(required?'required':'')+' placeholder="'+esc(placeholder)+'">'+esc(value)+'</textarea>';
}
function recordActions(kind){
 const edit=forms[kind].edit!==null;
 return '<div class="record-actions"><button class="btn primary" type="submit">'+(edit?'Save changes':kind==='review'?'Save trip review':demoMode||temporaryMode||inAccountMode()?'Save feedback to session':'Save feedback on this device')+'</button></div>';
}
const recordTabs={review:'form',feedback:'form'};
let reviewStep=0,feedbackStep=0;
function setFeedbackStep(n){if(![0,1].includes(n))return;feedbackStep=n;for(let i=0;i<2;i++){const el=document.getElementById('feedbackStep'+i);if(el)el.hidden=i!==n;}const label=document.getElementById('feedbackStepLabel');if(label)label.textContent='Step '+(n+1)+' of 2';document.getElementById('feedbackStep'+n)?.querySelector?.('input,select,textarea')?.focus?.();}
function clearRecordValidation(kind){if(recordErrorField[kind]!==null){clearFieldErrors(kind);showRecordMessage(kind,'');}}
function clearCorrectedField(target){const kind=activeRecordForm();if(!kind||!target?.id)return;const key=recordErrorField[kind];if(!key||target.id!==recordFields[kind][key])return;const v=String(target.value||'').trim();let valid=false;if(key==='rating')valid=/^[1-5]$/.test(v);else if(kind==='feedback'&&feedbackOptions[key])valid=feedbackOptions[key].includes(v);else if(key==='tripId')valid=tripChoices().some(t=>t.id===v);else if(key==='missing')valid=v.length>=10&&v.length<=1000;else if(['other','wentWell','improve','lesson'].includes(key))valid=v.length<=(kind==='review'?2000:1000);if(valid)clearRecordValidation(kind);}
function nextFeedbackStep(){const v=formValues('feedback');if(!/^[1-5]$/.test(v.rating))return fieldError('feedback','rating','Choose a rating from 1 to 5.');for(const k of ['category','traveller','feature'])if(!feedbackOptions[k].includes(v[k]))return fieldError('feedback',k,'Please select a valid '+({category:'feedback category',traveller:'traveller type',feature:'feature'})[k]+'.');clearRecordValidation('feedback');setFeedbackStep(1);}

function setReviewStep(n){if(!Number.isInteger(n)||n<0||n>2)return;if(uxReviewQuick){reviewStep=0;document.getElementById('reviewStep'+n)?.querySelector?.('input,select,textarea')?.focus?.();return;}reviewStep=n;for(let i=0;i<3;i++){const el=document.getElementById('reviewStep'+i);if(el)el.hidden=i!==n;}const label=document.getElementById('reviewStepLabel');if(label)label.textContent='Step '+(n+1)+' of 3';document.getElementById('reviewStep'+n)?.querySelector?.('input,select,textarea')?.focus?.();}
function nextReviewStep(){if(reviewStep===0){const v=formValues('review');if(!v.tripId)return fieldError('review','tripId','Select a trip.');if(!/^[1-5]$/.test(v.rating))return fieldError('review','rating','Choose a rating from 1 to 5.');}clearRecordValidation('review');setReviewStep(reviewStep+1);}
function recordTabBar(kind){
 const selected=recordTabs[kind],count=state[listFor(kind)].length;
 return `<div class="record-tabs" aria-label="${kind==='review'?'Retrospective':'Feedback'} views"><button class="filter-btn ${selected==='form'?'active':''}" id="${kind}FormTab" aria-controls="${kind}FormPanel" aria-pressed="${selected==='form'}" type="button" data-action="setRecordTab" data-arg="${kind}" data-arg2="form">${forms[kind].edit!==null?'Edit record':kind==='review'?'New trip review':'New feedback'}</button><button class="filter-btn ${selected==='history'?'active':''}" id="${kind}HistoryTab" aria-controls="${kind}HistoryPanel" aria-pressed="${selected==='history'}" type="button" data-action="setRecordTab" data-arg="${kind}" data-arg2="history">History (${count})</button></div>`;
}
function setRecordTab(kind,view){
 if(!Object.hasOwn(recordTabs,kind)||!['form','history'].includes(view))return;
 recordTabs[kind]=view;
 for(const [key,name] of [['form','Form'],['history','History']]){
  const panel=document.getElementById(kind+name+'Panel'),button=document.getElementById(kind+name+'Tab');
  if(panel)panel.hidden=key!==view;if(button){button.classList?.toggle('active',key===view);button.setAttribute?.('aria-pressed',String(key===view));}
 }navRefresh();
}
function recordHistory(kind){
 const rows=state[listFor(kind)];
 const cards=rows.map((r,i)=>({r,i})).reverse().map(({r,i})=>{
  const title=kind==='review'?(r.tripName||tripLabel(r.tripId)):(r.category||r.feature||'Earlier feedback');
  const label=kind==='review'?'What went well':'Feedback';
  const detail=kind==='review'?r.wentWell:r.missing;
  const body='<dl><dt>'+label+'</dt><dd>'+esc(detail||'Not entered')+'</dd>'+ (kind==='review'?'<dt>Could improve</dt><dd>'+esc(r.improve||'Not entered')+'</dd><dt>Lesson</dt><dd>'+esc(r.lesson||'Not entered')+'</dd>':'<dt>Traveller / feature</dt><dd>'+esc([r.traveller,r.feature].filter(Boolean).join(' · ')||'Not recorded')+'</dd><dt>Would use again</dt><dd>'+esc(r.use||'Not recorded')+'</dd>'+(r.other?'<dt>Other comments</dt><dd>'+esc(r.other)+'</dd>':''))+'</dl><div class="record-actions"><button type="button" class="btn" data-action="editRecord" data-arg="'+kind+'" data-arg2="'+i+'">Edit</button><button type="button" class="btn danger" data-action="deleteRecord" data-arg="'+kind+'" data-arg2="'+i+'">Delete</button>'+(kind==='feedback'?'<button type="button" class="btn" data-action="pilotFromFeedback" data-arg="'+i+'">Prepare shareable report</button>':'')+'</div>';
  const summary=esc((r.updatedAt||r.createdAt||'Date not recorded')+' · '+ratingText(r.rating));
  return disclosure(sectionKey(kind+'-record',r.id||i),esc(title),body,false,'record-item',summary);
 }).join('');
 return '<div class="record-history">'+'<h3>'+(kind==='review'?'Past retrospectives':'Saved feedback')+' ('+rows.length+')</h3>'+ (cards||'<p class="muted">Saved records will appear here after submission.</p>')+'</div>';
}
function reviewIssues(tripId){
 if(!tripId)return '<p class="muted">Select a trip to see its recorded issues and outcomes.</p>';
 const matches=state.issues.filter(x=>x.tripId===tripId);
 return matches.length?matches.map(x=>'<div class="step"><b>'+esc(x.category||'Issue')+'</b> <span class="tag">'+esc(x.status||'Not recorded')+'</span><p>'+esc(x.notes||'No notes')+'</p></div>').join(''):'<p class="muted">No issue outcomes recorded for this trip.</p>';
}
function reviewTripChanged(){const x=document.getElementById('retroTrip')?.value;const target=document.getElementById('reviewIssues');if(target)renderMarkup(target,reviewIssues(x));const glance=document.getElementById('uxReviewGlance');if(glance)renderMarkup(glance,uxReviewGlance(x));}
function validExperienceId(v){return typeof v==='string'&&v.length>0&&v.length<=240;}
function experienceJourneys(){
 const all=[{trip:state.trip,activities:state.activities},...state.tripArchive];
 return all.filter(e=>validExperienceId(e.trip?.id)&&all.filter(x=>x.trip?.id===e.trip.id).length===1);
}
function experienceCompleted(e,a){
 return a.status==='Completed'&&!(e.trip.id==='demo-goa-001'&&['act-1','act-2','act-3'].includes(a.id)&&a.completionConfirmed!==true);
}
function experienceReviewTarget(tripId,activityId){
 if(!validExperienceId(tripId)||!validExperienceId(activityId))return null;
 const e=experienceJourneys().find(x=>x.trip.id===tripId);if(!e)return null;
 const rows=e.activities.filter(a=>a.id===activityId);
 return rows.length===1&&experienceCompleted(e,rows[0])?{e,a:rows[0]}:null;
}
function experiencePrompt(category){
 return ({food:'Food quality, dietary options, service and value',sightseeing:'Interest, access, crowds and time',nature:'Scenery, terrain, crowds and time',adventure:'Activity enjoyment, organisation and comfort',culture:'Local experience, interest and comfort',shopping:'Selection, value and crowds',leisure:'Enjoyment, facilities and comfort',relaxation:'Rest, atmosphere and comfort'})[category]||'Enjoyment, comfort and what could improve';
}
function experienceReviewRows(tripId){
 const e=experienceJourneys().find(x=>x.trip.id===tripId);
 if(!e)return '<p class="muted">Choose a trip with an unambiguous saved ID.</p>';
 const rows=e.activities.filter(a=>experienceCompleted(e,a));
 if(!rows.length)return '<p class="muted">No completed visits recorded for this trip yet.</p>';
 return rows.map(a=>{
  const ok=!!experienceReviewTarget(tripId,a.id),v=a.experienceReview,cat=learningTarget('category:'+a.category);
  const attrs=' data-arg="'+esc(tripId)+'" data-arg2="'+esc(a.id||'')+'"';
  return '<div class="card"><b>'+esc(a.title||'Untitled activity')+'</b>'+experienceLabel(a,e.trip)+'<p class="muted">'+esc(labelInterest(a.category||'activity'))+' · '+esc(a.dayDate||'Date not recorded')+'</p>'+
   (v?'<p>Rating: '+v.rating+'/5 · Revisit: '+esc(v.revisit)+'<br>'+esc(v.notes)+'</p>':'<p class="muted">Not yet reviewed.</p>')+
   (ok?'<div class="row"><button class="btn" type="button" data-action="experienceReview"'+attrs+'>'+(v?'Edit feedback':'Review this visit')+'</button>'+(v?'<button class="btn" type="button" data-action="experienceReviewDelete"'+attrs+'>Remove feedback</button>':'')+(v&&cat&&(!temporaryMode||demoMode)?'<button class="btn" type="button" data-action="experienceLearn"'+attrs+'>Choose future preference</button>':'')+'</div>':'<p class="muted">Missing or duplicated activity ID; feedback editing is unavailable.</p>')+'</div>';
 }).join('');
}
function experienceReviewPanel(selected){
 const entries=experienceJourneys();
 const chosen=entries.some(e=>e.trip.id===selected)?selected:entries[0]?.trip.id||'';
 return '<details class="card"><summary>Review individual completed experiences</summary><p class="muted">Choose a trip and review each completed visit. Ratings and revisit choices do not create a preference automatically.</p><label for="experienceTrip">Trip for experience feedback</label><select class="field" id="experienceTrip" data-change="experienceTripChanged">'+optionMarkup(entries.map(e=>[e.trip.id,(e.trip.name||'Unnamed trip')+(e.trip===state.trip?' · Current':' · Archived')]),chosen)+'</select><div id="experienceReviewRows">'+experienceReviewRows(chosen)+'</div><p class="muted">Feedback stays with the activity, separately from your overall trip review. '+(inAccountMode()?'Choose Save to account to keep changes.':temporaryMode||demoMode?'Session only.':'Saved on this device.')+'</p></details>';
}
function experienceTripChanged(tripId){
 if(current!=='review'||!experienceJourneys().some(x=>x.trip.id===tripId))return false;
 const container=document.getElementById('experienceReviewRows');return !!container&&renderMarkup(container,experienceReviewRows(tripId));
}
function experienceReviewAction(tripId,activityId,action){
 if(current!=='review'||entryPending||accountBusy()||storageReadFailed||navMoving||document.getElementById('experienceTrip')?.value!==tripId)return false;
 const x=experienceReviewTarget(tripId,activityId);if(!x)return false;
 const a=x.a,old=a.experienceReview;
 if(action==='delete'){
  if(!old||!confirm('Remove only this visit feedback? Any separately approved preference stays in My travel preferences.'))return false;
  if(!commitRecordChange(()=>delete a.experienceReview))return false;
 }else if(action==='review'){
  const rating=prompt('Rate this experience from 1 (poor) to 5 (excellent):',old?String(old.rating):'');if(rating===null)return false;
  const revisit=prompt('Would you revisit? Type yes, no or unsure:',old?.revisit||'unsure');if(revisit===null)return false;
  const notes=prompt(experiencePrompt(a.category)+' (optional notes, up to 1,000 characters):',old?.notes||'');if(notes===null)return false;
  const v={rating:/^[1-5]$/.test(rating.trim())?Number(rating):0,revisit:revisit.trim().toLowerCase(),notes:notes.trim()};
  if(!validExperienceReview(v)){alert('Use a rating of 1–5, yes/no/unsure, and notes up to 1,000 characters without control characters.');return false;}
  if(!commitRecordChange(()=>{a.experienceReview=v;}))return false;
 }else if(action==='learn'){
  if(!old||temporaryMode&&!demoMode)return false;
  const t=learningTarget('category:'+a.category);if(!t)return false;
  const choice=prompt('For future trips, choose more or less '+t.label+' (or cancel). This is not a preference for this specific business.');if(choice===null)return false;
  const direction=choice.trim().toLowerCase();if(!['more','less'].includes(direction)){alert('Type more or less.');return false;}
  const v={target:t.key,direction,scope:'future',tripId:''};
  const matches=state.memories.filter(m=>m.learning&&validLearningRecord(m)&&m.learning.scope==='future'&&m.learning.target===t.key);
  if(matches.length>1){alert('Conflicting preferences. Manage them in My travel preferences.');return false;}
  if(!confirm('Approve '+direction+' '+t.label+' for future trips? '+(!personalisationEnabled()?'This stays inactive while history personalisation is off. ':'')+'Existing activities and feedback stay unchanged.'))return false;
  if(!matches.length||!matches[0].approved||matches[0].learning.direction!==direction){
   if(!commitRecordChange(()=>{const m={id:matches[0]?.id||id('mem'),text:learningText(v),source:'Explicit completed-visit feedback preference',approved:true,demo:demoMode,learning:v};if(matches.length)state.memories[state.memories.indexOf(matches[0])]=m;else state.memories.push(m);}))return false;
  }
  alert('Preference approved. Manage it in My travel preferences.'+(!personalisationEnabled()?' It is inactive while history personalisation is off.':''));
 }else return false;
 // Only replace the visit list; do not re-render or lose an unsaved trip-review wizard.
 return experienceTripChanged(tripId);
}
function pageReview(){
 const v=recordValue('review'),editing=forms.review.edit!==null;
 const trips=tripChoices().map(t=>[t.id,(t.name||'Unnamed trip')+(t.id===state.trip.id?' · Current trip':' · Archived trip')]);
 if(v.tripId&&!trips.some(t=>t[0]===v.tripId))trips.push([v.tripId,'Older trip (not in archive)']);
 return `<section class="panel record-panel" data-tour="review-start"><h2>Review your trip</h2><p class="muted">Share what worked, what could improve, and optional lessons for next time.</p>${recordTabBar('review')}<div id="reviewMessage" class="record-message" role="status" tabindex="-1" ${forms.review.notice?'':'hidden'}>${esc(forms.review.notice)}</div><div id="reviewFormPanel" ${recordTabs.review==='history'?'hidden':''}><div class="card record-form"><div class="row"><h3>${editing?'Edit trip review':'New trip review'}</h3><button class="btn" type="button" data-action="resetRecordForm" data-arg="review">${editing?'Cancel edit':'Clear form'}</button></div><details class="journey-review-summary"><summary>Trip summary, costs &amp; readiness</summary><div id="uxReviewGlance">${uxReviewGlance(v.tripId||state.trip.id)}</div></details>${uxReviewModeBar()}<p class="tag" id="reviewStepLabel">${uxReviewQuick?'Quick review · one page':'Step '+(reviewStep+1)+' of 3'}</p><form id="reviewForm" class="${uxReviewQuick?'ux-review-quick':''}" novalidate data-submit="saveRetrospective">
 <div id="reviewStep0" ${uxReviewQuick||reviewStep===0?'':'hidden'}><h3>Which trip are you reviewing?</h3><label for="retroTrip">Trip *</label><select id="retroTrip" class="field" required data-change="reviewTripChanged">${optionMarkup(trips,v.tripId)}</select>${ratingMarkup('review',v)}<details class="card"><summary>Recorded issue outcomes</summary><div id="reviewIssues">${reviewIssues(v.tripId)}</div></details><button class="btn primary" type="button" data-action="nextReviewStep">Next →</button></div>
 <div id="reviewStep1" ${uxReviewQuick||reviewStep===1?'':'hidden'}><h3>Tell us about your experience</h3>${textareaMarkup('review','wentWell','What went well?',v.wentWell,2000,'e.g. The beach visit was a highlight...')}${textareaMarkup('review','improve','What could be improved?',v.improve,2000,'e.g. More time between activities...')}<p class="muted">You can skip a question if you have nothing to add.</p><div class="row"><button class="btn" type="button" data-action="setReviewStep" data-arg="0">Back</button><button class="btn primary" type="button" data-action="nextReviewStep">Next →</button></div></div>
 <div id="reviewStep2" ${uxReviewQuick||reviewStep===2?'':'hidden'}><h3>What should Companion remember?</h3>${textareaMarkup('review','lesson','Propose a lesson for next time',v.lesson,2000,'A useful lesson for next time...')}<p class="muted">Enter at least one reflection or lesson across these steps. Proposed lessons remain unapproved until you approve them.</p><button class="btn" type="button" data-action="setReviewStep" data-arg="1">Back</button>${recordActions('review')}</div></form></div></div>${experienceReviewPanel(v.tripId||state.trip.id)}<div id="reviewHistoryPanel" ${recordTabs.review==='form'?'hidden':''}>${recordHistory('review')}</div><p class="footer">Editing or deleting a review does not change approved lessons. Manage them separately in My travel preferences, where you can also review completed experience categories without assuming you enjoyed them.</p><button class="btn" data-action="go" data-arg="memory">My travel preferences →</button></section>`;
}
function pageFeedback(){
 const v=recordValue('feedback'),editing=forms.feedback.edit!==null;
 return `<section class="panel record-panel"><h2>Help improve this app</h2><p class="muted">${demoMode?'Practice feedback is discarded on exit. Exit the sample to save actual feedback.':temporaryMode?'Temporary feedback is discarded on exit. You can prepare a shareable report first.':inAccountMode()?'Share honest feedback in two short steps. Account feedback is staged in this session and saved privately only when you choose Save to account. No owner feedback inbox is connected.':'Share honest feedback in two short steps. Your entries stay on this device. Prepare a report to send feedback manually.'}</p><div class="pilot-shortcuts"><button class="btn" data-action="openPilot" data-arg="issue">Report an issue</button><button class="btn" data-action="openPilot" data-arg="suggestion">Suggest a feature</button><button class="btn" data-action="openPilot" data-arg="feedback">Share pilot feedback</button></div>${recordTabBar('feedback')}<div id="feedbackMessage" class="record-message" role="status" tabindex="-1" ${forms.feedback.notice?'':'hidden'}>${esc(forms.feedback.notice)}</div><div id="feedbackFormPanel" ${recordTabs.feedback==='history'?'hidden':''}><div class="card record-form"><div class="row"><h3>${editing?'Edit feedback':'New feedback'}</h3><button class="btn" type="button" data-action="resetRecordForm" data-arg="feedback">${editing?'Cancel edit':'Clear form'}</button></div><p class="tag" id="feedbackStepLabel">Step ${feedbackStep+1} of 2</p><form id="feedbackForm" novalidate data-submit="submitFeedback">
 <div id="feedbackStep0" ${feedbackStep===0?'':'hidden'}><h3>Tell us about your experience</h3>${ratingMarkup('feedback',v)}${feedbackSelect('category','Feedback category',v)}${feedbackSelect('traveller','Which best describes you?',v)}${feedbackSelect('feature','Which feature would you use most?',v)}<button class="btn primary" type="button" data-action="nextFeedbackStep">Next →</button></div>
 <div id="feedbackStep1" ${feedbackStep===1?'':'hidden'}><h3>What should we improve?</h3>${textareaMarkup('feedback','missing','What is confusing or missing?',v.missing,1000,'Tell us what you would change...',true)}<p class="muted form-hint">10–1,000 characters.</p>${feedbackSelect('use','Would you use this on your next trip?',v)}${textareaMarkup('feedback','other','Any other comments? (optional)',v.other,1000,'Optional')}<button class="btn" type="button" data-action="setFeedbackStep" data-arg="0">Back</button>${recordActions('feedback')}</div></form></div></div><div id="feedbackHistoryPanel" ${recordTabs.feedback==='form'?'hidden':''}>${recordHistory('feedback')}</div><details class="card record-history"><summary>Keep a backup of your data</summary><p class="muted">Download a local JSON copy of trips, feedback, memories and other saved records. It may contain private details; store it safely. This is a backup, not an import feature.</p><button type="button" class="btn" data-action="exportLocalData" ${demoMode||temporaryMode?'disabled':''}>Export local data</button></details><p class="footer">Do not enter sensitive personal information. ${inAccountMode()?'No owner feedback inbox is connected. Authorised backend administrators may access cloud records.':'Feedback is not transmitted automatically. Open History to prepare a shareable report.'}</p></section>`;
}
function commitRecordChange(mutate){
 const before=clone(state);
 mutate();
 if(persist())return true;
 state=before;return false;
}
function deleteRecord(kind,index){
 if(!state[listFor(kind)][index]||!canDiscard(kind))return;
 if(!confirm('Delete this saved record? Travel memories will not be deleted.'))return;
 if(!commitRecordChange(()=>state[listFor(kind)].splice(index,1))){showRecordMessage(kind,'Could not delete the record. Your saved data and form are unchanged.',true);return;}
 forms[kind]={edit:null,notice:'Record deleted.'};renderRecordPage(kind);
}
function normalizeRecord(v){return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,String(x??'').trim()]));}
function saveRecord(kind,event){
 event?.preventDefault();clearFieldErrors(kind);
 const v=normalizeRecord(formValues(kind)),edit=forms[kind].edit,rows=state[listFor(kind)];
 const old=edit===null?null:rows[edit];
 if(edit!==null&&!old){showRecordMessage(kind,'This record is no longer available. Start a new form.',true);return false;}
 if(kind==='review'&&(!v.tripId||(!tripChoices().some(t=>t.id===v.tripId)&&old?.tripId!==v.tripId)))return fieldError(kind,'tripId','Select a trip.');
 if(!/^[1-5]$/.test(v.rating))return fieldError(kind,'rating','Choose a rating from 1 to 5.');
 if(kind==='feedback'){
  for(const k of ['category','traveller','feature','use'])if(!feedbackOptions[k].includes(v[k]))return fieldError(kind,k,'Select a valid '+({category:'feedback category',traveller:'traveller type',feature:'feature',use:'future-use answer'})[k]+'.');
  if(v.missing.length<10||v.missing.length>1000)return fieldError(kind,'missing','Enter feedback between 10 and 1,000 characters.');
  if(v.other.length>1000)return fieldError(kind,'other','Other comments must be at most 1,000 characters.');
  if(rows.some((r,i)=>i!==edit&&Object.keys(v).every(k=>String(r[k]??'').trim()===v[k]))){showRecordMessage(kind,'Identical feedback is already saved. Edit it in Saved feedback or enter different feedback.',true);return false;}
 }else{
  if(!v.wentWell&&!v.improve&&!v.lesson)return fieldError(kind,'wentWell','Enter at least one reflection or lesson.');
  for(const k of ['wentWell','improve','lesson'])if(v[k].length>2000)return fieldError(kind,k,'Each reflection or lesson must be no longer than 2,000 characters.');
  if((!old||old.tripId!==v.tripId)&&rows.some(r=>r.tripId===v.tripId)){showRecordMessage(kind,'This trip already has a retrospective (trip review). Edit the existing record in History.',true);return false;}
 }
 const now=new Date().toISOString(),rec={...old,...v,id:old?.id||id(kind==='review'?'retro':'feedback'),createdAt:old?.createdAt||now,...(old?{updatedAt:now}:{})};
 let newLesson=false;
 if(kind==='review'){
  rec.tripName=tripChoices().find(t=>t.id===v.tripId)?.name||old?.tripName||tripLabel(v.tripId);
  newLesson=!!v.lesson&&v.lesson!==String(old?.lesson??'').trim()&&!state.memories.some(m=>m.retrospectiveId===rec.id&&m.text===v.lesson);
 }
 if(!commitRecordChange(()=>{if(old)rows[edit]=rec;else rows.push(rec);if(newLesson)state.memories.push({id:id('mem'),text:v.lesson,source:rec.tripName+' retrospective · '+now,retrospectiveId:rec.id,approved:false,demo:false});})){
  showRecordMessage(kind,'Could not save. Your inputs are retained; check browser storage and try again.',true);return false;
 }
 forms[kind]={edit:null,notice:(demoMode||temporaryMode)?(kind==='feedback'?'Temporary feedback recorded for this session. It will be discarded on exit.':newLesson?'Temporary trip review recorded. Your proposed lesson is awaiting approval for this session.':'Temporary trip review recorded for this session.'):inAccountMode()?(kind==='feedback'?'Feedback added to your account session. Choose Save to account to keep it.':newLesson?'Trip review added to your account session; the lesson is awaiting approval. Choose Save to account to keep it.':'Trip review added to your account session. Choose Save to account to keep it.'):(kind==='feedback'?'Feedback saved on this device.':newLesson?'Trip review saved. Your proposed lesson is awaiting approval.':'Trip review saved.')};
 renderRecordPage(kind);return true;
}
function saveRetrospective(event){return saveRecord('review',event);}
function submitFeedback(event){return saveRecord('feedback',event);}
/* Privacy controls manage only Travel Companion's dedicated browser keys. */
let privacyNotice='',backupEpoch=0,backupBusy=false;
const LEGACY_STORAGE_KEY='travel-companion-v02';
function privacyUsable(){return !demoMode&&!temporaryMode;}
function enterTemporary(){
 if(!pilotCanLeave()||!dnaCanLeave()||!priorityCanLeave())return;
 if(accountBusy()){alert('Wait for the account operation to finish first.');return;}
 if(demoMode){alert('Exit the sample trip first.');return;}
 if(temporaryMode)return;
 if(activeRecordForm()&&!canDiscard(activeRecordForm()))return;
 if(current==='trip'&&!tripCanLeave())return;
 if(!confirm('Start a temporary session? Saved trips will remain unchanged. You will start with a blank trip, and all new records will disappear on exit or reload.'))return;
 closeHelpCenter();saveWelcome();temporarySession={state,assistantMessages,issue};temporaryMode=true;state=blankState();resetJourneySession();resetProactiveSession();go('home',false,true,true);
}
function exitTemporary(){
 if(demoMode||!temporaryMode||!confirm(entryScratch?'Exit this fresh temporary session? Its changes will be discarded and you will return to the welcome page.':'Exit temporary session and discard its unsaved records? Your previously saved trips will return.'))return;
 if(entryScratch){returnToLanding('Temporary session ended. Your saved guest records were not changed.');return;}
 const stored=temporarySession;temporarySession=null;temporaryMode=false;state=stored.state;resetJourneySession();resetProactiveSession();assistantMessages=stored.assistantMessages;issue=stored.issue;go('home',false,true,true);
}
function setPersonalisation(enabled){
 if(!privacyUsable()||typeof enabled!=='boolean')return false;
 ui.personalisationConsent=enabled;saveUi(true);assistantMessages=[];
 privacyNotice=(enabled?'Past visits, saved places and approved lessons may now inform suggestions.':'History personalisation is off. Existing travel data and approved lessons were not deleted.')+(inAccountMode()?' Choose Save to account to update your cloud preference.':uiStorageFailed?' This preference could not be saved; it applies only to this session.':'');
 if(current==='privacy')go('privacy',false,false,true);return true;
}
function experienceReviewCount(){return [state.activities,...state.tripArchive.map(x=>x.activities)].flat().filter(a=>Object.hasOwn(a,'experienceReview')).length;}
function privacyCount(category){return category==='readiness'?[state.trip,...state.tripArchive.map(a=>a.trip)].filter(t=>readyHasContent(t.readinessPlan)).length:category==='budgets'?[state.trip,...state.tripArchive.map(a=>a.trip)].filter(t=>t.budgetPlan).length:category==='experienceReviews'?experienceReviewCount():category==='priorities'?priorityRows().length:state[category].length;}
const PRIVACY_CATEGORIES=Object.freeze({readiness:'trip readiness records (including archived)',budgets:'trip budgets (including archived)',priorities:'personal priorities (including archived)',experienceReviews:'individual visit feedback records',savedPlaces:'saved places',feedback:'feedback',issues:'recorded issues',retrospectives:'trip reviews',memories:'approved and pending lessons and recommendation preferences'});
function eraseCategory(category){
 if(!privacyUsable()||storageReadFailed||!Object.hasOwn(PRIVACY_CATEGORIES,category)||(category==='priorities'&&inAccountMode()))return;
 const count=privacyCount(category);if(!count){privacyNotice='There are no '+PRIVACY_CATEGORIES[category]+' to delete.';go('privacy');return;}
 const extra=category==='retrospectives'?' Approved or pending lessons are separate; delete them separately if desired.':'';
 if(!confirm('Permanently delete '+count+' '+PRIVACY_CATEGORIES[category]+(inAccountMode()?' from this account session? Choose Save to account to apply the deletion to your saved workspace.':' stored in this browser?')+extra))return;
 if(!commitRecordChange(()=>{if(category==='readiness'){for(const t of [state.trip,...state.tripArchive.map(a=>a.trip)])delete t.readinessPlan;}else if(category==='budgets'){for(const t of [state.trip,...state.tripArchive.map(a=>a.trip)])delete t.budgetPlan;}else if(category==='experienceReviews'){for(const a of [state.activities,...state.tripArchive.map(x=>x.activities)].flat())delete a.experienceReview;}else state[category]=[];})){privacyNotice='Deletion was blocked. Saved records are unchanged.';go('privacy');return;}
 ui.sections=Object.create(null);saveUi();assistantMessages=[];issue='';privacyNotice='Deleted '+PRIVACY_CATEGORIES[category]+(inAccountMode()?' from the account session. Choose Save to account to apply this change.':' from the saved local records.');go('privacy',false,false,true);
}
function eraseAllLocalData(){
 if(!privacyUsable())return;
 if(inAccountMode()){go('account');return;} // never wipe guest records from the account context
 const confirmation=document.getElementById('eraseConfirm')?.value||'';
 if(confirmation!=='DELETE'){privacyNotice='Type DELETE exactly to confirm. No data was removed.';go('privacy');return;}
 if(!confirm('Permanently remove all Travel Companion data from this browser, including trips, history, reviews, lessons, feedback, priorities and preferences? This does not delete downloaded files or data on other devices.'))return;
 if(!storeMatches()){privacyNotice='The stored records changed or could not be read. Reload before deleting; no data was removed.';go('privacy');return;}
 try{localStorage.removeItem(STORAGE_KEY);if(localStorage.getItem(STORAGE_KEY)!=null)throw new Error('Remove failed');}
 catch(e){privacyNotice='Could not remove the primary travel records. Check browser storage permissions.';go('privacy');return;}
 lastKnownRaw=null;storageReadFailed=false;hadSavedData=false;state=blankState();resetJourneySession();resetProactiveSession();tourActive=false;tourIndex=0;
 let failures=[];
 for(const k of [LEGACY_STORAGE_KEY,UI_KEY]){
  try{localStorage.removeItem(k);if(localStorage.getItem(k)!=null)throw new Error('Remove failed');}catch(e){failures.push(k);}
 }
 ui={...UI_DEFAULTS,sections:Object.create(null),focusedDays:Object.create(null),welcomeDone:false,tourStep:0,tourStatus:'new',personalisationConsent:false};uiStorageFailed=failures.length>0;consentUnsaved=false;
 privacyNotice=failures.length?'Travel records deleted, but some old app preferences or legacy data could not be removed. Check browser storage permissions; downloads and other devices are unchanged.':'All Travel Companion records and preferences were removed from this browser. Public offline app files, downloaded backups and other devices are unchanged.';
 go('privacy',false,true,true); // go() must not automatically rewrite cleared preferences
}
/* PR-016: honest, read-only capability summary. No probes or new network calls. */
function connectedServicesSummary(){
 const paused=entryPending||demoMode||temporaryMode||storageReadFailed||accountBusy();
 const accountConfigured=typeof tcAccount!=='undefined'&&tcAccount.enabled();
 const accountStatus=paused?'Paused in this workspace':inAccountMode()?'Signed in · explicit account save':accountConfigured?'Configured · sign-in required':'Not connected';
 const discoveryStatus=paused?'Paused in this workspace':discoveryMockOrigin()?'Local mock only — no live provider':discoveryOrigin()?'Configured · invite required':'Not connected';
 return '<details class="card"><summary>Connected services · '+(paused?'paused':accountConfigured||discoveryOrigin()?'configuration available':'local tools only')+'</summary>'+
 '<p class="muted">Configuration status only, not a live service check. Nothing connects from this panel.</p>'+
 '<dl><dt>Account workspace</dt><dd>'+accountStatus+'</dd><dt>Live destination discovery</dt><dd>'+discoveryStatus+'</dd><dt>Live routes, weather, prices and AI</dt><dd>Not connected</dd></dl>'+
 '<p>When discovery is configured, you choose each search in Explore. The invite code authorises the broker; the provider receives only the relevant search, category and location reference, not your itinerary, budgets, group readiness, reminders, notes or payment information. Account records are saved only through the existing account workflow.</p>'+
 '<p class="muted">Curated guides, local estimates, Plan B and My Priorities continue to work without connected providers. No automatic bookings, transactions, GPS tracking or background monitoring.</p></details>';
}
function pagePrivacy(){
 const isolated=!privacyUsable(),context=demoMode?'Sample trip':temporaryMode?'Temporary session':inAccountMode()?'Account mode':'Saved browser mode';
 const status=storageReadFailed&&!isolated?'Saved records require recovery. The original data has not been overwritten.':isolated?'You are using memory-only records; exit to manage real saved data.':inAccountMode()?'Your account records are held in this tab and saved to your authenticated cloud workspace only when you choose Save to account. Device-local guest records are separate.':'Guest records are stored on this browser, not in an authenticated vault. You can optionally sign in to use a private account workspace when the backend is configured.';
 const labels=[['readiness','Trip readiness records (including archived)'],['budgets','Trip budgets (including archived)'],['savedPlaces','Saved places'],['feedback','Feedback'],['issues','Recorded issues'],['retrospectives','Trip reviews'],['experienceReviews','Individual visit feedback'],['memories','Travel lessons &amp; recommendation preferences'],...(!inAccountMode()?[['priorities','My Priorities (including archived)']]:[])];
 return `<section class="panel privacy-panel"><div class="row"><h2>Privacy &amp; Security</h2><span class="tag">${context}</span></div><p class="muted">Understand where your information is stored and choose how it is used.</p>${privacyNotice?`<div class="record-message" role="status">${esc(privacyNotice)}</div>`:''}
 <section class="privacy-card"><h3>Where your data lives</h3><p>${esc(status)}</p><p class="muted">People with access to this browser profile, an active session, or scripts on the same website origin may be able to read records. Do not enter passwords, payment details, passport numbers, precise home addresses or sensitive family information.</p>
 ${isolated?'<div class="callout">Exit the '+(demoMode?'sample trip':'temporary session')+' to manage saved records.</div>':'<button class="btn primary" data-action="enterTemporary">Start a temporary session</button><p class="muted">Starts an empty session with no saved travel data. Changes disappear on exit or refresh; existing records remain unchanged.</p>'}</section>
 <section class="privacy-card"><h3>Personalisation &amp; consent</h3><p>Current trip details are always used to help plan your trip. Optional history personalisation uses past completed activities, saved places and only individually approved lessons.</p><label class="privacy-toggle"><input type="checkbox" id="historyConsent" data-change="historyConsent" ${personalisationEnabled()?'checked':''} ${isolated?'disabled':''}><span><b>Use my travel history and approved lessons</b><small>${personalisationEnabled()?'On · you can turn this off without deleting records.':'Off · your stored history is not used for recommendations.'}</small></span></label><button class="btn" data-action="go" data-arg="memory">Manage individual lessons</button> <button class="btn" data-action="go" data-arg="dna">Manage Travel DNA</button> <button class="btn danger" data-action="eraseAllDna" ${isolated||storageReadFailed||!dnaRecordCount()?'disabled':''}>Delete all Travel DNA</button><p class="muted">The sample demonstrates personalised suggestions with example data. No information is sent to an AI service.</p></section>
 ${proactiveSettingsPanel()}
 <section class="privacy-card"><h3>Location &amp; account protection</h3><p><b>Precise location:</b> Not requested. External map and source links open only when you choose them; those sites have their own privacy policies.</p><p><b>Accounts:</b> Optional email-code sign-in and owner-scoped cloud storage when configured. Family sharing remains a later release.</p><button class="btn" data-action="go" data-arg="account">My account</button>${connectedServicesSummary()}</section>
 <section class="privacy-card"><h3>Download your data</h3><p>A password-protected backup is recommended. The backup may contain confidential trip information, manually entered budgets, trip readiness and local priorities. It is downloaded on your device only.</p><button class="btn primary" data-action="exportLocalData" ${isolated||storageReadFailed?'disabled':''}>Download backup</button><p class="muted">No automatic upload or restore. Keep the password safely; we cannot recover it.</p></section>
 <section class="privacy-card"><h3>Delete selected records</h3><p class="muted">Only the chosen category is removed. Trip reviews and approved lessons are separate. ${inAccountMode()?'Save to account to apply changes to cloud storage.':''}</p><div class="privacy-categories">${labels.map(([k,label])=>`<div class="row"><span><b>${label}</b> · ${privacyCount(k)}</span><button class="btn danger" data-action="eraseCategory" data-arg="${k}" ${isolated||storageReadFailed||!privacyCount(k)?'disabled':''}>Delete ${label.toLowerCase()}</button></div>`).join('')}</div></section>
 ${inAccountMode()?'<section class="privacy-card privacy-danger"><h3>Delete all account travel records</h3><p>Manage complete cloud workspace deletion in My account. Guest records will not be affected.</p><button class="btn danger" data-action="go" data-arg="account">Manage account deletion</button></section>':` <section class="privacy-card privacy-danger"><h3>Delete all app data</h3><p>Remove local travel records, priorities, saved preferences, and older Travel Companion storage on this browser. This cannot be undone. Download a backup first if you need it.</p><label for="eraseConfirm">Type DELETE to confirm</label><input class="field" id="eraseConfirm" autocomplete="off" placeholder="DELETE" ${isolated?'disabled':''}><button class="btn danger" data-action="eraseAllLocalData" ${isolated?'disabled':''}>Delete all local app data</button><p class="muted">Other websites, other devices and files already downloaded are not affected.</p></section>`}</section>`;
}
function canExportReal(){
 if(demoMode){alert('Practice data is temporary. Exit the sample trip to export your real travel data.');return false;}
 if(temporaryMode){alert('Exit the temporary session to export saved travel records.');return false;}
 if(storageReadFailed){alert('Saved data could not be read. Recover the original browser storage before exporting.');return false;}
 if(!storeMatches()){alert('Saved data changed or is unavailable. Reload before exporting.');return false;}
 return true;
}
function exportLocalData(){
 if(!canExportReal())return;
 const d=document.getElementById('backupDialog');if(!d?.showModal){alert('Backup dialog is unavailable in this browser.');return;}
 clearBackupFields();const note=document.getElementById('backupStatus');if(note)note.textContent='Use a unique, long passphrase (at least 12 characters). No password recovery is available.';
 d.showModal();navOverlayOpen('backupDialog');
}
function clearBackupFields(){for(const key of ['backupPassword','backupConfirm']){const el=document.getElementById(key);if(el)el.value='';}}
function closeBackup(){backupEpoch++;backupBusy=false;clearBackupFields();const d=document.getElementById('backupDialog');if(d?.open)d.close?.();const b=document.getElementById('backupEncryptButton');if(b)b.disabled=false;}
const BACKUP_AAD='Travel Companion encrypted backup v1';
const BACKUP_ITERATIONS=600000;
function bytesToBase64(bytes){let result='';for(let i=0;i<bytes.length;i+=8192)result+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(result);}
async function encryptBackupPayload(raw,password){
 if(typeof raw!=='string'||raw.length>MAX_RECORD_CHARS||typeof password!=='string'||password.length<12||password.length>200)throw new Error('Invalid backup input');
 if(!globalThis.crypto?.subtle||!globalThis.crypto?.getRandomValues||typeof TextEncoder==='undefined')throw new Error('Encryption is unavailable in this browser context');
 const encoder=new TextEncoder(),salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const material=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey']);
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:BACKUP_ITERATIONS},material,{name:'AES-GCM',length:256},false,['encrypt']);
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(BACKUP_AAD),tagLength:128},key,encoder.encode(raw));
 return {format:'travel-companion.encrypted-backup',version:1,kdf:{name:'PBKDF2',hash:'SHA-256',iterations:BACKUP_ITERATIONS,salt:bytesToBase64(salt)},cipher:{name:'AES-GCM',iv:bytesToBase64(iv),tagLength:128},ciphertext:bytesToBase64(new Uint8Array(encrypted))};
}
function downloadData(text,name,mime='application/json'){
 const blob=new Blob([text],{type:mime}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function submitEncryptedBackup(event){
 event?.preventDefault();if(backupBusy||!canExportReal())return;
 const pass=document.getElementById('backupPassword')?.value||'',confirmation=document.getElementById('backupConfirm')?.value||'',msg=document.getElementById('backupStatus'),button=document.getElementById('backupEncryptButton');
 if(pass.length<12||pass.length>200||pass!==confirmation){if(msg)msg.textContent='Use matching passphrases of 12–200 characters.';return;}
 const token=++backupEpoch,original=lastKnownRaw,originalState=JSON.stringify(state),originalAccount=inAccountMode();backupBusy=true;if(button)button.disabled=true;clearBackupFields();if(msg)msg.textContent='Encrypting on this device…';
 try{
  const payload=await encryptBackupPayload(JSON.stringify(state),pass);
  if(token!==backupEpoch||!document.getElementById('backupDialog')?.open||!privacyUsable()||storageReadFailed||original!==lastKnownRaw||originalState!==JSON.stringify(state)||originalAccount!==inAccountMode()||!storeMatches())return;
  downloadData(JSON.stringify(payload,null,2),'travel-companion-protected-'+new Date().toISOString().slice(0,10)+'.json');navDismissOverlay('backupDialog');
 }catch(e){if(token===backupEpoch&&msg)msg.textContent='Could not create the encrypted backup. Use HTTPS and a supported browser, or cancel. No unencrypted copy was downloaded.';}
 finally{if(token===backupEpoch){backupBusy=false;if(button)button.disabled=false;}}
}
function exportPlainBackup(){
 if(backupBusy||!canExportReal()||!confirm('Download an UNENCRYPTED JSON backup? Anyone with access to the file may read your travel information. Store it privately.'))return;
 downloadData(JSON.stringify(state,null,2),'travel-companion-unencrypted-'+new Date().toISOString().slice(0,10)+'.json');navDismissOverlay('backupDialog');
}
function pageMemory(){
 const groups=[{key:'approved',title:'Approved memories',rows:state.memories.filter(m=>m.approved&&!m.learning)},{key:'pending',title:'Awaiting approval',rows:state.memories.filter(m=>!m.approved&&!m.learning)}];
 const groupMarkup=groups.map(group=>{
  const cards=group.rows.map((m,i)=>{
   const index=state.memories.indexOf(m);
   const body=`<p class="memory-full">${esc(m.text)}</p><p class="muted">Source: ${esc(m.source||'Not recorded')}</p><div class="record-actions"><button class="btn ${m.approved?'':'primary'}" data-action="memoryAction" data-arg="${index}" data-arg2="toggle">${m.approved?'Revoke approval':'Approve lesson'}</button><button class="btn" data-action="memoryAction" data-arg="${index}" data-arg2="edit">Edit</button><button class="btn danger" data-action="memoryAction" data-arg="${index}" data-arg2="delete">Delete</button></div>`;
   const title=String(m.text||'Empty lesson');return disclosure(sectionKey('memory-item',m.id||index),esc(title.length>100?title.slice(0,100)+'…':title),body,false,'memory-item',esc((m.demo?'Example · ':'')+(m.source||'Travel memory')));
  }).join('');
  return disclosure('memory:'+group.key,group.title+' ('+group.rows.length+')',cards||'<p class="muted">No memories in this category.</p>',group.key==='pending'||group.rows.length>0,'memory-group');
 }).join('');
 return `<section class="panel" data-tour="memory-start"><h2>My travel preferences</h2>${dnaEntryCard()}<p class="muted">Only lessons you approve can be used for future suggestions, and only when history personalisation is enabled. Expand a category or lesson to manage it.</p><div class="callout">History personalisation: <b>${personalisationEnabled()?'On':'Off'}</b> · <button class="btn" data-action="go" data-arg="privacy">Privacy settings</button></div>${learningManagement()}${state.memories.some(m=>!m.learning)?groupMarkup:'<div class="empty-state"><h3>Make future trips more personal</h3><p>Review a trip and save a lesson. Choose whether to approve it for future suggestions.</p><button class="btn primary" data-action="go" data-arg="review">Review a trip</button></div>'}<div class="callout" style="margin-top:12px;font-size:13px">${demoMode||temporaryMode?'Practice or temporary memories disappear on exit.':inAccountMode()?'Preferences are staged in your account session. Choose Save to account to persist them.':'Memory is stored locally in this browser only. It is not shared across devices or accounts.'}</div></section>`;
}
function memoryAction(index,action){const m=state.memories[index];if(!m||m.learning)return;if(action==='toggle'){rememberSection('memory:'+(m.approved?'pending':'approved'),true);toggleMemory(m.id);}else if(action==='edit')editMemory(m.id);else if(action==='delete')deleteMemory(m.id);}
let assistantMessages = [];
function quickAssistant(promptText) {
  assistantMessages.push({role:'user',text:promptText});
  assistantMessages.push({role:'assistant',text:assistantResponse(promptText)});if(assistantMessages.length>40)assistantMessages.splice(0,assistantMessages.length-40);
  go('help');
}
function sendAssistantMessage(event) {
  event.preventDefault();
  const input=document.getElementById('assistantInput');
  const question=(input?.value||'').trim();
  if(!question){alert('Enter a question first.');return;}
  if(question.length>1000){alert('Keep your question within 1,000 characters.');return;}
  assistantMessages.push({role:'user',text:question});
  assistantMessages.push({role:'assistant',text:assistantResponse(question)});if(assistantMessages.length>40)assistantMessages.splice(0,assistantMessages.length-40);
  go('help');
  const box=document.getElementById('assistantMessages');
  if(box)box.scrollTop=box.scrollHeight;
}
/* PR-011: Travel DNA UI, scoped drafts and bounded estimated itinerary planning. */
let dnaScope='trip',dnaDraft=null,dnaNotice='';
function resetDnaDraft(){dnaScope='trip';dnaDraft=null;dnaNotice='';}
function dnaStored(scope=dnaScope){return dnaData(scope==='profile'?state.travelDNA:state.trip.dna);}
function dnaDirty(){return !!dnaDraft&&Object.keys(DNA_FIELDS).some(k=>(dnaDraft[k]||'')!==(dnaStored()[k]||''));}
function dnaCanLeave(){return current!=='dna'||!dnaDirty()||confirm('Discard unsaved Travel DNA preferences?');}
function setDnaScope(scope){
 if(current!=='dna'||!['trip','profile'].includes(scope)||scope===dnaScope||!dnaCanLeave())return;
 dnaScope=scope;dnaDraft=null;dnaNotice='';go('dna',false,true,true);
}
function updateDnaField(k,value){
 if(current!=='dna'||!dnaDraft||!Object.hasOwn(DNA_FIELDS,k)||typeof value!=='string')return false;
 if(value==='')delete dnaDraft[k];else if(value==='none'||Object.hasOwn(DNA_FIELDS[k].choices,value))dnaDraft[k]=value;else return false;
 return true;
}
function saveDna(){
 if(entryPending||current!=='dna'||!dnaDraft||!validDna(dnaDraft)||accountBusy())return false;
 const next=dnaData(dnaDraft);
 if(!commitRecordChange(()=>{if(dnaScope==='profile'){if(Object.keys(next).length)state.travelDNA=next;else delete state.travelDNA;}else{if(Object.keys(next).length)state.trip.dna=next;else delete state.trip.dna;}})){
  dnaNotice='Unable to save preferences. Your previous records are unchanged; you can retry.';go('dna',false,true);return false;
 }
 dnaDraft=null;assistantMessages=[];
 dnaNotice=(dnaScope==='profile'?'Future-trip defaults saved.':'This trip’s preferences saved.')+(inAccountMode()?' Choose Save to account to sync.':demoMode||temporaryMode?' Session only; not saved to your device.':'');
 go('dna',false,true,true);return true;
}
function clearDna(){
 if(current!=='dna'||entryPending||accountBusy()||!confirm(dnaScope==='profile'?'Clear your saved defaults? Trip-specific choices will remain.':'Clear this trip’s choices and use your saved defaults, if any?'))return false;
 dnaDraft={};return saveDna();
}
function dnaRecordCount(){return Number(Object.keys(dnaData(state.travelDNA)).length>0)+Number(Object.keys(dnaData(state.trip.dna)).length>0)+state.tripArchive.filter(r=>Object.keys(dnaData(r.trip.dna)).length>0).length;}
function eraseAllDna(){
 if(current!=='privacy'||entryPending||!privacyUsable()||storageReadFailed||accountBusy()||!dnaRecordCount()||!confirm('Delete Travel DNA defaults and trip-specific choices from your current and archived trips? Existing itineraries, memories and historical recommendation notes are not deleted.'))return;
 if(!commitRecordChange(()=>{delete state.travelDNA;delete state.trip.dna;state.tripArchive.forEach(r=>delete r.trip.dna);})){privacyNotice='Travel DNA deletion was blocked. Saved records are unchanged.';}else{privacyNotice='Travel DNA choices removed.'+(inAccountMode()?' Choose Save to account to apply.':'');assistantMessages=[];}
 go('privacy',false,true,true);
}
function dnaEntryCard(){
 const d=effectiveDna(),n=Object.keys(d).length;
 return `<div class="dna-entry"><div><b>Travel DNA</b><small>${n?esc(n+' active preference'+(n===1?'':'s')):'Optional · plan around what suits you'}</small></div><button class="btn" data-action="go" data-arg="dna">${n?'Manage':'Personalise'}</button></div>`;
}
function dnaBadge(fit){
 const label=fit.limits.some(x=>x.startsWith('Climb documented'))?'Outside comfort preference':fit.limits.length?'Outside time limit':fit.checks.length?'Check first':fit.reasons.length?'Preference match':'General idea';
 return `<span class="tag dna-fit ${fit.limits.length?'dna-warn':''}">${esc(label)}</span>`;
}
function dnaGuideSummary(p){
 const fit=dnaFit(p);
 return `<div class="dna-entry dna-guide"><div><b>Travel DNA · ${esc(fit.limits.some(x=>x.startsWith('Climb documented'))?'Outside comfort preference':fit.limits.length?'Outside time limit':fit.checks.length?'Check first':fit.reasons.length?'Preference match':'Estimated visit')}</b><small>${esc(dnaReason(p,'Estimated visit: '+p.duration+' min',fit))}. Confirm actual conditions.</small></div><button class="btn" data-action="go" data-arg="dna">Manage</button></div>`;
}
function dnaDaySummary(check){
 const d=effectiveDna();if(!d.daily&&!d.visit&&!d.buffer)return '';
 return `<details class="dna-day"><summary>Travel DNA planning check</summary><p class="muted">${Number.isFinite(check.total)?esc('Estimated activities + gaps: '+check.total+' min. '):''}${d.daily?esc('Daily limit: '+DNA_FIELDS.daily.choices[d.daily]+'. '):''}${d.visit?esc('Activity limit: '+DNA_FIELDS.visit.choices[d.visit]+'. '):''}${esc('Planning gap: '+(d.buffer||30)+' min. Not a live journey-time or access check.')}</p><button class="btn" data-action="go" data-arg="dna">Edit limits</button></details>`;
}
function pageDna(){
 if(!dnaDraft)dnaDraft=dnaStored();
 const d=effectiveDna(),field=k=>{
  const item=DNA_FIELDS[k],profile=dnaData(state.travelDNA),inherit=dnaScope==='trip'&&profile[k]&&profile[k]!=='none';
  return `<label><b>${esc(item.label)}</b><select class="field" id="dna-${k}" data-change="dnaField" data-arg="${k}"><option value="" ${!dnaDraft[k]?'selected':''}>${inherit?esc('Use default: '+item.choices[profile[k]]):dnaScope==='trip'?'Use default / not set':'Not specified'}</option>${dnaScope==='trip'?'<option value="none" '+(dnaDraft[k]==='none'?'selected':'')+'>No preference / limit for this trip</option>':''}${Object.entries(item.choices).map(([v,l])=>`<option value="${esc(v)}" ${dnaDraft[k]===v?'selected':''}>${esc(l)}</option>`).join('')}</select></label>`;
 };
 return `<section class="panel dna-panel"><h2>Travel DNA</h2><p class="muted">Choose only what matters to you. Companion uses your choices to explain suggestions and check estimated planning time.</p>
 <div class="view-tabs" aria-label="Preference scope"><button class="filter-btn ${dnaScope==='trip'?'active':''}" aria-pressed="${dnaScope==='trip'}" data-action="dnaScope" data-arg="trip">This trip</button><button class="filter-btn ${dnaScope==='profile'?'active':''}" aria-pressed="${dnaScope==='profile'}" data-action="dnaScope" data-arg="profile">My defaults</button></div>
 <div class="callout">${dnaScope==='trip'?'Choices here apply only to this trip. Unset fields inherit any saved defaults.':'Save defaults for future trips and current trips that have no trip-specific choice. No history is used to infer these settings.'}</div>
 ${dnaNotice?'<p class="record-message" role="status">'+esc(dnaNotice)+'</p>':''}
 <section class="card"><h3>Your style &amp; comfort</h3><div class="grid dna-fields">${['pace','focus','walking','access','transport','cost','diet'].map(field).join('')}</div><p class="muted">Transport, costs and accessibility are not verified; the app reminds you to check.</p></section>
 <section class="card"><h3>Time &amp; rest limits</h3><div class="grid dna-fields">${['daily','visit','buffer'].map(field).join('')}</div><p class="muted">Generated plans try to respect your limits and existing activities. You can still add or edit any activity yourself.</p></section>
 <div class="row dna-actions"><button class="btn primary" data-action="saveDna">Save preferences</button><button class="btn" data-action="clearDna">Clear ${dnaScope==='trip'?'trip choices':'defaults'}</button></div>
 <details class="dna-day"><summary>Currently applied · ${Object.keys(d).length} preferences</summary>${Object.keys(d).length?'<ul>'+Object.entries(d).map(([k,v])=>'<li>'+esc(DNA_FIELDS[k].label+': '+DNA_FIELDS[k].choices[v])+'</li>').join('')+'</ul>':'<p class="muted">None. Your existing trip settings are still used.</p>'}</details>
 <p class="muted">${inAccountMode()?'Saved in your account session, with cloud sync only when you choose Save to account.':demoMode||temporaryMode?'These choices are temporary and disappear on exit or reload.':'Stored with your trip records on this device. Not sent to an AI service.'} History-based recommendations remain controlled in Privacy &amp; Security.</p>
 <div class="row"><button class="btn" data-action="go" data-arg="explore">Explore recommendations</button><button class="btn" data-action="go" data-arg="privacy">Privacy settings</button></div></section>`;
}
// Schedule only estimated activity intervals. Never claim route feasibility.
function buildDnaPlan(days,recs,d){
 const additions=[],pace=d.pace||state.trip.pace,perDay=pace==='packed'?3:2;
 const times=perDay===3?['09:30','13:30','17:00']:['10:00','15:00'];
 const usedIds=new Set(state.activities.map(planIdentityActivity)),usedNames=new Set(state.activities.map(a=>planName(a.title))),usedCategories=new Map();
 state.activities.forEach(a=>{if(planActive(a))usedCategories.set(a.category,(usedCategories.get(a.category)||0)+1);});
 const options=recs.filter(p=>planValidDuration(p.duration)&&!dnaFit(p,d).limits.length&&learningAutoAllowed(p)&&guideAutoAllowed(p,d));
 // Only add clear, flexible generic ideas under explicit time limits and when
 // a catalogue candidate cannot fit. Do not invent named venues or pad a plan.
 const short=(d.visit||d.daily)?shortPlanIdeas(d).filter(p=>(chosenInterests().includes(p.interest)||d.focus===p.interest||p.learningFit?.direction==='more')&&learningAutoAllowed(p)&&!dnaFit(p,d).limits.length):[];
 let shortfall=false,duplicateLimited=false;
 // Fill one slot across all days before attempting a second slot. With a
 // small eligible catalogue, this spreads distinct ideas rather than front-loading.
 const catsByDay=new Map(days.map(day=>[day,new Set(state.activities.filter(a=>a.dayDate===day&&planActive(a)).map(a=>a.category))]));
 for(const time of times){
  for(const day of days){
   const dayCats=catsByDay.get(day);
   const start=planMins(time),available=options.filter(p=>!usedIds.has(planIdentityIdea(p))&&!usedNames.has(planName(p.name)));
   const rows=[...state.activities,...additions];
   const fitting=available.filter(p=>planFits(day,start,p.duration,d,rows));
   if(!fitting.length)fitting.push(...short.filter(p=>!usedNames.has(planName(p.name))&&!usedIds.has(planIdentityIdea(p))&&planFits(day,start,p.duration,d,rows)));
   // Fit and explicitly selected preferences first, then category variety;
   // score remains significant, but repeated categories lose a small tie-break.
   fitting.sort((a,b)=>(b.score-(dayCats.has(b.interest)?2:0)-Math.min(usedCategories.get(b.interest)||0,3)*0.5)-(a.score-(dayCats.has(a.interest)?2:0)-Math.min(usedCategories.get(a.interest)||0,3)*0.5));
   const p=fitting[0];
   if(!p){shortfall=true;if(options.some(x=>usedIds.has(planIdentityIdea(x))||usedNames.has(planName(x.name))))duplicateLimited=true;continue;}
   additions.push({id:id('act'),title:p.name,guideKey:guideForIndex(p.key)?.key||undefined,category:p.interest,dayDate:day,startTime:time,durationMinutes:p.duration,timing:time+' · Suggested',status:'Planned',recommendationReason:(p.reason||'Suggested from your trip profile')+' · A distinct idea in this trip'+(p.kind==='generic'?' · Flexible generic idea; choose and verify a venue.':''),generated:true});
   usedIds.add(planIdentityIdea(p));usedNames.add(planName(p.name));dayCats.add(p.interest);usedCategories.set(p.interest,(usedCategories.get(p.interest)||0)+1);
  }
 }
 return {activities:additions.sort((a,b)=>a.dayDate.localeCompare(b.dayDate)||a.startTime.localeCompare(b.startTime)),shortfall,duplicateLimited};
}

/* PR-012: local decision engine. Options are estimates, never live availability.
   A proposed choice is ephemeral, scoped to the current trip, and recomputed on apply. */
const PLAN_B_REASONS=Object.freeze({
 change:'Change of plans',weather:'Bad weather / outdoor conditions',closed:'Venue closed or unavailable',
 delay30:'Delayed by 30 minutes',delay60:'Delayed by 60 minutes',delay120:'Delayed by 2 hours',
 comfort:'Need a slower / lower-effort plan',budget:'Budget concern',access:'Access or transport concern'
});
const SHORT_IDEAS=Object.freeze([
 {name:'Short local snack tasting',interest:'food',duration:30,why:'Flexible food idea; confirm venue, cost and dietary needs.'},
 {name:'Brief local craft browsing',interest:'shopping',duration:45,why:'Flexible culture or shopping idea; confirm venue, prices and access.'},
 {name:'Short scenic photo stop',interest:'nature',duration:30,why:'Outdoor idea; confirm conditions, travel time and safe access.'},
 {name:'Quiet rest or reading break',interest:'relaxation',duration:30,why:'Flexible downtime; choose a suitable place yourself.'}
].map(Object.freeze));
const planName=t=>String(t||'').trim().toLowerCase().replace(/\s+/g,' ');
function planIdentityActivity(a){const g=activityGuide(a);return g?'guide:'+g.key:'title:'+planName(a.title);}
function planIdentityIdea(p){const g=guideForIndex(p.key);return g?'guide:'+g.key:'title:'+planName(p.name);}
function planActive(a){return !['Skipped','Postponed'].includes(a.status);}
function planValidDuration(n){return Number.isInteger(Number(n))&&Number(n)>=15&&Number(n)<=600;}
function planMins(t){return t&&validClock(t)?Number(t.slice(0,2))*60+Number(t.slice(3,5)):null;}
function planClock(n){return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
function planFits(day,start,duration,d,rows,ignoreId=null){
 if(!Number.isInteger(start)||start<0||!planValidDuration(duration)||start+duration>1440)return false;
 if(d.visit&&duration>Number(d.visit))return false;
 const gap=Number(d.buffer||30),items=rows.filter(a=>a.dayDate===day&&planActive(a)&&(ignoreId===null||a.id!==ignoreId));
 if(items.some(a=>planMins(a.startTime)===null||!planValidDuration(a.durationMinutes)||planMins(a.startTime)+Number(a.durationMinutes)>1440))return false;
 if(d.daily&&items.reduce((n,a)=>n+Number(a.durationMinutes),0)+duration+items.length*gap>Number(d.daily))return false;
 return !items.some(a=>{const t=planMins(a.startTime);return start<t+Number(a.durationMinutes)+gap&&start+duration+gap>t;});
}
function planSlot(day,earliest,duration,d,rows,ignoreId=null){
 // Bounded 30-minute daytime grid (09:00–18:00, finish by 19:00).
 if(!Number.isFinite(earliest)||!planValidDuration(duration))return null;
 for(let t=Math.max(540,Math.ceil(earliest/30)*30);t<=1080&&t+duration<=1140;t+=30)
  if(planFits(day,t,duration,d,rows,ignoreId))return planClock(t);
 return null;
}
function shortPlanIdeas(d=effectiveDna()){
 return SHORT_IDEAS.map(p=>learningApply({...p,kind:'generic',score:(chosenInterests().includes(p.interest)?3:0)+dnaFit(p,d).boost,reason:dnaReason(p,p.why)}));
}
function planIdeaCandidates(d=effectiveDna()){
 // Curated places only for a matched trip region and compatible comfort preferences. Short ideas are generic, not venues.
 const ranked=recommendPlaces().filter(p=>guideAutoAllowed(p,d));
 const ordinary=ranked.map(p=>({...p,kind:'catalogue'}));
 const short=shortPlanIdeas(d);
 return [...ordinary,...short].filter(p=>learningAutoAllowed(p));
}
let planBContext=null,planBPreview=null,planBSerial=0;
function resetPlanB(){planBContext=null;planBPreview=null;}
function planBTargets(){
 // A legacy duplicate or missing ID is not safe to mutate via a proposed decision.
 const counts=new Map();state.activities.forEach(a=>{if(typeof a.id==='string'&&a.id)counts.set(a.id,(counts.get(a.id)||0)+1);});
 return state.activities.map((a,i)=>({a,i})).filter(({a})=>a.status==='Planned'&&counts.get(a.id)===1);
}
function planBInit(index=null,open=false){
 const dates=dateRange().map(dateKey),day=dates.includes(focusedDay())?focusedDay():dates[0]||'';
 const targets=planBTargets(),target=!open?(targets.find(t=>t.i===index)||targets.find(t=>t.a.dayDate===day)||targets[0]):null;
 return {tripId:state.trip.id,targetId:target?.a.id||'',day,reason:'change'};
}
function planBTarget(ctx=planBContext){
 if(!ctx||ctx.tripId!==state.trip.id||!ctx.targetId)return null;
 return planBTargets().find(t=>t.a.id===ctx.targetId)?.a||null;
}
function openPlanB(index=null,open=false,dayOverride=null,fromToday=false,reasonOverride=null){if(journeyReadOnly())return false;
 if(entryPending||accountBusy())return false;
 if(index!==null&&!planBTargets().some(t=>t.i===index))return false;
 const next=planBInit(index,open),old=planBContext;
 if(dayOverride!==null){if(!open||index!==null||!dateRange().map(dateKey).includes(dayOverride))return false;next.day=dayOverride;}
 if(fromToday){if(current!=='today'||todayModel().stage!=='during')return false;next.fromToday=true;}
 if(reasonOverride!==null){if(!fromToday||!Object.hasOwn(COMPANION_DISRUPTIONS,reasonOverride))return false;next.reason=reasonOverride;}
 planBContext=next;planBPreview=null;
 if(!go('planb',false,false,true)){planBContext=old;return false;}
 return true;
}
function openPlanBSlot(){return openPlanB(null,true);}
function setPlanBField(field,value){
 if(entryPending||current!=='planb'||!planBContext||accountBusy()||typeof value!=='string')return false;
 if(field==='reason'){if(!Object.hasOwn(PLAN_B_REASONS,value))return false;planBContext.reason=value;}
 else if(field==='target'){
  if(value==='open'){planBContext.targetId='';}
  else{if(!indexArg(value))return false;const target=planBTargets().find(t=>t.i===Number(value));if(!target)return false;planBContext.targetId=target.a.id;}
 }else if(field==='day'){if(!dateRange().map(dateKey).includes(value)||planBContext.targetId)return false;planBContext.day=value;}
 else return false;
 planBPreview=null;go('planb',false,true);return true;
}
function planBChoices(ctx){
 const target=planBTarget(ctx),days=dateRange().map(dateKey),d=effectiveDna();
 if(!ctx||ctx.tripId!==state.trip.id||!Object.hasOwn(PLAN_B_REASONS,ctx.reason)||(ctx.targetId&&!target))return [];
 const day=target?target.dayDate:ctx.day,reason=ctx.reason,delay=reason.startsWith('delay')?Number(reason.slice(5)):0;
 const targetStart=target?planMins(target.startTime):540,exclude=target?.id??null;
 const choices=[];
 // Keep the original record if the traveller chooses to leave time free.
 if(target)choices.push({type:'postpone',title:'Leave the time free',description:'Postpone this activity; keep its original record. No new activity or booking.',day:target.dayDate||''});
 // A missing or out-of-range date/time prevents timed choices. No guessed interval.
 if(!days.includes(day)||targetStart===null)return choices;
 const clock=new Date(),actualDay=dateKey(clock),actualMins=clock.getHours()*60+clock.getMinutes();
 // For Plan B entered from Today, never propose a time whose start is in the past.
 // A manually planned future trip (ordinary Plan B) retains its existing behaviour.
 const lowerBound=k=>ctx.fromToday===true?(k<actualDay?Infinity:k===actualDay?actualMins+1:0):0;
 const earliest=Math.max(targetStart+delay,lowerBound(day));
 const laterDay=days.slice(days.indexOf(day)+1).filter(k=>Number.isFinite(lowerBound(k)));
 // Weather/closure/access/comfort/budget: no assumption that waiting resolves it.
 // Reschedule is a conditional option on a later day; delay/change may move today.
 if(target&&planValidDuration(target.durationMinutes)){
  const moveDays=['change','delay30','delay60','delay120'].includes(reason)?[day,...laterDay]:laterDay;
  for(const moveDay of moveDays){
   const start=planSlot(moveDay,moveDay===day?Math.max(earliest,targetStart+30):Math.max(540,lowerBound(moveDay)),Number(target.durationMinutes),d,state.activities,exclude);
   if(start){choices.push({type:'move',title:'Move the existing activity',description:'Keep the same activity; verify it will be possible at the proposed time. No booking is changed.',day:moveDay,time:start,duration:Number(target.durationMinutes)});break;}
  }
 }
 // Weather, comfort, access and cost concerns use only flexible, non-verified ideas.
 // No guarantee of indoor space, step-free access, low cost or transport.
 const usedIds=new Set(state.activities.map(planIdentityActivity)),usedNames=new Set(state.activities.map(a=>planName(a.title)));
 let candidates=planIdeaCandidates(d).filter(p=>!usedIds.has(planIdentityIdea(p))&&!usedNames.has(planName(p.name))&&(!target||planName(p.name)!==planName(target.title)));
 if(['weather','comfort','access','budget'].includes(reason))candidates=candidates.filter(p=>p.kind==='generic'&&['food','relaxation','shopping'].includes(p.interest));
 if(['comfort','access'].includes(reason))candidates=candidates.filter(p=>p.duration<=60&&['food','relaxation'].includes(p.interest));
 if(reason==='weather')candidates=candidates.filter(p=>['food','relaxation'].includes(p.interest));
 if(reason==='budget')candidates=candidates.filter(p=>p.interest==='relaxation'||p.interest==='food');
 const ranked=candidates.sort((a,b)=>b.score-a.score||a.duration-b.duration||a.name.localeCompare(b.name));
 const seen=new Set();const suggestions=[];
 for(const p of ranked){
  if(seen.has(p.interest))continue;
  const time=planSlot(day,earliest,p.duration,d,state.activities,exclude);if(!time)continue;
  seen.add(p.interest);
  suggestions.push({type:target?'replace':'add',title:p.name,description:p.reason||'Matches your trip interests',day,time,duration:p.duration,category:p.interest,guideKey:guideForIndex(p.key)?.key||'',generic:p.kind==='generic',name:p.name});
  if(suggestions.length>=3)break;
 }
 // Prefer distinct categories; if only one category fits, never invent more.
 return [...suggestions,...choices];
}
function planBSignature(ctx){return JSON.stringify({trip:state.trip,activities:state.activities,dna:effectiveDna(),ctx,consent:personalisationEnabled(),learning:learningSignature(),commitments:companionPriorityProjection().windows});}
function pagePlanB(){
 if(journeyReadOnly())return '<section class="panel"><h2>Saved journey</h2><p>Plan B is available for active and future trips. View the saved trip or create a new one.</p><button class="btn" data-action="setTripView" data-arg="day">View saved trip</button></section>';

 if(!planBContext||planBContext.tripId!==state.trip.id)planBContext=planBInit();
 const ctx=planBContext,targets=planBTargets(),target=planBTarget(ctx),days=dateRange().map(dateKey);
 if(ctx.targetId&&!target){planBContext=planBInit(null,true);if(ctx.fromToday===true)planBContext.fromToday=true;return pagePlanB();}
 const options=planBChoices(ctx),projection=companionPriorityProjection();planBPreview={serial:String(++planBSerial),signature:planBSignature(ctx),options};
 const day=target?target.dayDate:ctx.day;
 return `<section class="panel planb-panel"><h2>Plan B · Change your plan</h2><p class="muted">Compare alternatives before changing your itinerary. Nothing changes until you confirm a choice.</p>
 <div class="card"><label><b>What needs to change?</b><select class="field" id="planBTarget" data-change="planBField" data-arg="target"><option value="open" ${!ctx.targetId?'selected':''}>Fill an open slot</option>${targets.map(({a,i})=>`<option value="${i}" ${ctx.targetId===a.id?'selected':''}>${esc(a.title||'Activity')} · ${esc(a.dayDate||'Unscheduled')} ${esc(a.startTime||'')}</option>`).join('')}</select></label>
 ${target?`<p class="muted">Current plan: ${esc(target.dayDate||'Unscheduled')} · ${esc(target.startTime||'Time not set')} · ${esc(target.durationMinutes||'Unknown')} min.</p>`:`<label><b>Day to plan</b><select class="field" id="planBDay" data-change="planBField" data-arg="day" ${days.length?'':'disabled'}>${days.length?days.map(k=>`<option value="${esc(k)}" ${ctx.day===k?'selected':''}>${esc(displayDate(k))}</option>`).join(''):'<option value="">Set trip dates first</option>'}</select></label>`}
 <label><b>Why are you changing it?</b><select class="field" id="planBReason" data-change="planBField" data-arg="reason">${Object.entries(PLAN_B_REASONS).map(([v,l])=>`<option value="${v}" ${ctx.reason===v?'selected':''}>${esc(l)}</option>`).join('')}</select></label></div>
 <div class="callout">${ctx.fromToday===true?'From Today: elapsed device-clock slots are excluded. Confirm destination time zone. ':''}${ctx.reason==='weather'?'For weather disruption, only consider a verified sheltered option if safe. ':ctx.reason==='budget'?'Prices are not known; check actual charges before choosing. ':ctx.reason==='access'?'Access and transport are not verified; confirm suitability before choosing. ':ctx.reason.startsWith('delay')?'Delay starts from the planned activity time (or 09:00 for an open slot), not live traffic. ':''}Estimated activity intervals only. Check actual time, weather, opening hours, bookings, costs, travel, terrain and accessibility yourself. If conditions are unsafe, do not travel.</div>
 ${companionPlanCheck(ctx,projection)}
 <h3>Compare options</h3>${!days.includes(day)?'<p class="muted">Set travel dates and assign the activity to a day for timed alternatives.</p>':''}
 ${options.length?options.map((o,i)=>`<article class="card planb-option"><div class="row"><h3>${esc(o.title)}</h3><span class="tag">${o.type==='postpone'?'Free time':o.type==='move'?'Move':o.generic?'Generic idea':o.type==='add'?'Add':'Alternative'}</span></div><p class="muted">${esc(o.description)}</p>${o.time?`<p><b>${esc(displayDate(o.day))} · ${esc(o.time)} · ${o.duration} min</b></p><p class="muted">Fits the checked intervals and declared limits; live travel time is unknown.</p>`:''}${companionOptionHint(o,projection)}<button class="btn ${o.type==='postpone'?'':'primary'}" data-action="applyPlanB" data-arg="${i}" data-arg2="${planBPreview.serial}">${o.type==='postpone'?'Postpone activity':o.type==='move'?'Review move':o.type==='replace'?'Review replacement':'Review addition'}</button>${['replace','add'].includes(o.type)?learningPanel({interest:o.category,duration:o.duration},o.description,o.guideKey):''}</article>`).join(''):'<div class="card"><b>No estimated option fits yet.</b><p>Keep the slot open, review timings and limits, or add a manual activity after checking conditions.</p></div>'}
 ${options.length&&options.every(o=>['move','postpone'].includes(o.type))?'<p class="muted">No distinct replacement fits the available time and choices. You can keep time free or review preferences.</p>':''}
 <div class="row planb-actions"><button class="btn" data-action="go" data-arg="trip">Keep my plan / My trip</button><button class="btn" data-action="go" data-arg="dna">Review Travel DNA</button></div><p class="footer">Local rule-based suggestions. No automatic travel changes, booking actions, or new data sharing.</p></section>`;
}
function applyPlanB(index,serial){if(journeyReadOnly())return false;
 if(entryPending||current!=='planb'||accountBusy()||!planBContext||!planBPreview||serial!==planBPreview.serial||!Number.isInteger(index)||index<0)return false;
 const ctx=planBContext,preview=planBPreview;
 if(preview.signature!==planBSignature(ctx)){alert('Your plan or preferences changed. Review updated options before applying.');go('planb',false,true);return false;}
 const fresh=planBChoices(ctx),choice=fresh[index];
 if(!choice||JSON.stringify(choice)!==JSON.stringify(preview.options[index])){alert('This option is no longer available. Review updated options.');go('planb',false,true);return false;}
 const target=planBTarget(ctx);
 if(choice.type!=='add'&&!target)return false;
 const summary=choice.type==='postpone'?'Postpone '+target.title+' and leave this time free?':choice.type==='move'?'Move '+target.title+' to '+choice.day+' at '+choice.time+'?':choice.type==='replace'?'Postpone '+target.title+' and add '+choice.title+' on '+choice.day+' at '+choice.time+'?':'Add '+choice.title+' on '+choice.day+' at '+choice.time+'?';
 const overlap=companionOptionOverlap(choice,companionPriorityProjection());
 if(!confirm(summary+(overlap?' Possible overlap with '+overlap+' opted-in commitment occurrence'+(overlap===1?'':'s')+'. Confirm your own arrangements.':'')+' This only updates your itinerary; it does not change bookings or priority deadlines.'))return false;
 // Recheck after confirmation; the existing persist guard also rejects stale local writes.
 if(preview.signature!==planBSignature(ctx)||JSON.stringify(planBChoices(ctx)[index])!==JSON.stringify(choice)){alert('The plan changed. Open Plan B again to review.');go('planb',false,true);return false;}
 const label=PLAN_B_REASONS[ctx.reason],now=new Date().toISOString();
 if(!commitRecordChange(()=>{
  if(choice.type==='move'){
   target.dayDate=choice.day;target.startTime=choice.time;target.timing=choice.time+' · '+(target.category||'activity');target.statusChangedAt=now;target.recommendationReason='Plan B: moved after '+label+'. Verify venue and route.';
  }else{
   if(target){target.status='Postponed';target.statusReason='Plan B: '+label+(choice.type==='replace'?' · alternative selected.':' · time left free.');target.completionConfirmed=false;target.statusChangedAt=now;}
   if(choice.type==='replace'||choice.type==='add')state.activities.push({id:id('act'),title:choice.name,guideKey:choice.guideKey||undefined,category:choice.category,dayDate:choice.day,startTime:choice.time,durationMinutes:choice.duration,timing:choice.time+' · Plan B',status:'Planned',recommendationReason:'Plan B: '+label+'. '+choice.description,generated:true});
  }
 })){alert('The change was not saved. Your previous plan is unchanged.');go('planb',false,true);return false;}
 // Existing focused-day and persistence mechanisms handle workspace isolation.
 const goDay=choice.day||(!dateRange().length?'':'__unassigned__');
 if(dayGroups().some(x=>x.key===goDay))rememberDay(goDay);
 tripView='day';tripDirty=false;tripNotice=choice.type==='move'?'Activity moved. Confirm current conditions before travelling.':choice.type==='postpone'?'Activity postponed. Time left free.':choice.type==='replace'?'Alternative added; original activity kept as postponed.':'Alternative added to your plan.';
 resetPlanB();go('trip',false,true,true);return true;
}

/* PR-014E: optional, bounded, offline itinerary optimisation.
   The only movable rows are explicitly selected, dated future Planned activities.
   Same-locality text is a grouping hint, never a verified route, distance or ETA.
   Preview is transient, scoped to the rendered current trip, and rechecked on apply. */
const OPT_MAX_SELECTED=12,OPT_MAX_ELIGIBLE=60,OPT_MAX_DAY_ROWS=30;
let itineraryPreview=null,itinerarySerial=0,itineraryOpen=false;
function resetItineraryPreview(){itineraryPreview=null;}
function resetItineraryEditor(){resetItineraryPreview();itineraryOpen=false;}
function itineraryArea(a){
 const destination=journeyNorm(state.trip.destination);
 if(!destination||destination==='destination to be confirmed')return null;
 if(validExperience(a.experience)){
  const v=a.experience;
  if(journeyNorm(v.destination)!==destination||!v.area)return null;
  const label=v.area.split(',')[0].trim();
  return label?{key:journeyNorm(label),label,source:'Your locality'}:null;
 }
 // Do not infer a guide from an arbitrary title in this optimiser.
 const g=a.guideKey&&guideByKey(a.guideKey);
 if(!g||!guideInTrip(g)||!g.area)return null;
 const label=g.area.split(',')[0].trim();
 return label?{key:journeyNorm(label),label,source:'Catalogue locality'}:null;
}
function itineraryTripReady(){
 return !entryPending&&!accountBusy()&&!storageReadFailed&&validExperienceId(state.trip.id)
  &&!state.tripArchive.some(e=>e.trip.id===state.trip.id)
  &&['active','upcoming'].includes(journeyStatus(state.trip))
  &&!!journeyDestination()&&journeyNorm(state.trip.destination)!=='destination to be confirmed';
}
function itineraryEligible(){
 if(!itineraryTripReady())return [];
 const today=dateKey(new Date()),days=new Set(dateRange().map(dateKey)),counts=new Map(),d=effectiveDna();
 for(const a of state.activities)counts.set(a.id,(counts.get(a.id)||0)+1);
 return state.activities.filter(a=>{
  if(a.status!=='Planned'||a.completionConfirmed===true||Object.hasOwn(a,'experienceReview')||
     !validExperienceId(a.id)||counts.get(a.id)!==1||!days.has(a.dayDate)||a.dayDate<=today||
     planMins(a.startTime)===null||!planValidDuration(a.durationMinutes)||
     planMins(a.startTime)+Number(a.durationMinutes)>1440||
     (d.visit&&Number(a.durationMinutes)>Number(d.visit)))return false;
  if(validExperience(a.experience)&&journeyNorm(a.experience.destination)!==journeyNorm(state.trip.destination))return false;
  const g=a.guideKey&&guideByKey(a.guideKey);
  return !a.guideKey||!!g&&guideInTrip(g)&&!guideComfortLimit(placeSeed[g.index],d);
 }).sort((a,b)=>a.dayDate.localeCompare(b.dayDate)||a.startTime.localeCompare(b.startTime)||a.id.localeCompare(b.id));
}
function itineraryEntry(){
 return '<div class="card"><div class="row" style="flex-wrap:wrap"><div><b>Review your plan</b><br><small class="muted">Compare locality groups, time windows and planning gaps.</small></div><button class="btn" type="button" data-action="openItineraryOptimizer">Optimise itinerary</button></div><div id="itineraryPanel"></div></div>';
}
function itineraryPanel(){
 const intro='<p class="muted">Choose future activities whose date and time can change. Unselected activities, today and earlier days, and completed, skipped, postponed or previously reviewed visits stay untouched. Confirm reservations and opening hours yourself.</p>';
 const eligible=itineraryEligible();
 let body=intro;
 if(!itineraryTripReady())body+='<p class="muted">Save a destination and valid trip dates for an active or upcoming trip first.</p>';
 else if(!eligible.length)body+='<p class="muted">No flexible future activities with valid dates, times and durations are available. Add or edit activities first.</p>';
 else if(eligible.length>OPT_MAX_ELIGIBLE)body+='<p class="muted">This trip has too many eligible activities for the offline optimiser. Review individual days or use Plan B.</p>';
 else{
  body+='<div id="itineraryOptions"><div class="grid"><label for="itineraryStart">Earliest start for flexible activities<input class="field" id="itineraryStart" type="time" value="09:00"></label><label for="itineraryEnd">Latest finish for flexible activities<input class="field" id="itineraryEnd" type="time" value="19:00"></label></div><p class="muted">Select 1–'+OPT_MAX_SELECTED+' flexible activities. Keep appointments, booked visits and other fixed times unchecked.</p>'+
   eligible.map(a=>{const l=itineraryArea(a);return '<label class="card" style="margin:8px 0;overflow-wrap:anywhere"><input type="checkbox" name="itineraryFlexible" value="'+esc(a.id)+'"> <b>'+esc(a.title||'Untitled activity')+'</b><br><small class="muted">'+esc(displayDate(a.dayDate)+' · '+a.startTime+' · '+Number(a.durationMinutes)+' min'+(l?' · '+l.label+' ('+l.source+')':' · Locality unknown'))+'</small></label>';}).join('')+
   '<button class="btn primary" type="button" data-action="previewItinerary">Compare suggested itinerary</button></div><div id="itineraryResult" role="status" aria-live="polite"></div>';
 }
 return '<div style="margin-top:12px">'+body+'<p class="muted">Uses saved locality labels and estimated activity durations, not maps, journey times, current prices or live availability. No activity is added or removed. Review transport and costs against your budget preference.</p><button type="button" class="btn" data-action="closeItineraryOptimizer">Close options</button></div>';
}
function openItineraryOptimizer(){if(journeyReadOnly())return false;
 if(current!=='trip'||tripView!=='overview'||entryPending||accountBusy()||navMoving||tripDirty)return false;
 resetItineraryEditor();
 const el=document.getElementById('itineraryPanel');
 if(!el||!renderMarkup(el,itineraryPanel()))return false;
 itineraryOpen=true;return true;
}
function closeItineraryOptimizer(){
 if(current!=='trip'||tripView!=='overview')return false;
 resetItineraryEditor();const el=document.getElementById('itineraryPanel');return !!el&&renderMarkup(el,'');
}
function itineraryOptions(){
 const panel=document.getElementById('itineraryOptions'),start=document.getElementById('itineraryStart'),end=document.getElementById('itineraryEnd');
 if(!panel||!start||!end||typeof panel.querySelectorAll!=='function')return null;
 return {ids:Array.from(panel.querySelectorAll('input[name="itineraryFlexible"]:checked'),el=>el.value),start:start.value,end:end.value};
}
function itinerarySignature(){
 return JSON.stringify({trip:state.trip,activities:state.activities,dna:effectiveDna(),today:dateKey(new Date()),account:inAccountMode(),sample:demoMode,temporary:temporaryMode});
}
function itineraryRow(a){
 return {id:a.id,day:a.dayDate,start:planMins(a.startTime),duration:Number(a.durationMinutes),area:itineraryArea(a),title:a.title||'Untitled activity'};
}
function itinerarySorted(rows){return rows.slice().sort((a,b)=>a.start-b.start||String(a.id||'').localeCompare(String(b.id||'')));}
function itineraryDayLoad(rows,gap){return rows.reduce((n,a)=>n+a.duration,0)+Math.max(0,rows.length-1)*gap;}
function itineraryValidDay(rows,gap,limit){
 if(rows.length>OPT_MAX_DAY_ROWS||rows.some(a=>a.start===null||!Number.isInteger(a.start)||a.start<0||!planValidDuration(a.duration)||a.start+a.duration>1440))return false;
 const sorted=itinerarySorted(rows);
 return itineraryDayLoad(rows,gap)<=limit&&sorted.every((a,i)=>!i||a.start>=sorted[i-1].start+sorted[i-1].duration+gap);
}
function itineraryMetrics(byDay,gap,original){
 let spread=0,switches=0,peak=0,moved=0,shift=0,unknown=0;
 const originalMap=new Map(original.map(a=>[a.id,a]));
 for(const rows of byDay.values()){
  const sorted=itinerarySorted(rows);
  spread+=new Set(sorted.filter(a=>a.area).map(a=>a.area.key)).size;
  peak=Math.max(peak,itineraryDayLoad(sorted,gap));
  sorted.forEach((a,i)=>{
   if(!a.area)unknown++;
   // Unknown areas break the comparison. Never infer distance across them.
   if(i&&a.area&&sorted[i-1].area&&a.area.key!==sorted[i-1].area.key)switches++;
   const prev=originalMap.get(a.id);
   if(a.flexible===true&&prev&&(a.day!==prev.day||a.start!==prev.start)){moved++;shift+=Math.abs(a.start-prev.start)+(a.day!==prev.day?1440:0);}
  });
 }
 return {spread,switches,peak,moved,shift,unknown};
}
function itineraryCompare(a,b){
 for(const k of ['spread','switches','peak','moved','shift'])if(a[k]!==b[k])return a[k]-b[k];
 return 0;
}
function itineraryFitSlot(rows,day,item,from,to,target,earliest,gap,limit,mode){
 const lower=Math.max(from,earliest),upper=to-item.duration;
 if(upper<lower||itineraryDayLoad(rows,gap)+item.duration+(rows.length?gap:0)>limit)return null;
 const allowed=t=>Number.isInteger(t)&&t>=lower&&t<=upper&&rows.every(a=>t>=a.start+a.duration+gap||t+item.duration+gap<=a.start);
 // Exact original slot and edges as well as a bounded 15-minute grid; no guessed route timings.
 const candidates=new Set([lower,target,...rows.map(a=>a.start+a.duration+gap)]);
 for(let t=Math.ceil(lower/15)*15;t<=upper;t+=15)candidates.add(t);
 const fit=[...candidates].filter(allowed).sort((a,b)=>mode==='early'?a-b:Math.abs(a-target)-Math.abs(b-target)||a-b);
 return fit.length?{...item,day,start:fit[0],flexible:true}:null;
}
function itineraryPlan(options){
 const reject=message=>({ok:false,message});
 if(!itineraryTripReady())return reject('Save a destination and dates for an upcoming or active trip.');
 if(!options||!Array.isArray(options.ids)||options.ids.length<1||options.ids.length>OPT_MAX_SELECTED||new Set(options.ids).size!==options.ids.length||!options.ids.every(validExperienceId))return reject('Select 1–'+OPT_MAX_SELECTED+' distinct flexible activities.');
 const from=planMins(options.start),to=planMins(options.end);
 if(from===null||to===null||to<=from)return reject('Choose a valid planning window with finish after start.');
 const eligible=itineraryEligible();
 if(eligible.length>OPT_MAX_ELIGIBLE)return reject('Too many eligible activities for this offline comparison.');
 const eligibleIds=new Set(eligible.map(a=>a.id)),ids=new Set(options.ids);
 if(options.ids.some(x=>!eligibleIds.has(x)))return reject('A selected activity is no longer eligible. Refresh the comparison.');
 const selected=eligible.filter(a=>ids.has(a.id)).map(itineraryRow),days=[...new Set(selected.map(a=>a.day))];
 const d=effectiveDna(),gap=Number(d.buffer||30),limit=Number(d.daily||600);
 const fixed=new Map(days.map(day=>[day,[]]));
 for(const a of state.activities)if(fixed.has(a.dayDate)&&!ids.has(a.id)&&planActive(a))fixed.get(a.dayDate).push(itineraryRow(a));
 if(days.some(day=>!itineraryValidDay(fixed.get(day),gap,limit)))return reject('A fixed activity has an unknown time, overlap, insufficient gap or daily load conflict. Review that day manually first.');
 if(days.some(day=>fixed.get(day).length+selected.filter(a=>a.day===day).length>OPT_MAX_DAY_ROWS))return reject('Too many activities on a selected day. Review that day manually first.');
 const original=new Map(days.map(day=>[day,[...fixed.get(day),...selected.filter(a=>a.day===day).map(a=>({...a,flexible:true}))]]));
 const before=itineraryMetrics(original,gap,selected);
 const originalFits=days.every(day=>itineraryValidDay(original.get(day),gap,limit))&&selected.every(a=>a.start>=from&&a.start+a.duration<=to);
 // Preserve the number of flexible activities per original selected day. Search swaps
 // among selected slots only, not new days, and keep all fixed anchors.
 const slots=selected.map(a=>({day:a.day,target:a.start}));
 function schedule(order,mode){
  const rows=new Map(days.map(day=>[day,fixed.get(day).slice()]));
  const perDayLast=new Map();
  for(let i=0;i<slots.length;i++){
   const slot=slots[i],item=order[i],dayRows=rows.get(slot.day);
   const candidate=itineraryFitSlot(dayRows,slot.day,item,from,to,slot.target,perDayLast.get(slot.day)??from,gap,limit,mode);
   if(!candidate)return null;
   dayRows.push(candidate);perDayLast.set(slot.day,candidate.start+candidate.duration+gap);
  }
  if(days.some(day=>!itineraryValidDay(rows.get(day),gap,limit)))return null;
  return {rows,order,metrics:itineraryMetrics(rows,gap,selected)};
 }
 function bestSchedule(order){
  const choices=['near','early'].map(mode=>schedule(order,mode)).filter(Boolean);
  return choices.sort((a,b)=>itineraryCompare(a.metrics,b.metrics))[0]||null;
 }
 // Start with the original order and a locality-grouped seed; explore up to
 // three deterministic best-improving swap rounds. Not an exhaustive route solver.
 const grouped=selected.slice().sort((a,b)=>(a.area?.key||'~').localeCompare(b.area?.key||'~')||a.day.localeCompare(b.day)||a.start-b.start||a.id.localeCompare(b.id));
 let best=[bestSchedule(selected),bestSchedule(grouped)].filter(Boolean).sort((a,b)=>itineraryCompare(a.metrics,b.metrics))[0]||null;
 let order=best?best.order:selected;
 for(let round=0;round<3;round++){
  let next=best;
  for(let i=0;i<order.length;i++)for(let j=i+1;j<order.length;j++){
   const candidateOrder=order.slice();[candidateOrder[i],candidateOrder[j]]=[candidateOrder[j],candidateOrder[i]];
   const choice=bestSchedule(candidateOrder);
   if(choice&&(!next||itineraryCompare(choice.metrics,next.metrics)<0))next=choice;
  }
  if(!next||next===best)break;best=next;order=best.order;
 }
 if(!best)return reject('No complete suggestion fits the selected planning window, fixed activities and estimated limits. Widen the window or select fewer activities. Nothing was changed.');
 if(originalFits&&itineraryCompare(best.metrics,before)>=0)return reject('Your selected activities already fit the window and buffers. No better locality grouping or daily balance was found. Nothing was changed.');
 const byId=new Map([...best.rows.values()].flat().filter(a=>a.flexible).map(a=>[a.id,a]));
 const changes=selected.map(a=>({id:a.id,title:a.title,area:a.area,fromDay:a.day,fromTime:planClock(a.start),day:byId.get(a.id).day,time:planClock(byId.get(a.id).start)})).filter(a=>a.fromDay!==a.day||a.fromTime!==a.time);
 if(!changes.length)return reject('No useful change was found. Your itinerary remains unchanged.');
 return {ok:true,changes,before,after:best.metrics,gap,limit,originalFits,days:days.map(day=>({day,before:itineraryDayLoad(original.get(day),gap),after:itineraryDayLoad(best.rows.get(day),gap)}))};
}
function itineraryCanAct(){return itineraryOpen&&current==='trip'&&tripView==='overview'&&!navMoving&&!tripDirty&&itineraryTripReady();}
function itineraryResult(markup){
 const el=document.getElementById('itineraryResult');
 return !!el&&renderMarkup(el,markup);
}
function previewItinerary(){if(journeyReadOnly())return false;
 resetItineraryPreview();
 if(!itineraryCanAct())return false;
 const options=itineraryOptions(),plan=itineraryPlan(options);
 if(!plan.ok){itineraryResult('<p class="callout">'+esc(plan.message)+'</p>');return false;}
 const serial=String(++itinerarySerial),scope=state,signature=itinerarySignature();
 const rows=plan.changes.map(x=>'<div class="card" style="margin:8px 0;overflow-wrap:anywhere"><b>'+esc(x.title)+'</b><p class="muted">'+esc(displayDate(x.fromDay)+' · '+x.fromTime+' → '+displayDate(x.day)+' · '+x.time)+'</p>'+(x.area?'<small>'+esc(x.area.label+' · '+x.area.source)+'</small>':'<small>Locality unknown; time-only placement.</small>')+'</div>').join('');
 const loads=plan.days.map(x=>'<li>'+esc(displayDate(x.day)+': '+x.before+' → '+x.after+' min (activities + minimum gaps)')+'</li>').join('');
 const message='<h3>Review suggested changes</h3><p>'+esc(plan.changes.length+' activity change(s) · '+plan.gap+' min minimum gap · '+plan.limit+' min estimated daily limit')+'</p>'+
 '<p class="muted">Distinct known locality groups across selected days: '+plan.before.spread+' → '+plan.after.spread+'. Transitions between adjacent known, different localities: '+plan.before.switches+' → '+plan.after.switches+'. '+plan.after.unknown+' activity localities are unknown. '+(plan.originalFits?'Original timing fits the estimated constraints.':'Original timing falls outside one or more selected constraints.')+'</p>'+
 '<ul>'+loads+'</ul>'+rows+'<p class="muted">Only these date/time fields will change. Confirm actual routes, rest, costs, opening hours and bookings. Locality matches do not prove proximity.</p><div class="row"><button class="btn primary" type="button" data-action="applyItinerary" data-arg="'+serial+'">Apply suggested itinerary</button><button class="btn" type="button" data-action="cancelItinerary">Cancel comparison</button></div>';
 if(!itineraryResult(message))return false;
 itineraryPreview={serial,scope,options,signature,plan};
 return true;
}
function cancelItinerary(){if(current!=='trip'||tripView!=='overview')return false;resetItineraryPreview();return itineraryResult('<p class="muted">Comparison cancelled. No itinerary changes were saved.</p>');}
function applyItinerary(serial){if(journeyReadOnly())return false;
 const p=itineraryPreview;
 if(!p||p.serial!==serial||!itineraryCanAct())return false;
 const stillValid=()=>itineraryCanAct()&&state===p.scope&&itinerarySignature()===p.signature&&JSON.stringify(itineraryOptions())===JSON.stringify(p.options)&&JSON.stringify(itineraryPlan(p.options))===JSON.stringify(p.plan);
 const stale=()=>{resetItineraryPreview();itineraryResult('<p class="callout">The trip or selected options changed. Compare again before applying. Nothing was saved.</p>');return false;};
 if(!stillValid())return stale();
 if(!confirm('Apply '+p.plan.changes.length+' reviewed date/time change(s)? Only selected flexible activities will move. Bookings and other activities will not change.'))return false;
 if(!stillValid())return stale();
 if(!commitRecordChange(()=>{
  for(const c of p.plan.changes){
   const a=state.activities.find(x=>x.id===c.id);
   a.dayDate=c.day;
   if(a.startTime!==c.time){a.startTime=c.time;a.timing=c.time+' · '+(a.category||'activity');}
  }
 })){resetItineraryPreview();itineraryResult('<p class="callout">Saving was blocked. Your original itinerary is unchanged. Compare again after resolving the storage issue.</p>');return false;}
 resetItineraryPreview();
 tripNotice='Suggested itinerary applied. '+p.plan.changes.length+' flexible activity change(s). Confirm actual travel conditions.'+(inAccountMode()?' Choose Save to account to sync.':'');
 return go('trip',false,false,true);
}

/* PR-010B: pilot reports. Explicit, editable, memory-only handoff; no owner inbox,
   telemetry, automatic uploads, live data or private travel-record export. */
/* PR-P02: local-only priority recurrence, completion and snooze. Calendar dates
   stay anchored to the entered date; no notification delivery or execution. */
const PRIORITY_CATEGORIES=Object.freeze({family:'Family care',financial:'Bills & financial reminders',personal:'Personal commitments',other:'Other'});
const PRIORITY_RECURRENCE=Object.freeze({once:'One time',daily:'Daily',weekly:'Weekly',monthly:'Monthly',quarterly:'Quarterly',yearly:'Yearly'});
const PRIORITY_IMPORTANCE=Object.freeze({high:'High',normal:'Normal',low:'Low'});
const PRIORITY_LIMIT=200,PRIORITY_HISTORY_LIMIT=1000;
let priorityEditor=null,priorityNotice='';
function priorityId(v){return typeof v==='string'&&/^priority-[A-Za-z0-9-]{1,100}$/.test(v);}
function priorityText(v,max,required=false){return typeof v==='string'&&v.length<=max&&v===v.trim()&&(!required||!!v)&&!/[\x00-\x1f\x7f]/.test(v);}
function priorityDate(v){return typeof v==='string'&&v>='1900-01-01'&&v<='9999-12-31'&&validDateValue(v);}
function priorityTime(v){return typeof v==='string'&&validClock(v);}
function priorityExact(obj,keys){return plainRecord(obj)&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));}
function priorityTimestamp(v){
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v))return false;
 const d=new Date(v);return Number.isFinite(d.getTime())&&d.toISOString()===v&&priorityDate(v.slice(0,10));
}
// UTC is used only for civil calendar arithmetic, never for local reminder times.
function priorityScheduledDate(p,index){
 if(!Number.isSafeInteger(index)||index<0||!priorityDate(p.dueDate)||!Object.hasOwn(PRIORITY_RECURRENCE,p.recurrence))return '';
 if(p.recurrence==='once')return index===0?p.dueDate:'';
 const [year,month,day]=p.dueDate.split('-').map(Number);
 const months={monthly:1,quarterly:3,yearly:12}[p.recurrence];
 if(months){
  const offset=year*12+month-1+months*index;
  const y=Math.floor(offset/12),m=offset%12;
  if(y<1900||y>9999)return '';
  const last=new Date(Date.UTC(y,m+1,0)).getUTCDate();
  return String(y).padStart(4,'0')+'-'+String(m+1).padStart(2,'0')+'-'+String(Math.min(day,last)).padStart(2,'0');
 }
 const d=new Date(Date.parse(p.dueDate+'T00:00:00Z')+index*(p.recurrence==='weekly'?7:1)*86400000);
 if(!Number.isFinite(d.getTime())||d.getUTCFullYear()>9999)return '';
 return d.toISOString().slice(0,10);
}
function priorityCompletionRows(p){return p.occurrences?.completed||[];}
function priorityOccurrence(p){
 const done=new Set(priorityCompletionRows(p).map(c=>c.dueDate));
 // At most completed.length + 1 calendar calculations; no elapsed-time scan.
 for(let i=0;i<=done.size;i++){
  const dueDate=priorityScheduledDate(p,i);
  if(!dueDate)return null;
  if(!done.has(dueDate)){
   const snooze=p.occurrences?.snooze;
   return {dueDate,dueTime:p.dueTime,snooze:snooze?.dueDate===dueDate?snooze:null};
  }
 }
 return null;
}
function priorityLocalMinute(now=new Date()){return dateKey(now)+'T'+String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');}
function priorityEffective(o){return o.snooze?o.snooze.date+'T'+o.snooze.time:o.dueDate+'T'+(o.dueTime||'23:59');}
function priorityStatus(p,now=new Date(),o=priorityOccurrence(p)){
 if(!o)return p.recurrence==='once'?'Completed':'Schedule finished';
 const current=priorityLocalMinute(now),effective=priorityEffective(o);
 if(o.snooze&&effective>current)return 'Snoozed';
 if(effective<current)return 'Overdue';
 return effective.slice(0,10)===current.slice(0,10)?'Due today':'Upcoming';
}
function validPriorityOccurrences(p){
 if(!Object.hasOwn(p,'occurrences'))return true;
 const o=p.occurrences;
 if(!priorityExact(o,['completed','snooze'])||!Array.isArray(o.completed)||o.completed.length>PRIORITY_HISTORY_LIMIT)return false;
 const seen=new Set();
 for(const c of o.completed){
  if(!priorityExact(c,['dueDate','dueTime','completedAt'])||!priorityDate(c.dueDate)||!priorityTime(c.dueTime)||!priorityTimestamp(c.completedAt)||seen.has(c.dueDate))return false;
  seen.add(c.dueDate);
 }
 if(o.snooze===null)return true;
 const z=o.snooze;
 return priorityExact(z,['dueDate','date','time'])&&priorityDate(z.dueDate)&&priorityDate(z.date)&&priorityTime(z.time)&&!!z.time&&
  priorityOccurrence(p)?.dueDate===z.dueDate&&z.date+'T'+z.time>z.dueDate+'T'+(p.dueTime||'00:00');
}
function validPriority(p){
 const keys=['id','title','category','dueDate','dueTime','recurrence','importance','travelRelevant','notes','archived'];
 return plainRecord(p)&&priorityExact(p,[...keys,...(Object.hasOwn(p,'occurrences')?['occurrences']:[]),...(Object.hasOwn(p,'journeyId')?['journeyId']:[])])&&
 (!Object.hasOwn(p,'journeyId')||(priorityText(p.journeyId,240,true)&&p.recurrence==='once'&&p.travelRelevant===true))&&
 priorityId(p.id)&&priorityText(p.title,100,true)&&typeof p.category==='string'&&Object.hasOwn(PRIORITY_CATEGORIES,p.category)&&
 priorityDate(p.dueDate)&&priorityTime(p.dueTime)&&typeof p.recurrence==='string'&&Object.hasOwn(PRIORITY_RECURRENCE,p.recurrence)&&
 typeof p.importance==='string'&&Object.hasOwn(PRIORITY_IMPORTANCE,p.importance)&&
 typeof p.travelRelevant==='boolean'&&priorityText(p.notes,300)&&typeof p.archived==='boolean'&&validPriorityOccurrences(p);
}
function validPriorities(rows){return Array.isArray(rows)&&rows.length<=PRIORITY_LIMIT&&rows.every(validPriority)&&new Set(rows.map(p=>p.id)).size===rows.length;}
function priorityRows(){return state.priorities||[];}
function priorityJourney(p){
 if(!p.journeyId)return null;
 const matches=journeyEntries().filter(e=>e.trip.id===p.journeyId);
 return matches.length===1?matches[0]:null;
}
function priorityPastJourney(p,now=dateKey(new Date())){
 if(!p.journeyId)return false;
 const e=priorityJourney(p);return !e||journeyReadOnly(e.trip,now);
}
function priorityJourneyChoices(p){
 const choices=Object.create(null);choices['']='Personal / not linked';
 const entries=journeyEntries();
 for(const e of entries)if(priorityText(e.trip.id,240,true)&&entries.filter(x=>x.trip.id===e.trip.id).length===1)choices[e.trip.id]=(e.trip.name||e.trip.destination||'Journey')+' · '+journeyDateText(e.trip);
 if(p.journeyId&&!Object.hasOwn(choices,p.journeyId))choices[p.journeyId]='Saved journey unavailable · keep link';
 return choices;
}
function priorityJourneyHistory(t){
 if(!priorityLocalMode()||!t.id)return '';
 const rows=priorityRows().filter(p=>p.journeyId===t.id&&priorityJourney(p)?.trip===t);
 return rows.length?'<details class="card"><summary>Journey priorities ('+rows.length+')</summary>'+rows.map(p=>'<p><b>'+esc(p.title)+'</b> · '+esc(p.dueDate)+' · '+esc(p.archived?'Archived':priorityOccurrence(p)?'Outstanding':'Completed')+'</p>').join('')+'<button class="btn" data-action="go" data-arg="priorities">My Priorities</button></details>':'';
}
function priorityJourneyLabel(p){
 if(!p.journeyId)return p.travelRelevant?'Not linked to a specific journey':'Personal / not linked';
 const e=priorityJourney(p);return e?(e.trip.name||e.trip.destination||'Journey')+' · '+journeyDateText(e.trip):'Saved journey unavailable · review association';
}
function priorityLocalMode(){return !inAccountMode()||demoMode||temporaryMode;}
function priorityCanEdit(){return current==='priorities'&&!entryPending&&!navMoving&&!accountBusy()&&priorityLocalMode()&&(!storageReadFailed||demoMode||temporaryMode);}
function resetPrioritiesEditor(){priorityEditor=null;priorityNotice='';}
function priorityDraftPrompt(){return current==='priorities'&&priorityEditor?'Discard the open priority form? Unsaved changes will not be kept.':'';}
function priorityCanLeave(){const prompt=priorityDraftPrompt();return !prompt||confirm(prompt);}
function priorityHomeCard(){
 if(!priorityTodayAvailable())return '';
 const m=priorityTodayModel(),overdue=m.visible.filter(x=>x.status==='Overdue').length,due=m.visible.length-overdue,past=priorityRows().filter(p=>!p.archived&&priorityPastJourney(p)&&priorityOccurrence(p)).length;
 return '<section class="card ux-overview"><div class="row ux-wrap"><div><h3>My Priorities</h3><p class="muted">Your commitments at a glance</p></div><span class="tag">'+m.visible.length+' visible today</span></div>'+
 (priorityRows().some(p=>!p.archived)?'<div class="ux-metrics"><div><b>'+overdue+'</b><span>Overdue</span></div><div><b>'+due+'</b><span>Due today</span></div><div><b>'+m.snoozed+'</b><span>Snoozed due items</span></div></div>':'<p class="muted">No active commitments yet. Add one whenever you need a reminder.</p>')+
 (m.dismissed?'<p class="muted">'+m.dismissed+' dismissed for this session.</p>':'')+(past?'<p class="muted">'+past+' past journey priority item(s) to review in My Priorities.</p>':'')+
 '<div class="row ux-wrap ux-actions"><button class="btn primary" data-action="openPriorityToday">Today’s priorities</button><button class="btn" data-action="go" data-arg="priorities">My Priorities →</button></div></section>';
}
function prioritySelect(key,label,choices,selected){
 return '<label for="'+key+'">'+label+'</label><select id="'+key+'" class="field">'+Object.entries(choices).map(([k,v])=>'<option value="'+esc(k)+'" '+(selected===k?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select>';
}
function priorityForm(){
 if(!priorityEditor)return '';
 const p=priorityEditor.original||{title:'',category:'family',dueDate:'',dueTime:'',recurrence:'once',importance:'normal',travelRelevant:false,notes:''};
 return '<section class="card record-form"><div class="row"><h3>'+ (priorityEditor.original?'Edit priority':'New priority')+'</h3><button type="button" class="btn" data-action="priorityCancel">Cancel</button></div>'+
 '<form id="priorityForm" data-submit="savePriority" novalidate>'+
 '<label for="priorityTitle">Priority title *</label><input class="field" id="priorityTitle" type="text" maxlength="100" autocomplete="off" required value="'+esc(p.title)+'" placeholder="e.g. Review electricity bill">'+
 prioritySelect('priorityCategory','Category',PRIORITY_CATEGORIES,p.category)+
 '<div><label for="priorityDate">Due date *</label><input class="field" id="priorityDate" type="date" min="1900-01-01" max="9999-12-31" required value="'+esc(p.dueDate)+'"></div><div><label for="priorityTime">Due time (optional)</label><input class="field" id="priorityTime" type="time" value="'+esc(p.dueTime)+'"></div>'+
 prioritySelect('priorityRecurrence','Repeat',PRIORITY_RECURRENCE,p.recurrence)+
 prioritySelect('priorityJourney','Related to (optional · one-time priorities)',priorityJourneyChoices(p),p.journeyId||'')+
 '<p class="muted">Repeat is anchored to the due date. Editing the date, time or repeat clears the pending snooze; completed dates stay in history and will not be counted twice.</p>'+
 '<details class="card ux-detail" '+(priorityEditor.original?'open':'')+'><summary>Optional details: importance, travel relevance and notes</summary>'+prioritySelect('priorityImportance','Importance',PRIORITY_IMPORTANCE,p.importance)+
 '<label class="ui-check"><input type="checkbox" id="priorityTravel" '+(p.travelRelevant?'checked':'')+'> Relevant to my travel plans (opt in)</label>'+
 '<label for="priorityNotes">Notes (optional)</label><input class="field" type="text" id="priorityNotes" maxlength="300" autocomplete="off" value="'+esc(p.notes)+'"><p class="muted">Use generic titles and notes. Do not include medical details, bank or account numbers, credentials, addresses or private family information.</p></details>'+
 '<p class="muted" id="priorityError" role="alert"></p><button type="submit" class="btn primary">Save priority</button></form></section>';
}
function priorityList(rows){
 const order={high:0,normal:1,low:2},now=new Date();
 return rows.map(p=>({p,o:priorityOccurrence(p)})).sort((a,b)=>
  Number(!a.o)-Number(!b.o)||(a.o&&b.o?priorityEffective(a.o).localeCompare(priorityEffective(b.o)):0)||order[a.p.importance]-order[b.p.importance]||a.p.id.localeCompare(b.p.id)).map(({p,o})=>{
  const due=o?o.dueDate+(o.dueTime?' · '+o.dueTime:' · Time not set'):p.dueDate+(p.dueTime?' · '+p.dueTime:' · Time not set');
  const disabled=!priorityCanEdit()||!!priorityEditor, canAct=!!o&&!p.archived&&!disabled;
  const action=(name,label,cls='',occurrence=false)=>'<button class="btn '+cls+'" type="button" data-action="'+name+'" data-arg="'+esc(p.id)+'" '+(occurrence?'data-arg2="'+esc(o.dueDate)+'" ':'')+((occurrence?!canAct:disabled)?'disabled':'')+'>'+label+'</button>';
  const history=priorityCompletionRows(p);
  const status=p.archived?'Archived':priorityPastJourney(p,dateKey(now))?(o?'Past journey · to review':'Completed'):priorityStatus(p,now,o);
  const snoozeDateId='prioritySnoozeDate-'+p.id,snoozeTimeId='prioritySnoozeTime-'+p.id;
  const historyMarkup=history.length?'<details class="card"><summary>Completion history ('+history.length+')</summary>'+history.slice().reverse().map(c=>
   '<p><b>'+esc(c.dueDate+(c.dueTime?' · '+c.dueTime:''))+'</b><br><small class="muted">Marked complete: '+esc(new Date(c.completedAt).toLocaleString())+'</small></p>').join('')+'</details>':'';
  return '<article class="card ux-priority-row" style="overflow-wrap:anywhere"><div class="row ux-wrap"><div style="min-width:0"><h3>'+esc(p.title)+'</h3><p class="muted">'+esc(PRIORITY_CATEGORIES[p.category])+' · '+esc(PRIORITY_IMPORTANCE[p.importance])+' importance</p></div><span class="tag">'+esc(status)+'</span></div>'+
  '<p><b>'+(o?'Scheduled occurrence: ':'Original due date: ')+'</b>'+esc(due)+'</p>'+
  (o?.snooze?'<p><b>Snoozed until:</b> '+esc(o.snooze.date+' · '+o.snooze.time)+'</p>':'')+
  '<p>'+esc(PRIORITY_RECURRENCE[p.recurrence])+' · '+(p.travelRelevant?'Travel relevance on':'Travel relevance off')+'</p><p class="muted">'+esc(priorityJourneyLabel(p))+'</p>'+
  '<div class="row ux-wrap ux-actions">'+action('priorityEdit','Edit')+
  (o&&!p.archived?(history.length>=PRIORITY_HISTORY_LIMIT?'<p class="callout">Completion history limit reached. History is retained. Back up your data and create a new priority for further occurrences.</p>':action('priorityComplete','Mark complete','primary',true)):'')+'</div>'+
  '<details class="ux-detail"><summary>More details and actions'+(history.length?' · '+history.length+' completed':'')+'</summary>'+
  (p.recurrence!=='once'?'<p class="muted">Repeat from '+esc(p.dueDate)+(p.dueTime?' · '+esc(p.dueTime):'')+'</p>':'')+(p.notes?'<p>'+esc(p.notes)+'</p>':'')+
  (o&&!p.archived&&!priorityPastJourney(p,dateKey(now))?'<details class="card"><summary>Snooze occurrence</summary><p class="muted">Choose a later local date and time for this occurrence only. Future repeat dates do not move.</p>'+
  '<label for="'+esc(snoozeDateId)+'">Snooze until date</label><input class="field" type="date" id="'+esc(snoozeDateId)+'" min="1900-01-01" max="9999-12-31" value="'+esc(o.snooze?.date||'')+'" '+(!canAct?'disabled':'')+'>'+
  '<label for="'+esc(snoozeTimeId)+'">Snooze until time</label><input class="field" type="time" id="'+esc(snoozeTimeId)+'" value="'+esc(o.snooze?.time||'')+'" '+(!canAct?'disabled':'')+'>'+
  '<div class="row" style="flex-wrap:wrap">'+action('prioritySnooze','Save snooze','',true)+(o.snooze?action('priorityUnsnooze','Clear snooze','',true):'')+'</div></details>':'')+
  historyMarkup+'<div class="row ux-wrap">'+action(p.archived?'priorityRestore':'priorityArchive',p.archived?'Restore':'Archive')+action('priorityDelete','Delete','danger')+'</div></details></article>';
 }).join('');
}
function pagePriorities(){
 const top='<section class="panel"><div class="row" style="flex-wrap:wrap"><div><h2>My Priorities</h2><p class="muted">Organise your own commitments.</p></div>';
 if(!priorityLocalMode())return top+'</div><div class="callout">My Priorities is device-local in this pilot. Sign out and choose your guest workspace to manage priorities. Guest priorities are never copied to your account.</div><button class="btn" data-action="go" data-arg="account">My account</button></section>';
 const active=priorityRows().filter(p=>!p.archived&&!priorityPastJourney(p)),past=priorityRows().filter(p=>!p.archived&&priorityPastJourney(p)),archived=priorityRows().filter(p=>p.archived),open=active.filter(p=>priorityOccurrence(p)),finished=active.filter(p=>!priorityOccurrence(p));
 const now=new Date(),status=p=>priorityStatus(p,now),attention=open.filter(p=>['Due today','Overdue'].includes(status(p))),snoozed=open.filter(p=>status(p)==='Snoozed'),upcoming=open.filter(p=>status(p)==='Upcoming');
 const disabled=storageReadFailed&&!demoMode&&!temporaryMode;
 return top+'<button type="button" class="btn primary" data-action="priorityNew" '+(disabled||priorityRows().length>=PRIORITY_LIMIT||priorityEditor?'disabled':'')+'>+ Add priority</button></div>'+
 '<p class="muted">'+(demoMode||temporaryMode?'Practice or temporary priorities disappear on exit or reload.':'Guest priorities are saved in this browser, not an encrypted vault. They are included in local backups and can be deleted in Privacy &amp; Security.')+'</p>'+
 '<p class="muted">The earliest unfinished occurrence is shown first; completing it advances the repeat without changing its anchor. Snooze delays only that occurrence. Status updates when this view is reopened or refreshed. No automatic notifications, payments, bookings, medical monitoring or travel alerts. Set essential reminders separately.</p>'+
 (disabled?'<div class="callout" role="alert">Saved data requires recovery. Priority changes are blocked.</div>':'')+
 (priorityNotice?'<div class="record-message" role="status">'+esc(priorityNotice)+'</div>':'')+
 (priorityRows().length>=PRIORITY_LIMIT?'<p class="muted">Limit of '+PRIORITY_LIMIT+' priorities reached, including archived entries. Delete an entry to add another.</p>':'')+
 (priorityEditor?'':'<div class="row" style="flex-wrap:wrap"><button class="btn" data-action="openPriorityToday">Today’s priorities</button></div>'+priorityTravelPanel('priorities'))+priorityForm()+'<h3>Active priorities ('+open.length+')</h3>'+(open.length?[['Needs attention',attention],['Upcoming',upcoming],['Snoozed',snoozed]].filter(([,rows])=>rows.length).map(([label,rows])=>'<h4>'+label+' ('+rows.length+')</h4>'+priorityList(rows)).join(''):'<div class="empty-state"><p>No active priorities yet. Add a commitment when you want to keep track of it.</p></div>')+
 (finished.length?'<details class="card"><summary>Completed and finished schedules ('+finished.length+')</summary>'+priorityList(finished)+'</details>':'')+
 (past.length?'<details class="card"><summary>Past journey priorities ('+past.length+') · '+past.filter(p=>priorityOccurrence(p)).length+' to review</summary><p class="muted">Retain any outstanding commitment by editing its journey association, mark it complete, or archive it. Nothing is deleted automatically.</p>'+priorityList(past)+'</details>':'')+
 (archived.length?'<details class="card"><summary>Archived priorities ('+archived.length+')</summary>'+priorityList(archived)+'</details>':'')+'</section>';
}
function priorityOpen(key=''){
 if(!priorityCanEdit()||!priorityCanLeave())return false;
 const row=key?priorityRows().find(p=>p.id===key):null;
 if(key&&!row||!key&&priorityRows().length>=PRIORITY_LIMIT)return false;
 priorityEditor={id:key,scope:state,original:row?clone(row):null};priorityNotice='';
 go('priorities',false,true,true);document.getElementById('priorityTitle')?.focus?.();return true;
}
function priorityCancel(){
 if(!priorityCanEdit()||!priorityEditor||!priorityCanLeave())return false;
 resetPrioritiesEditor();go('priorities',false,true,true);return true;
}
function priorityError(message){const el=document.getElementById('priorityError');if(el)el.textContent=message;return false;}
function savePriority(){
 if(!priorityCanEdit()||!priorityEditor||priorityEditor.scope!==state)return false;
 const e=priorityEditor,existing=e.id?priorityRows().find(p=>p.id===e.id):null;
 if(e.id&&(!existing||JSON.stringify(existing)!==JSON.stringify(e.original)))return priorityError('This entry changed. Cancel and reopen it.');
 if(!e.id&&priorityRows().length>=PRIORITY_LIMIT)return priorityError('Priority limit reached.');
 const field=k=>String(document.getElementById(k)?.value||'');
 const p={id:e.id||id('priority'),title:field('priorityTitle').trim(),category:field('priorityCategory'),dueDate:field('priorityDate'),dueTime:field('priorityTime'),recurrence:field('priorityRecurrence'),importance:field('priorityImportance'),travelRelevant:document.getElementById('priorityTravel')?.checked===true,notes:field('priorityNotes').trim(),archived:existing?.archived??false};
 const link=field('priorityJourney');
 if(link){
  if(p.recurrence!=='once')return priorityError('Journey-specific priorities are one-time. Choose Personal / not linked for recurring commitments.');
  const choices=priorityJourneyChoices(existing||{});if(!Object.hasOwn(choices,link))return priorityError('Choose a saved journey or Personal / not linked.');
  p.journeyId=link;p.travelRelevant=true;
 }
 if(existing?.occurrences){
  p.occurrences=clone(existing.occurrences);
  if(['dueDate','dueTime','recurrence'].some(k=>p[k]!==existing[k]))p.occurrences.snooze=null;
 }
 if(!validPriority(p))return priorityError('Enter a title (1–100 characters), valid date and optional time, and select valid options. Notes must be 300 characters or fewer.');
 if(!e.id&&priorityRows().some(x=>x.id===p.id))return priorityError('Could not create a unique priority. Try again.');
 if(!commitRecordChange(()=>{state.priorities=e.id?priorityRows().map(x=>x.id===e.id?p:x):[...priorityRows(),p];})){
  // commitRecordChange restores the original state clone on failure.
  e.scope=state;return priorityError('Unable to save. Existing records are unchanged. Reload or try again after checking storage.');
 }
 priorityTodayContext().notice='';priorityEditor=null;priorityNotice=e.id?'Priority updated.':'Priority added.';go('priorities',false,true,true);return true;
}
function priorityManage(key,action){
 if(!priorityCanEdit()||!priorityId(key)||priorityEditor||!['archive','restore','delete'].includes(action))return false;
 const row=priorityRows().find(p=>p.id===key);
 if(!row||action==='archive'&&row.archived||action==='restore'&&!row.archived)return false;
 const scope=state,before=JSON.stringify(row);
 if(action==='delete'&&!confirm('Permanently delete this priority and its completion history? Your trips and other priorities will not change.'))return false;
 if(!priorityCanEdit()||state!==scope||JSON.stringify(priorityRows().find(p=>p.id===key))!==before)return false;
 if(!commitRecordChange(()=>{state.priorities=action==='delete'?priorityRows().filter(p=>p.id!==key):priorityRows().map(p=>p.id===key?{...p,archived:action==='archive'}:p);}))return false;
 priorityTodayContext().notice='';priorityNotice=action==='delete'?'Priority deleted.':action==='archive'?'Priority archived.':'Priority restored.';go('priorities',false,true,true);return true;
}

function priorityOccurrenceAction(key,dueDate,action){
 const onToday=current==='today';
 if(!(onToday?priorityTodayCanAct():priorityCanEdit())||priorityEditor||!priorityId(key)||!priorityDate(dueDate)||!['complete','snooze','unsnooze'].includes(action))return false;
 const p=priorityRows().find(x=>x.id===key);
 if(!p||p.archived||(action==='snooze'&&priorityPastJourney(p)))return false;
 const o=priorityOccurrence(p);
 if(!o||o.dueDate!==dueDate)return false; // stale or repeated button click
 const next=clone(p.occurrences||{completed:[],snooze:null});
 const now=new Date();
 if(onToday&&!priorityTodayModel(now).visible.some(x=>x.p.id===key&&x.o.dueDate===dueDate))return false;
 let message='';
 if(action==='complete'){
  if(next.completed.length>=PRIORITY_HISTORY_LIMIT)return false;
  next.completed.push({dueDate,dueTime:o.dueTime,completedAt:now.toISOString()});next.snooze=null;
  message='Occurrence completed. ';
 }else if(action==='snooze'){
  const date=document.getElementById('prioritySnoozeDate-'+key)?.value,time=document.getElementById('prioritySnoozeTime-'+key)?.value;
  if(!priorityDate(date)||!priorityTime(time)||!time||date+'T'+time<=priorityLocalMinute(now)||date+'T'+time<=dueDate+'T'+(o.dueTime||'00:00')){
   alert('Choose a valid local date and time later than both now and the scheduled occurrence. Nothing changed.');return false;
  }
  next.snooze={dueDate,date,time};message='Occurrence snoozed. Repeat dates are unchanged.';
 }else{
  if(!o.snooze)return false;
  next.snooze=null;message='Snooze cleared.';
 }
 const updated={...p,occurrences:next};
 if(!validPriority(updated))return false;
 if(!commitRecordChange(()=>{state.priorities=priorityRows().map(x=>x.id===key?updated:x);})){alert('Unable to save. Your existing priorities and history are unchanged.');return false;}
 if(action==='complete'){const following=priorityOccurrence(updated);message+=following?'Next scheduled occurrence: '+following.dueDate+'.':'No further occurrences on this schedule.';}
 if(onToday){priorityTodayContext().notice=message;go('today',false,true,false);}
 else{priorityTodayContext().notice='';priorityNotice=message;go('priorities',false,true,true);}
 return true;
}

/* PR-P03: a transient comparison of opted-in deadlines against saved trip dates.
   The review never changes a priority, an activity, a trip, or stored data. */
const PRIORITY_TRAVEL_MARGIN=7,PRIORITY_TRAVEL_MAX_DAYS=31;
const PRIORITY_TRAVEL_GROUPS=Object.freeze({before:'Before trip',during:'During trip',after:'After trip'});
function priorityDayNumber(date){return Date.parse(date+'T00:00:00Z')/86400000;}
function priorityTravelShift(date,days){
 const n=Math.min(priorityDayNumber('9999-12-31'),Math.max(priorityDayNumber('1900-01-01'),priorityDayNumber(date)+days));
 return new Date(n*86400000).toISOString().slice(0,10);
}
// Jump directly to the first possible index in the small review window. Do not
// enumerate elapsed daily repeats from an old anchor, or generate new records.
function priorityTravelFirstIndex(p,from){
 if(from<=p.dueDate)return 0;
 if(p.recurrence==='once')return 1;
 if(p.recurrence==='daily'||p.recurrence==='weekly')return Math.ceil((priorityDayNumber(from)-priorityDayNumber(p.dueDate))/(p.recurrence==='weekly'?7:1));
 const period={monthly:1,quarterly:3,yearly:12}[p.recurrence];
 const monthIndex=d=>Number(d.slice(0,4))*12+Number(d.slice(5,7))-1;
 const i=Math.max(0,Math.floor((monthIndex(from)-monthIndex(p.dueDate))/period));
 const candidate=priorityScheduledDate(p,i);
 return candidate&&candidate<from?i+1:i;
}
function priorityTravelPhase(date,start,end){return date<start?'before':date>end?'after':'during';}
function priorityTravelWindows(activities,start,end){
 const windows=new Map();
 for(const a of activities){
  if(a.status!=='Planned'||a.completionConfirmed===true||Object.hasOwn(a,'experienceReview')||!priorityDate(a.dayDate)||a.dayDate<start||a.dayDate>end)continue;
  const minute=planMins(a.startTime),duration=Number(a.durationMinutes);
  if(minute===null||!planValidDuration(a.durationMinutes)||minute+duration>1440)continue;
  if(!windows.has(a.dayDate))windows.set(a.dayDate,[]);
  windows.get(a.dayDate).push([minute,minute+duration]);
 }
 // Merge intervals before looking up potential overlaps. No assumed duration
 // for a priority and no comparison with unconfirmed travel/transfer times.
 for(const [date,intervals] of windows){
  const merged=[];
  for(const w of intervals.sort((a,b)=>a[0]-b[0]||a[1]-b[1])){
   const last=merged[merged.length-1];
   if(last&&w[0]<=last[1])last[1]=Math.max(last[1],w[1]);else merged.push(w.slice());
  }
  windows.set(date,merged);
 }
 return windows;
}
function priorityTravelModel(t=state.trip,rows=priorityRows(),activities=state.activities,now=new Date()){
 if(entryPending||!priorityLocalMode()||(storageReadFailed&&!demoMode&&!temporaryMode))return {kind:'unavailable'};
 const opted=rows.filter(p=>p.travelRelevant===true&&p.archived===false&&validPriority(p)&&(!p.journeyId||p.journeyId===t.id&&priorityJourney(p)?.trip===t));
 if(!opted.length)return {kind:'optin'};
 const start=t.startDate,end=t.endDate;
 if(!priorityDate(start)||!priorityDate(end)||end<start||priorityDayNumber(end)-priorityDayNumber(start)>=PRIORITY_TRAVEL_MAX_DAYS||Object.hasOwn(JOURNEY_OUTCOMES,t.lifecycle))return {kind:'dates'};
 const from=priorityTravelShift(start,-PRIORITY_TRAVEL_MARGIN),to=priorityTravelShift(end,PRIORITY_TRAVEL_MARGIN);
 const groups={before:[],during:[],after:[]},counts={before:0,during:0,after:0};
 const windows=priorityTravelWindows(activities,start,end);
 for(const p of opted){
  const first=priorityOccurrence(p);
  if(!first)continue; // completed one-time or exhausted schedule
  const done=new Set(priorityCompletionRows(p).map(c=>c.dueDate)),byPhase={before:[],during:[],after:[]};
  function add(date,carry=false){
   const phase=priorityTravelPhase(date,start,end),next=date===first.dueDate,minute=planMins(p.dueTime);
   const overlap=phase==='during'&&minute!==null&&(windows.get(date)||[]).some(w=>minute>=w[0]&&minute<w[1]);
   byPhase[phase].push({date,carry,next,overlap,snooze:next?first.snooze:null});
   counts[phase]++;
  }
  // Include only the earliest unresolved date outside the look-back window.
  // Any later dates within the window are projections, never actionable copies.
  if(first.dueDate<from)add(first.dueDate,true);
  const initial=priorityTravelFirstIndex(p,from);
  for(let step=0;step<PRIORITY_TRAVEL_MAX_DAYS+2*PRIORITY_TRAVEL_MARGIN;step++){
   const date=priorityScheduledDate(p,initial+step);
   if(!date||date>to)break;
   if(date>=from&&!done.has(date))add(date);
  }
  for(const phase of Object.keys(groups))if(byPhase[phase].length)groups[phase].push({
   id:p.id,title:p.title,category:p.category,importance:p.importance,recurrence:p.recurrence,dueTime:p.dueTime,
   nextDate:first.dueDate,status:priorityStatus(p,now,first),historyFull:priorityCompletionRows(p).length>=PRIORITY_HISTORY_LIMIT,items:byPhase[phase]
  });
 }
 const order={high:0,normal:1,low:2};
 for(const phase of Object.keys(groups))groups[phase].sort((a,b)=>a.items[0].date.localeCompare(b.items[0].date)||(a.dueTime||'23:59').localeCompare(b.dueTime||'23:59')||order[a.importance]-order[b.importance]||a.id.localeCompare(b.id));
 return {kind:'ready',start,end,from,to,groups,counts,total:Object.values(counts).reduce((a,b)=>a+b,0)};
}
function priorityTravelSuggestion(category,phase){
 if(category==='family')return phase==='after'?'Review family commitments and reconnect or check arrangements after returning.':'Check family responsibilities and arrange any support or check-in yourself.';
 if(category==='financial')return phase==='after'?'Review the deadline after returning and decide what you need to do.':'Review your bill deadline and decide how you will handle it before or while away.';
 return phase==='after'?'Add this commitment to your own return checklist.':'Check whether this commitment needs your attention or a user-arranged alternative.';
}
function priorityTravelGroup(model,phase,historical=false){
 const rows=model.groups[phase],reason=historical?{before:'Scheduled before departure.',during:'Scheduled on the saved travel dates.',after:'Scheduled within seven days after the saved return date.'}[phase]:{before:'Due before departure.',during:'Scheduled on a trip date; check how you will handle it while travelling.',after:'Scheduled within seven days after your return.'}[phase];
 return '<details class="card"><summary>'+PRIORITY_TRAVEL_GROUPS[phase]+' ('+model.counts[phase]+')</summary>'+
 (rows.length?rows.map(row=>{
  const next=row.items.find(i=>i.next),snooze=next?.snooze,overlaps=row.items.filter(i=>i.overlap).map(i=>i.date);
  return '<article class="card" style="overflow-wrap:anywhere"><h4>'+esc(row.title)+'</h4><p class="muted">'+esc(PRIORITY_CATEGORIES[row.category])+' · '+esc(PRIORITY_IMPORTANCE[row.importance])+' importance · '+esc(PRIORITY_RECURRENCE[row.recurrence])+'</p>'+
   '<p><b>Scheduled dates:</b> '+row.items.map(i=>esc(i.date)+(i.carry?' (older unfinished)':'')).join(', ')+'</p>'+
   '<p class="muted">'+(row.dueTime?'Entered time: '+esc(row.dueTime):'Time not set')+' · '+(next?esc(row.status)+' · earliest unfinished '+esc(row.nextDate):'Projected repeats · earlier unfinished '+esc(row.nextDate))+'</p>'+
   (row.items.length>(next?1:0)?'<p class="muted">Later dates are projections; complete each occurrence in My Priorities.</p>':'')+
   '<p>'+reason+(row.items.some(i=>i.carry)?' Includes the earliest unfinished date outside the seven-day look-back.':'')+'</p>'+
   (snooze?'<p><b>Snoozed until:</b> '+esc(snooze.date+' · '+snooze.time)+' ('+esc(PRIORITY_TRAVEL_GROUPS[priorityTravelPhase(snooze.date,model.start,model.end)].toLowerCase())+'). Original deadline unchanged.</p>':'')+
   (overlaps.length?'<p class="callout">Possible time overlap with a planned activity: '+overlaps.map(esc).join(', ')+'. Check local times and decide yourself; no plan has changed.</p>':'')+
   (row.historyFull?'<p class="muted">Completion history limit reached; manage future occurrences in My Priorities.</p>':'')+
   (historical?'':'<p><b>Suggested action:</b> '+esc(priorityTravelSuggestion(row.category,phase))+'</p>')+'</article>';
 }).join(''):'<p class="muted">No matching unfinished occurrences.</p>')+'</details>';
}
function priorityTravelPanel(surface){
 const m=priorityTravelModel();
 if(m.kind==='unavailable')return '';
 const historical=journeyReadOnly();
 if(historical&&(surface!=='priorities'||m.kind!=='ready'||journeyStatus(state.trip)!=='past'||dateKey(new Date())>m.to))return '';
 if(m.kind==='optin')return surface==='priorities'?'<p class="muted">To compare a commitment with your travel dates, turn on Travel relevance when adding or editing it.</p>':'';
 if(m.kind==='dates')return '<section class="card"><h3>Priorities around this trip</h3><p class="muted">Save valid current trip dates (up to 31 days) to compare your opted-in commitments. Nothing is rescheduled.</p>'+
  (surface==='priorities'?'<button class="btn" data-action="setupTrip">Set trip dates</button>':'')+'</section>';
 return '<details class="card"><summary>'+(historical?'Priorities around this past journey · review':'Priorities around this trip')+' · '+m.total+' occurrence'+(m.total===1?'':'s')+'</summary>'+
 '<p class="muted">Saved trip dates: '+esc(m.start)+' to '+esc(m.end)+'. Review window: '+esc(m.from)+' to '+esc(m.to)+' (up to 7 days either side, plus the earliest older unfinished occurrence). Only travel-relevant, non-archived, unfinished commitments are shown.'+(historical?' Unlinked items are date comparisons only, not assigned to this journey.':'')+'</p>'+
 '<p><b>Before:</b> '+m.counts.before+' · <b>During:</b> '+m.counts.during+' · <b>After:</b> '+m.counts.after+'</p>'+
 (m.total?Object.keys(PRIORITY_TRAVEL_GROUPS).map(phase=>priorityTravelGroup(m,phase,historical)).join(''):'<p class="muted">No matching unfinished priority occurrences in the review window.</p>')+
 '<p class="muted">This is a read-only date comparison using your device-local dates and entered times, not time-zone conversion, confirmed availability or notification delivery. No deadline, appointment, activity, payment or booking is changed.</p>'+
 (surface==='trip'?'<button class="btn" data-action="go" data-arg="priorities">Manage in My Priorities</button>':'<button class="btn" data-action="go" data-arg="trip">View My trip</button>')+'</details>';
}

/* PR-P04: device-local Today reminders. Dismissal is transient; existing
   occurrence actions alone may persist completion or snooze. */
let priorityTodaySession={scope:null,day:'',dismissed:new Map(),notice:''};
function resetPriorityTodaySession(){priorityTodaySession={scope:null,day:'',dismissed:new Map(),notice:''};}
function priorityTodayContext(now=new Date()){
 const day=dateKey(now);
 if(priorityTodaySession.scope!==state||priorityTodaySession.day!==day){
  priorityTodaySession={scope:state,day,dismissed:new Map(),notice:''};
 }
 return priorityTodaySession;
}
function priorityTodayAvailable(){
 return !entryPending&&priorityLocalMode()&&(!storageReadFailed||demoMode||temporaryMode);
}
function priorityTodayCanAct(){
 return current==='today'&&uxAgendaFilter!=='travel'&&!navMoving&&!accountBusy()&&priorityTodayAvailable();
}
function priorityTodayKey(p,o){
 return JSON.stringify([p.id,o.dueDate,o.dueTime,o.snooze?.date||'',o.snooze?.time||'',p.recurrence]);
}
function priorityTodayModel(now=new Date()){
 if(!priorityTodayAvailable())return {kind:'unavailable',visible:[],dismissed:0,snoozed:0};
 const session=priorityTodayContext(now),day=dateKey(now),minute=priorityLocalMinute(now),due=[];
 let snoozed=0,dismissed=0;
 for(const p of priorityRows()){
  if(p.archived||priorityPastJourney(p,day))continue;
  const o=priorityOccurrence(p);
  if(!o||o.dueDate>day)continue;
  if(o.snooze&&priorityEffective(o)>minute){snoozed++;continue;}
  due.push({p,o,key:priorityTodayKey(p,o),status:priorityStatus(p,now,o)});
 }
 const keys=new Set(due.map(r=>r.key));
 for(const [id,key] of session.dismissed)if(!keys.has(key))session.dismissed.delete(id);
 const importance={high:0,normal:1,low:2};
 due.sort((a,b)=>priorityEffective(a.o).localeCompare(priorityEffective(b.o))||importance[a.p.importance]-importance[b.p.importance]||a.p.id.localeCompare(b.p.id));
 const visible=due.filter(r=>{
  if(session.dismissed.get(r.p.id)!==r.key)return true;
  dismissed++;return false;
 });
 return {kind:'ready',visible,dismissed,snoozed};
}
function priorityTodayDismiss(id,date){
 if(!priorityTodayCanAct()||!priorityId(id)||!priorityDate(date))return false;
 const now=new Date(),row=priorityTodayModel(now).visible.find(x=>x.p.id===id&&x.o.dueDate===date);
 if(!row)return false;
 const session=priorityTodayContext(now);
 session.dismissed.set(id,row.key);
 session.notice='Reminder hidden for this session today. The priority is unchanged.';
 go('today',false,true,false);return true;
}
function priorityTodayRestore(){
 if(!priorityTodayCanAct()||!priorityTodayModel().dismissed)return false;
 const session=priorityTodayContext();
 session.dismissed.clear();session.notice='Dismissed reminders restored.';
 go('today',false,true,false);return true;
}
function priorityTodayRow({p,o,status}){
 const action=(name,label,cls='')=>'<button type="button" class="btn '+cls+'" data-action="'+name+'" data-arg="'+esc(p.id)+'" data-arg2="'+esc(o.dueDate)+'">'+label+'</button>';
 const dateId='prioritySnoozeDate-'+p.id,timeId='prioritySnoozeTime-'+p.id;
 return '<article class="card ux-agenda-personal" style="overflow-wrap:anywhere"><div class="row ux-wrap"><div style="min-width:0"><h4>'+esc(p.title)+'</h4><p class="muted">'+esc(PRIORITY_CATEGORIES[p.category])+' · '+esc(PRIORITY_IMPORTANCE[p.importance])+' importance</p></div><span class="tag">'+esc(status)+'</span></div>'+
 '<p><b>Scheduled occurrence:</b> '+esc(o.dueDate+(o.dueTime?' · '+o.dueTime:' · Time not set'))+'</p>'+
 (o.snooze?'<p><b>Snoozed until:</b> '+esc(o.snooze.date+' · '+o.snooze.time)+'</p>':'')+
 '<div class="row" style="flex-wrap:wrap">'+(priorityCompletionRows(p).length<PRIORITY_HISTORY_LIMIT?action('priorityComplete','Mark complete','primary'):'<p class="muted">Completion history limit reached. Manage in My Priorities.</p>')+action('priorityTodayDismiss','Dismiss for this session')+'</div>'+
 '<details class="card"><summary>Snooze occurrence</summary><p class="muted">Delay this reminder only. Future repeat dates stay the same.</p>'+
 '<label for="'+esc(dateId)+'">Snooze until date</label><input class="field" type="date" id="'+esc(dateId)+'" min="1900-01-01" max="9999-12-31" value="'+esc(o.snooze?.date||'')+'">'+
 '<label for="'+esc(timeId)+'">Snooze until time</label><input class="field" type="time" id="'+esc(timeId)+'" value="'+esc(o.snooze?.time||'')+'">'+
 '<div class="row" style="flex-wrap:wrap">'+action('prioritySnooze','Save snooze')+(o.snooze?action('priorityUnsnooze','Clear snooze'):'')+'</div></details></article>';
}
/* PR-UX01–06: view-only UX projections and transient presentation state.
   UI filters and review mode do not change storage or trip/priority schedules. */
let uxAgendaFilter='all',uxReviewQuick=false;
function resetUxSession(){uxAgendaFilter='all';uxReviewQuick=false;}
function uxAgendaTabs(m){
 if(!priorityTodayAvailable())return '';
 return '<div class="view-tabs ux-tabs" aria-label="Daily agenda filters">'+
 [['all','All'],['travel','Travel'],['personal','Personal']].map(([k,l])=>'<button type="button" class="filter-btn '+(uxAgendaFilter===k?'active':'')+'" aria-pressed="'+(uxAgendaFilter===k)+'" data-action="uxAgendaFilter" data-arg="'+k+'">'+l+'</button>').join('')+'</div>';
}
function uxAgendaGlance(m){
 const p=priorityTodayModel(),personal=p.kind==='ready'&&uxAgendaFilter!=='travel',travel=m.stage==='during'&&uxAgendaFilter!=='personal';
 if(!personal&&!travel)return '';
 return '<div class="ux-metrics" aria-label="Today at a glance">'+(travel?'<div><b>'+m.pending.length+'</b><span>Travel planned</span></div><div><b>'+m.completed+'</b><span>Travel completed</span></div>':'')+(personal?'<div><b>'+p.visible.length+'</b><span>Personal reminders</span></div><div><b>'+p.visible.filter(x=>x.status==='Overdue').length+'</b><span>Personal overdue</span></div>':'')+'</div>';
}
function uxSetAgendaFilter(value){
 if(current!=='today'||entryPending||accountBusy()||navMoving||!priorityTodayAvailable()||!['all','travel','personal'].includes(value))return false;
 uxAgendaFilter=value;return go('today',false,true,false);
}
function uxAgendaRows(trip,personal,filter=uxAgendaFilter){
 const rows=[];
 if(filter!=='personal'&&trip.stage==='during')for(const x of trip.rows){
  rows.push({kind:'travel',x,key:trip.day+'T'+(x.start===null?'99:99':todayClock(x.start)),tie:x.i});
 }
 if(filter!=='travel'&&personal.kind==='ready')for(const r of personal.visible){
  // Keep overdue scheduled/snoozed dates before today's timed rows. Untimed
  // commitments have no invented time; after timed rows for the effective day.
  rows.push({kind:'priority',r,key:r.o.snooze?priorityEffective(r.o):r.o.dueDate+'T'+(r.o.dueTime||'99:99'),tie:0});
 }
 return rows.sort((a,b)=>a.key.localeCompare(b.key)||(a.kind===b.kind?a.tie-b.tie:a.kind==='priority'?-1:1));
}
function uxTravelAgendaRow(x,m){
 const status=x.a.status==='Planned'?(x.start===null?'Time not set':planValidDuration(x.a.durationMinutes)&&x.start<=m.mins&&x.start+Number(x.a.durationMinutes)>m.mins?'Scheduled window':x.start<m.mins?'Start passed · check status':'Upcoming'):(x.a.status||'Status not set');
 return '<article class="ux-agenda-travel"><span class="time-chip">'+esc(x.start===null?'Time not set':x.a.startTime)+'</span><div><h4>'+esc(x.a.title||'Untitled activity')+'</h4><p class="muted">Travel · '+esc(status)+'</p></div></article>';
}
function priorityTodayPanel(trip=todayModel()){
 const m=priorityTodayModel(),personal=m.kind==='ready'&&uxAgendaFilter!=='travel',travel=trip.stage==='during'&&(uxAgendaFilter!=='personal'||!priorityTodayAvailable());
 if(!personal&&!travel)return uxAgendaFilter==='travel'&&m.kind==='ready'?'<section class="card"><h3>Travel agenda</h3><p class="muted">No activities scheduled today.</p></section>':'';
 const rows=uxAgendaRows(trip,m,personal&&travel?'all':personal?'personal':'travel');
 const notice=personal?priorityTodayContext().notice:'';
 // One chronology. Render first 5 personal entries directly; preserve access to
 // every remaining item without duplication or invalid nested form IDs.
 let count=0,first=[],rest=[];
 for(const item of rows){
  if(item.kind==='priority'){count++;if(count>5){rest.push(item);continue;}}
  if(rest.length){rest.push(item);continue;}first.push(item);
 }
 const render=item=>item.kind==='travel'?uxTravelAgendaRow(item.x,trip):priorityTodayRow(item.r);
 const more=rest.filter(x=>x.kind==='priority').length;
 return '<section class="card ux-agenda '+(personal?'today-priorities':'')+'"><div class="row ux-wrap"><h3>'+(travel?'Daily agenda':'Personal priorities today')+'</h3>'+(travel?'<button class="btn" data-action="todayDay">Full day</button>':'')+'</div>'+
 (personal?'<div class="row ux-wrap">'+(travel?'<b>Personal priorities today</b>':'')+'<span class="tag">'+m.visible.length+' visible</span></div><p class="muted">Due today and overdue commitments, including ones not linked to travel. In-app only; no background alerts.</p>':'')+
 (notice?'<div class="record-message" role="status">'+esc(notice)+'</div>':'')+
 (personal&&travel&&!m.visible.length?'<p>No visible priorities due today or overdue.</p>':'')+
 (first.length?first.map(render).join(''):'<p>'+(personal?'No visible priorities due today or overdue.':'No activities scheduled today.')+'</p>')+
 (rest.length?'<details class="card ux-detail"><summary>More due priorities ('+more+')'+(rest.some(x=>x.kind==='travel')?' and later activities':'')+'</summary>'+rest.map(render).join('')+'</details>':'')+
 (personal?(m.snoozed?'<p class="muted">'+m.snoozed+' due reminder(s) snoozed until their chosen local date and time. Manage snoozes in My Priorities.</p>':'')+
 (m.dismissed?'<p class="muted">'+m.dismissed+' dismissed today in this session. They return on reload or a new day.</p><button class="btn" data-action="priorityTodayRestore">Restore dismissed reminders</button>':'')+
 '<p class="muted">Dismissal does not complete a commitment. Use separate alarms for essential reminders.</p><button class="btn" data-action="go" data-arg="priorities">Manage in My Priorities</button>':'')+'</section>';
}
function uxHomeTripHint(){
 const t=state.trip;
 if(journeyStatus(t)!=='upcoming'||!validDateValue(t.startDate)||!t.startDate)return '';
 const days=priorityDayNumber(t.startDate)-priorityDayNumber(dateKey(new Date()));
 return Number.isInteger(days)&&days>0?'<p><b>'+days+' day'+(days===1?'':'s')+' until departure</b></p>':'';
}
function uxTripOverview(warnings){
 const stage=journeyStatus(state.trip),planned=state.activities.filter(a=>a.status==='Planned').length;
 return '<div class="ux-metrics ux-trip-glance" aria-label="Trip at a glance"><div><b>'+esc(JOURNEY_CATEGORIES[stage]||'Planning')+'</b><span>Trip stage</span></div><div><b>'+planned+'</b><span>Planned activities</span></div><div><b>'+warnings+'</b><span>Planning warnings</span></div></div>';
}
function uxExploreFilters(filters){
 const primary=['all','sightseeing','food','leisure'],render=([key,label])=>'<button type="button" class="filter-btn '+(exploreFilter===key?'active':'')+'" aria-pressed="'+(exploreFilter===key)+'" data-action="selectExploreFilter" data-arg="'+key+'">'+esc(label)+'</button>';
 return '<div class="filter-row category-chips ux-wrap" aria-label="Filter activity ideas">'+filters.filter(([k])=>primary.includes(k)).map(render).join('')+'</div><details class="ux-detail ux-more-filters" '+(!primary.includes(exploreFilter)?'open':'')+'><summary>More activity filters'+(!primary.includes(exploreFilter)?' · '+esc(filters.find(([k])=>k===exploreFilter)?.[1]||''):'')+'</summary><div class="filter-row category-chips ux-wrap">'+filters.filter(([k])=>!primary.includes(k)).map(render).join('')+'</div></details>';
}
function uxReviewGlance(id){
 const e=experienceJourneys().find(x=>x.trip.id===id);
 if(!e)return '<p class="muted">Choose a trip to see its review summary.</p>';
 const completed=e.activities.filter(a=>experienceCompleted(e,a));
 return '<div class="ux-metrics" aria-label="Review at a glance"><div><b>'+e.activities.length+'</b><span>Activities</span></div><div><b>'+completed.length+'</b><span>Completed visits</span></div><div><b>'+completed.filter(a=>a.experienceReview).length+'</b><span>Visits reviewed</span></div></div>'+budgetReview(e.trip,e.activities)+readySummary(e.trip,false);
}
function uxReviewModeBar(){
 return '<div class="view-tabs ux-tabs" aria-label="Trip review layout"><button type="button" class="filter-btn '+(uxReviewQuick?'active':'')+'" aria-pressed="'+uxReviewQuick+'" data-action="uxReviewMode" data-arg="quick">Quick review · one page</button><button type="button" class="filter-btn '+(!uxReviewQuick?'active':'')+'" aria-pressed="'+!uxReviewQuick+'" data-action="uxReviewMode" data-arg="guided">Guided review</button></div>';
}
function uxSetReviewMode(mode){
 if(current!=='review'||entryPending||accountBusy()||navMoving||recordTabs.review!=='form'||!['quick','guided'].includes(mode))return false;
 const form=document.getElementById('reviewForm');if(!form)return false;
 uxReviewQuick=mode==='quick';reviewStep=0;
 form.classList?.toggle('ux-review-quick',uxReviewQuick);
 for(let i=0;i<3;i++){const el=document.getElementById('reviewStep'+i);if(el)el.hidden=!uxReviewQuick&&i!==0;}
 const label=document.getElementById('reviewStepLabel');if(label)label.textContent=uxReviewQuick?'Quick review · one page':'Step 1 of 3';
 document.querySelectorAll('[data-action="uxReviewMode"]').forEach(b=>{const active=b.dataset.arg===mode;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});
 return true;
}

/* PR-017: compact read-only projections plus a user-controlled budget editor.
   Existing navigation and persistence are reused; no additional storage key. */
/* PR-021D.4: travel-cost overview first; all optional planning details stay available. */
function budgetMetric(label,value,css=''){return '<div class="budget-metric '+css+'"><small>'+esc(label)+'</small><b>'+esc(value.replace(/\u00a0/g,' '))+'</b></div>';}
function budgetButton(action,label,arg='',primary=false){return '<button type="button" class="btn '+(primary?'primary':'')+'" data-action="'+action+'" data-arg="'+esc(arg)+'">'+esc(label)+'</button>';}
/* PR-021D.5: one travel-cost summary. An incomplete forecast cannot promise savings. */
function budgetMetrics(p,m,full=false,t=null){
 const money=x=>budgetMoney(x,p.currency),partial=!!(m.unknown||m.orphan.length||m.actualUnknown),comparisonPending=partial||!p.entries.length;
 const planned=budgetMetric(m.final?'Total trip cost':'Estimated trip cost',money(m.projected));
 const spent=budgetMetric('Spent so far',money(m.spent));
 const due=budgetMetric('Estimated amount to pay',money(m.remaining));
 const variance=m.final?budgetMetric(m.balance<0?'Above budget':m.balance===0?'On budget':'Saved vs budget',money(Math.abs(m.balance)),m.balance<0?'budget-negative':''):
  m.balance<0?budgetMetric(comparisonPending?'Known estimate over budget':'Expected over budget',money(-m.balance),'budget-negative'):
  comparisonPending?budgetMetric('Budget comparison','Pending cost review'):
  budgetMetric(m.balance===0?'Expected on budget':'Expected under budget',money(m.balance));
 const primary=budgetMetric('Budget limit',money(p.total))+(m.final?planned:planned+spent+due)+variance;
 const overLimit=m.balance<0?(m.final?'Trip cost is ':'Estimate is ')+esc(money(-m.balance))+' above your spending limit.':'';
 return '<div class="journey-budget-summary"><div class="budget-metrics">'+(full?primary:m.final?planned:planned+spent)+'</div>'+
 (m.unknown||m.orphan.length||m.actualUnknown||(!full&&overLimit)?'<p class="'+(!full&&overLimit?'budget-alert':'muted')+'" role="status">'+(!full&&overLimit?overLimit+' ':'')+(m.unknown||m.orphan.length?'Review '+(m.unknown+m.orphan.length)+' cost(s). Forecast is incomplete. ':'')+(m.actualUnknown?'Some payments have not been entered.':'')+'</p>':'')+'</div>';
}
function budgetSummary(t,activities,editable=true){
 if(!t.budgetPlan)return editable?'<section class="card budget-summary"><div class="row ux-wrap"><div><h3>Trip budget</h3><small>Set an optional budget and track costs as you plan.</small></div>'+budgetButton('budgetOpen','Set budget','',true)+'</div></section>':'';
 const p=t.budgetPlan,m=budgetModel(t,activities);
 return '<section class="card budget-summary"><div class="row ux-wrap"><h3>Trip budget</h3>'+(editable?budgetButton('budgetOpen','Manage budget','',true):'')+'</div>'+budgetMetrics(p,m,false,t)+'</section>';
}
function budgetReview(t,activities){
 if(!t.budgetPlan)return '';
 const p=t.budgetPlan,m=budgetModel(t,activities),money=x=>budgetMoney(x,p.currency),difference=p.originalTotal-m.spent,ended=['completed','cancelled'].includes(t.lifecycle);
 // A past date is not proof of completion. Only the existing final ledger gate permits comparisons.
 const actual=budgetMetric(m.final?'Total trip cost':'Spent so far',money(m.spent));
 const headline=m.final?actual+budgetMetric('Original trip budget',money(p.originalTotal))+budgetMetric(difference>=0?'Under original budget':'Above original budget',money(Math.abs(difference)),difference<0?'budget-negative':''):actual+budgetMetric('Estimated trip cost',money(m.projected))+budgetMetric('Estimated amount to pay',money(m.remaining));
 const status=m.final?'All entered trip costs are settled. Check that no purchases are missing.':ended?'Trip costs are not final yet. Review '+m.unsettled+' unsettled cost(s), '+m.actualUnknown+' payment amount(s) not entered, '+m.unknown+' unknown cost(s) and '+m.orphan.length+' changed link(s).':'Your trip is not closed. These are estimated costs and recorded payments, not final spending.';
 const comparison='<details class="journey-budget-review"><summary>Original budget and saved estimate</summary><div class="budget-metrics">'+(!m.final?budgetMetric('Original trip budget',money(p.originalTotal)):'')+budgetMetric('Current spending limit',money(p.total))+budgetMetric('Saved trip estimate',p.baseline?money(p.baseline.known):'Not saved')+(m.final&&p.baseline&&p.baseline.unknown===0?budgetMetric(m.spent<=p.baseline.known?'Under saved estimate':'Above saved estimate',money(Math.abs(m.spent-p.baseline.known)),m.spent>p.baseline.known?'budget-negative':''):'')+'</div>'+
 (p.baseline?'<p class="muted">Estimate saved '+esc(p.baseline.at.slice(0,10))+'. '+(p.baseline.unknown?p.baseline.unknown+' cost(s) were unknown when saved.':'')+'</p>':'<p class="muted">No earlier estimate saved.</p>')+'</details>';
 return '<section class="card budget-summary trip-cost-review"><h3>Budget review</h3><div class="budget-metrics">'+headline+'</div><p class="muted">'+status+'</p>'+
 '<details><summary>Where you spent</summary>'+Object.entries(BUDGET_CATEGORIES).map(([k,l])=>'<div class="budget-line"><b>'+l+'</b><span>Paid '+esc(money(m.categories[k].actual))+'</span></div>').join('')+'</details>'+comparison+'</section>';
}
function budgetAvailable(){return !entryPending&&!accountBusy()&&(!storageReadFailed||demoMode||temporaryMode||inAccountMode());}
function budgetSignature(){return JSON.stringify([state.trip.id,state.trip.budgetPlan||null,budgetLinks(state.trip,state.activities)]);}
function budgetEdit(mode,key=''){
 if(current!=='budget'||!budgetAvailable())return false;
 if(budgetEditor&&budgetEditor.mode!=='choose'&&!confirm('Discard the open budget form?'))return false;
 const p=state.trip.budgetPlan;
 if(mode==='setup'){}
 else if(!p)return false;
 else if(mode==='choose'&&key&&!budgetLinks(state.trip,state.activities).some(l=>l.key===key&&!p.entries.some(e=>e.link===key)))return false;
 else if(mode==='pay'&&!budgetParentCandidates(p).length)return false;
 else if(mode==='payLinked'&&(!budgetParentCandidates(p).length||!budgetLinks(state.trip,state.activities).some(l=>l.key===key&&!p.entries.some(e=>e.link===key))))return false;
 else if(mode==='reclass'&&!budgetCanReclassify(p,p.entries.find(e=>e.id===key)))return false;
 else if(mode==='revise'&&!budgetParentCandidates(p).length)return false;
 else if(mode==='entry'&&key&&!p.entries.some(e=>e.id===key))return false;
 else if(mode==='linked'&&(!budgetLinks(state.trip,state.activities).some(l=>l.key===key)||p.entries.some(e=>e.link===key)))return false;
 else if(mode==='option'&&(!p.entries.some(e=>e.id===key&&budgetCanCompare(p,e)&&e.estimate!==null&&e.basis)||p.options.length>=BUDGET_OPTION_LIMIT))return false;
 if(mode==='package'&&!p?.packageReview&&!state.trip.pdfImportFingerprint&&!state.activities.some(a=>String(a.recommendationReason||'').startsWith('PDF itinerary · reviewed suggestion')))return false;
 if(!['setup','entry','linked','option','package','choose','pay','payLinked','reclass','revise'].includes(mode))return false;
 budgetEditor={mode,key,signature:budgetSignature(),stateRef:state};
 go('budget',false,true,true);return true;
}
function budgetOpen(){
 if(entryPending)return false;
 return go('budget',false,false,true);
}
function budgetFromActivity(aid){
 if(current!=='trip'||!budgetId(aid)||!state.activities.some(a=>a.id===aid)||!budgetAvailable())return false;
 const p=state.trip.budgetPlan;if(!budgetOpen())return false;
 if(!p)return budgetEdit('setup');
 const key='activity:'+aid,e=p.entries.find(x=>x.link===key);
 return e?budgetEdit('entry',e.id):budgetItem(key);
}
function budgetItem(key){
 const p=state.trip.budgetPlan,l=budgetLinks(state.trip,state.activities).find(x=>x.key===key);
 if(!p||!l)return false;
 return budgetParentCandidates(p).some(e=>e.category===l.category)||budgetCoverage(state.trip,state.activities).some(x=>x.key===key)?budgetEdit('choose',key):budgetEdit('linked',key);
}
function budgetCancel(){if(current!=='budget')return false;budgetEditor=null;go('budget',false,true,true);return true;}
const budgetField=(id,label,value='',type='text',extra='')=>'<label for="'+id+'">'+esc(label)+'</label><input id="'+id+'" class="field" type="'+type+'" value="'+esc(value)+'" '+extra+'>';
const budgetSelect=(id,label,opts,v)=>'<label for="'+id+'">'+esc(label)+'</label><select class="field" id="'+id+'">'+optionMarkup(opts,v)+'</select>';
function budgetRefs(p){
 const a=state.tripArchive.filter(x=>x.trip.budgetPlan?.reference&&budgetModel(x.trip,x.activities).final&&x.trip.budgetPlan.currency===(p?.currency||x.trip.budgetPlan.currency)).slice(-5).reverse();
 return a.length?'<details class="card"><summary>Previously approved budget references</summary>'+a.map(x=>'<p>'+esc(x.trip.name||'Past trip')+' · '+esc(budgetMoney(x.trip.budgetPlan.originalTotal,x.trip.budgetPlan.currency))+' original allocation · '+esc(budgetMoney(budgetModel(x.trip,x.activities).spent,x.trip.budgetPlan.currency))+' recorded spend. Review manually; no automatic transfer.</p>').join('')+'</details>':'';
}
function budgetForm(){
 if(!budgetEditor)return '';
 const {mode,key}=budgetEditor,p=state.trip.budgetPlan,c=p?.currency||'INR',money=x=>budgetInputMoney(x,c),num='inputmode="decimal" maxlength="18"';
 if(mode==='choose')return '<section class="card budget-editor"><div class="row ux-wrap"><h3>Add expense</h3>'+budgetButton('budgetCancel','Cancel')+'</div><p>What would you like to do?</p><div class="budget-choice">'+(budgetParentCandidates(p).length?budgetButton(key?'budgetPayLinked':'budgetPay','Record payment',key,true):'')+budgetButton(key?'budgetLink':'budgetAdd','Add extra expense',key)+ (budgetParentCandidates(p).length?budgetButton('budgetRevise','Revise an existing estimate'):'')+'</div></section>';
 let body='',heading='';
 if(mode==='setup'){
  heading=p?'Edit budget limit':'Set your trip budget';
  body=(p?'<p>Currency: <b>'+p.currency+'</b> (fixed for this budget). Original allocation is retained for the review.</p>':budgetSelect('budgetCurrency','Currency',Object.keys(BUDGET_CURRENCIES).map(x=>[x,x]),c))+
   budgetField('budgetTotal','Total budget',money(p?.total),'text',num)+budgetField('budgetReserve','Reserve within budget (optional)',money(p?.reserve),'text',num)+'<p class="muted">Reserve is a buffer, not an expense. All amounts use this currency and cover only the trip share you choose to track. Do not enter payment or account details.</p>'+budgetRefs(p);
 }else if(['pay','payLinked','reclass','revise'].includes(mode)){
  const existing=mode==='reclass'?p.entries.find(e=>e.id===key):null,linked=mode==='payLinked'?budgetLinks(state.trip,state.activities).find(l=>l.key===key):null;
  const targets=budgetParentCandidates(p,existing).filter(e=>!linked||e.category===linked.category||budgetCoverage(state.trip,state.activities).some(x=>x.key===linked.key&&x.entryId===e.id)),suggested=linked?(budgetCoverage(state.trip,state.activities).find(x=>x.key===linked.key)?.entryId||(targets.filter(e=>e.category===linked.category).length===1?targets.find(e=>e.category===linked.category).id:'')):mode==='pay'&&key?key:'';
  const options=[['','Choose existing estimate'],...targets.map(e=>[e.id,BUDGET_CATEGORIES[e.category]+' · '+e.label+' · '+budgetMoney(e.estimate,c)])];
  heading=mode==='reclass'?'Reclassify as payment':mode==='revise'?'Revise existing estimate':'Record payment';
  body=(existing?'<p>'+esc(existing.label)+' · paid '+esc(budgetMoney(existing.paid,c))+'. The payment, refund, date and original record stay saved; only its classification changes.</p>':'')+
   budgetSelect('budgetPaymentParent','Existing cost',options,existing?budgetPaymentParent(p,existing.id):suggested)+
   (mode==='revise'?budgetField('budgetRevisedEstimate','New total estimate','','text',num)+'<p class="muted">Changes the estimate only; payments and original planning forecast remain unchanged.</p>':existing?'':budgetField('budgetPaymentLabel','Payment description',linked?.label?.slice(0,160)||'','text','maxlength="160"')+budgetField('budgetPaymentAmount','Amount paid','','text',num)+budgetField('budgetPaymentDate','Payment date (optional)',linked?.date||'','date')+'<p class="muted">Record an additional payment not already included in another recorded payment. This is an accounting entry, not a payment service.</p>')+(mode==='revise'?'':'<label><input id="budgetPaymentFull" type="checkbox"> Confirm final cost only if nothing more is due (including a lower final price)</label>');
 }else if(mode==='package'){
  heading='Review package pricing and inclusions';
  const q=p.packageReview,links=budgetLinks(state.trip,state.activities),eligible=p.entries.filter(e=>budgetCoverageEntry(e,p)),covered=budgetCoverage(state.trip,state.activities);
  body='<p>Confirm only items included in a package cost already listed below. No extra cost or payment is created for a covered item. Separate expenses remain editable.</p>'+
   budgetField('packageBase','Supplier quoted subtotal (optional)',money(q?.base),'text',num)+budgetField('packageInclusive','Supplier total including TCS (optional)',money(q?.inclusive),'text',num)+
   '<label><input id="packageAddTcs" type="checkbox"> Add the difference between the two quoted totals as a separate estimated TCS cost (only if not already included)</label>'+
   '<label><input id="packageSetLimit" type="checkbox"> Set spending limit to the inclusive quoted total</label>'+
   (!p.baseline?'<label><input id="packageCaptureBaseline" type="checkbox" checked> Save these reviewed estimates as the planning forecast</label>':'')+
   '<h4>Included itinerary items</h4>'+links.filter(l=>!p.entries.some(e=>e.link===l.key)).map((l,i)=>{
    const selected=covered.find(x=>x.key===l.key)?.entryId||'',suggest=eligible.filter(e=>e.category===l.category);
    return '<div class="budget-line"><div><b>'+esc(l.label)+'</b>'+(suggest.length===1&&!selected?'<small>Matching category: '+esc(suggest[0].label)+' — confirm actual inclusion</small>':'')+budgetSelect('packageCover-'+i,'Covered by',[['','Not confirmed'],...eligible.map(e=>[e.id,e.label])],selected)+'</div></div>';
   }).join('')+'<p class="muted">Existing recorded payments, cost rows and saved forecast remain unchanged unless you explicitly add the TCS estimate or change the limit. Save a planning forecast separately if one has not been captured.</p>';
 }else if(mode==='option'){
  const e=p.entries.find(x=>x.id===key);if(!e)return '';
  heading='Compare a price alternative';
  body='<p>Current: <b>'+esc(e.label)+'</b> · '+esc(budgetMoney(e.estimate,c))+'</p><p>Same trip share and basis: '+e.basis.party+' traveller(s), '+e.basis.rooms+' room(s), '+e.basis.nights+' night(s), '+c+', total including taxes and fees.</p>'+budgetField('budgetOptionLabel','Alternative name (e.g. hotel or restaurant)', '', 'text','maxlength="160"')+budgetField('budgetOptionAmount','Alternative total including taxes and fees', '', 'text',num)+'<label><input id="budgetConfirmBasis" type="checkbox"> I confirm the same trip share, travellers, rooms, nights, included items, currency, taxes and fees. This is my own price, not a live quote.</label>';
 }else{
  const e=mode==='entry'?p.entries.find(x=>x.id===key):null,l=mode==='linked'?budgetLinks(state.trip,state.activities).find(x=>x.key===key):null;
  heading=e?(budgetPaymentParent(p,e.id)?'Edit recorded payment':'Edit cost'):'Add extra expense';
  const links=budgetLinks(state.trip,state.activities).filter(k=>!p.entries.some(x=>x.id!==e?.id&&x.link===k.key));
  const oldLink=e?.link||l?.key||'',orphan=e?.link&&!links.some(x=>x.key===e.link&&x.anchor===e.anchor);
  // Preserve changed/missing links; offer explicit detach before relinking.
  const opts=[['','Manual / unlinked'],...links.filter(x=>!orphan||x.key!==oldLink).map(x=>[x.key,x.label]),...(orphan?[[oldLink,'Keep previous link (changed or removed)']]:[])];
  body=budgetField('budgetLabel','Cost name',e?.label||l?.label?.slice(0,160)||'','text','maxlength="160"')+
   budgetSelect('budgetCategory','Category',Object.entries(BUDGET_CATEGORIES),e?.category||l?.category||'misc')+
   budgetSelect('budgetLink','Link to itinerary, stay or arrival',opts,oldLink)+
   budgetField('budgetDate','Cost date (optional; otherwise linked day)',e?.date||'','date')+
   '<div class="budget-form-grid">'+budgetField('budgetEstimate',e&&budgetPaymentParent(p,e.id)?'Original estimate (retained for reference; not counted again)':'Total expected cost (blank = unknown)',money(e?.estimate),'text',num)+budgetField('budgetPaid',e&&budgetPayments(p,e.id).length?'Direct payments only (exclude the linked payment records)':'Total actually paid, including deposits (blank = unknown)',money(e?.paid),'text',num)+budgetField('budgetRefund','Refund received (optional)',money(e?.refund),'text',num)+budgetSelect('budgetStatus','Payment status',Object.entries(e&&budgetPaymentParent(p,e.id)?BUDGET_STATUS:{...BUDGET_STATUS,open:'Track payments automatically',settled:'Confirm final cost (nothing more due)'}),e&&budgetNeedsFinalReview(p,e)&&!budgetPaymentParent(p,e.id)?'open':e?.status||'open')+'</div>'+
   '<p class="muted">Enter the total, not each instalment. Payment status follows the estimate and net paid automatically. Choose Confirm final cost only when no outstanding charges remain. For no charge enter 0 explicitly. For cancellations, keep pending until any fee/refund is settled. Cost is your selected trip share; no automatic group split. '+(orphan?'The previous link changed; keep the historical cost or detach it explicitly.':'')+'</p>'+
   '<details '+(e?.basis?'open':'')+'><summary>Optional price comparison basis</summary><p>To compare options, enter traveller count, room count and nights (0 rooms/nights for non-stays). Confirm the estimate covers this same scope, including taxes and fees.</p>'+
   budgetField('budgetParty','Travellers',e?.basis?.party||'','number','min="1" max="100"')+budgetField('budgetRooms','Rooms',e?.basis?.rooms??0,'number','min="0" max="50"')+budgetField('budgetNights','Nights',e?.basis?.nights??0,'number','min="0" max="365"')+
   '<label><input id="budgetBasis" type="checkbox" '+(e?.basis?'checked':'')+'> Enable comparisons · current estimate includes all taxes and fees for this basis.</label></details>';
 }
 return '<section class="card budget-editor"><div class="row ux-wrap"><h3>'+heading+'</h3>'+budgetButton('budgetCancel','Cancel')+'</div><form id="budgetForm" data-submit="budgetSave" novalidate>'+body+'<div class="row"><button type="submit" class="btn primary">Save</button></div></form></section>';
}
function budgetRead(id){return String(document.getElementById(id)?.value??'').trim();}
function budgetChecked(id){return document.getElementById(id)?.checked===true;}
function budgetTaxEntry(amount){return {id:id('cost'),label:'TCS (difference between quoted totals)',category:'misc',date:'',link:'',anchor:'',estimate:amount,paid:null,refund:0,status:'open',basis:null};}
function budgetSave(){
 if(current!=='budget'||!budgetEditor||!budgetAvailable())return false;
 const ed=budgetEditor,p=state.trip.budgetPlan;
 if(ed.stateRef!==state||ed.signature!==budgetSignature()){alert('The trip or budget changed. Reopen the editor and review.');return false;}
 const fail=m=>{alert(m);return false;},c=p?.currency||budgetRead('budgetCurrency'),money=id=>budgetParseMoney(budgetRead(id),c);
 let next=p?clone(p):null;
 if(ed.mode==='setup'){
  const total=money('budgetTotal'),rawReserve=money('budgetReserve'),reserve=rawReserve===null?0:rawReserve;
  if(!budgetInt(total)||total===0||!budgetInt(reserve)||reserve>total)return fail('Enter a positive total and a valid reserve not exceeding it. Use plain numbers, without currency symbols or commas.');
  if(!next)next={version:1,currency:c,total,originalTotal:total,reserve,entries:[],options:[],baseline:null,reference:false};else{next.total=total;next.reserve=reserve;}
 }else if(['pay','payLinked','reclass','revise'].includes(ed.mode)){
  const existing=ed.mode==='reclass'?next.entries.find(e=>e.id===ed.key):null,key=budgetRead('budgetPaymentParent'),parent=budgetParentCandidates(next,existing).find(e=>e.id===key);
  if(!parent)return fail('Choose a valid existing estimate in the same category.');
  if(ed.mode==='revise'){
   const value=money('budgetRevisedEstimate');if(!budgetInt(value))return fail('Enter a valid new total estimate.');
   if(!confirm('Revise the estimate for '+parent.label+' to '+budgetMoney(value,c)+'? Recorded payments remain unchanged.'))return false;
   parent.estimate=value;
  }else if(ed.mode==='reclass'){
   if(!budgetCanReclassify(next,existing))return fail('This record cannot be reclassified. Review its linked costs first.');
   if(budgetPaymentParent(next,existing.id)===key)return fail('This payment is already linked to that estimate.');
   if(next.entries.some(e=>e.id!==existing.id&&budgetPaymentParent(next,e.id)===key&&e.label.trim().toLowerCase()===existing.label.trim().toLowerCase()&&e.paid===existing.paid&&e.date===existing.date))return fail('A matching payment is already linked. Review the saved records before reclassifying.');
   if(!confirm('Count '+existing.label+' as a payment against '+parent.label+' instead of a separate expense? Confirm it is not already included in another recorded payment. Existing payments and dates are preserved.'))return false;
   budgetSetSettlement(next,existing.id,key);
  }else{
   const label=budgetRead('budgetPaymentLabel'),paid=money('budgetPaymentAmount'),date=budgetRead('budgetPaymentDate');
   const l=ed.mode==='payLinked'?budgetLinks(state.trip,state.activities).find(x=>x.key===ed.key):null;
   if(!budgetText(label)||!budgetInt(paid)||paid<=0||!validDateValue(date)||next.entries.length>=BUDGET_LIMIT||(ed.mode==='payLinked'&&(!l||next.entries.some(e=>e.link===l.key))))return fail('Enter a payment name, positive amount and valid date. The selected itinerary item must be unlinked.');
   if(l&&parent.category!==l.category&&!budgetCoverage(state.trip,state.activities).some(x=>x.key===l.key&&x.entryId===parent.id))return fail('Choose an estimate matching the itinerary category or confirmed package coverage.');
   if(next.entries.some(e=>e.label.trim().toLowerCase()===label.toLowerCase()&&e.paid===paid&&e.date===date&&e.category===parent.category))return fail('A matching payment record already exists. Review or edit the saved record instead.');
   if(!confirm('Record '+budgetMoney(paid,c)+' against '+parent.label+'? Confirm this amount is not already included in another recorded payment.'))return false;
   const entry={id:id('budget-pay'),label,category:parent.category,date,link:l?.key||'',anchor:l?.anchor||'',estimate:null,paid,refund:0,status:'settled',basis:null};
   next.entries.push(entry);budgetSetSettlement(next,entry.id,parent.id);
  }
  if(ed.mode!=='revise'&&budgetChecked('budgetPaymentFull')){
   if(!(parent.estimate!==null&&budgetCombinedNet(next,parent)<parent.estimate)&&!confirm('Mark the entire cost '+parent.label+' as settled at '+budgetMoney(budgetCombinedNet(next,parent),c)+' net paid? Confirm there are no additional unrecorded direct payments or outstanding charges.'))return false;
   if(parent.paid===null)parent.paid=0;parent.status='settled';
   if(!budgetConfirmFinalCost(next,parent,c))return false;
  }
 }else if(ed.mode==='package'){
  const base=money('packageBase'),inclusive=money('packageInclusive');
  if(base===undefined||inclusive===undefined||base===0||inclusive===0||(base!==null&&inclusive!==null&&inclusive<base))return fail('Enter valid quoted totals in the budget currency. Inclusive total cannot be less than the subtotal.');
  const links=budgetLinks(state.trip,state.activities).filter(l=>!next.entries.some(e=>e.link===l.key)),coverage=budgetCoverage(state.trip,state.activities).filter(x=>next.entries.some(e=>e.link===x.key&&budgetPaymentParent(next,e.id))); 
  for(const [i,l] of links.entries()){
   const key=budgetRead('packageCover-'+i);if(!key)continue;
   const e=next.entries.find(x=>x.id===key);if(!budgetCoverageEntry(e,next))return fail('Select a valid existing aggregate cost for each included item.');
   coverage.push(budgetCoverRow(l,e));
  }
  if(budgetChecked('packageAddTcs')){
   if(!base||!inclusive||inclusive<=base||next.entries.length>=BUDGET_LIMIT||next.entries.some(e=>/\b(?:TCS|tax collected at source|quoted package estimate|package total|inclusive)\b/i.test(e.label)))return fail('Cannot add TCS: review the quoted totals and existing package or TCS cost first. No duplicate was added.');
   if(!confirm('Add '+budgetMoney(inclusive-base,c)+' as an estimated TCS cost from the two quoted totals? Confirm it is not already included. No payment is recorded.'))return false;
   next.entries.push(budgetTaxEntry(inclusive-base));
  }
  if(budgetChecked('packageSetLimit')){if(!inclusive||inclusive<next.reserve)return fail('Enter an inclusive total that covers the existing reserve.');next.total=inclusive;}
  const roots=p.entries.filter(e=>!budgetPaymentParent(p,e.id)),itemised=roots.filter(e=>!e.link&&!/\b(?:TCS|tax collected at source)\b/i.test(e.label));
  const inferred=itemised.length===roots.length&&itemised.length&&itemised.every(e=>e.estimate!==null)?itemised.reduce((sum,e)=>sum+e.estimate,0):null;
  next.packageReview={base,inclusive,selectedBase:p.packageReview?.selectedBase??(base&&budgetInt(inferred)?inferred:null),coverage};
  if(!next.baseline&&budgetChecked('packageCaptureBaseline')){
   const m=budgetModel({...state.trip,budgetPlan:next},state.activities);
   next.baseline={at:new Date().toISOString(),allocation:next.total,known:m.projected,unknown:m.unknown+m.orphan.length,categories:Object.fromEntries(Object.entries(m.categories).map(([k,v])=>[k,v.forecast]))};
  }
 }else if(ed.mode==='option'){
  const e=next?.entries.find(x=>x.id===ed.key),label=budgetRead('budgetOptionLabel'),amount=money('budgetOptionAmount');
  if(!e||!budgetCanCompare(next,e)||!e.basis||e.estimate===null||!budgetChecked('budgetConfirmBasis')||!budgetText(label)||!budgetInt(amount)||next.options.length>=BUDGET_OPTION_LIMIT||budgetModel(state.trip,state.activities).orphan.some(x=>x.id===e.id))return fail('Enter a comparable price and confirm the matching basis. Resolve changed links first.');
  next.options.push({id:id('budget-opt'),entryId:e.id,label,amount,basis:clone(e.basis),anchor:e.anchor});
 }else{
  const previous=ed.mode==='entry'?next?.entries.find(x=>x.id===ed.key):null;
  const link=budgetRead('budgetLink'),l=budgetLinks(state.trip,state.activities).find(x=>x.key===link);
  // Existing link anchors are immutable until explicitly detached.
  if(previous?.link&&link&&link!==previous.link)return fail('Detach and save the original cost first, then link only if it is the same expense.');
  const anchor=link?(previous?.link===link?previous.anchor:l?.anchor):'';
  const paid=money('budgetPaid'),estimate=money('budgetEstimate'),rawRefund=money('budgetRefund'),refund=rawRefund===null?0:rawRefund;
  const party=budgetRead('budgetParty'),rooms=budgetRead('budgetRooms'),nights=budgetRead('budgetNights');
  const basis=budgetChecked('budgetBasis')?{party:Number(party),rooms:Number(rooms),nights:Number(nights)}:null;
  if(basis&&(!party||rooms===''||nights===''||estimate===null||estimate===undefined))return fail('Enter an estimate, travellers, rooms and nights to enable comparisons.');
  const e={id:previous?.id||id('budget-cost'),label:budgetRead('budgetLabel'),category:budgetRead('budgetCategory'),date:budgetRead('budgetDate'),link,anchor,estimate,paid,refund,status:budgetRead('budgetStatus'),basis};
  if(!budgetEntryValid(e)||(link&&!l&&previous?.link!==link)||next.entries.some(x=>x.id!==e.id&&link&&x.link===link))return fail('Choose a valid name, link, category, date and amounts. Refund cannot exceed recorded payments; settled costs require an actual payment (0 is allowed).');
  if(previous){next.entries=next.entries.map(x=>x.id===e.id?e:x);if(previous.link!==e.link||previous.anchor!==e.anchor||previous.category!==e.category||previous.label!==e.label||JSON.stringify(previous.basis)!==JSON.stringify(e.basis))next.options=next.options.filter(x=>x.entryId!==e.id);}
  else{if(next.entries.length>=BUDGET_LIMIT)return fail('Budget entry limit reached.');if(link&&budgetCoverage(state.trip,state.activities).some(x=>x.key===link)&&!confirm('This item is already covered by a package cost. Add only a separate additional expense?'))return false;next.entries.push(e);}
  if(e.status==='settled'&&!budgetPaymentParent(next,e.id)&&!budgetConfirmFinalCost(next,e,c))return false;
 }
 budgetPruneFinalCosts(next);
 if(!validBudgetPlan(next))return fail('Invalid budget values or linked payment relationship. Keep payments in the same category as their estimate; detach explicitly before changing it.');
 if(!commitRecordChange(()=>{state.trip.budgetPlan=next;})){ed.stateRef=state;alert('Budget not saved. Previously saved records remain unchanged.');return false;}
 budgetEditor=null;go('budget',false,true,true);return true;
}
function budgetChange(action,key=''){
 if(current!=='budget'||!budgetAvailable()||!state.trip.budgetPlan||budgetEditor)return false;
 const p=state.trip.budgetPlan,next=clone(p),m=budgetModel(state.trip,state.activities);
 if(action==='baseline'){
  if(p.baseline||!confirm('Capture the current known planning forecast? It remains unchanged as costs evolve. Unknown costs are recorded separately.'))return false;
  next.baseline={at:new Date().toISOString(),allocation:p.total,known:m.projected,unknown:m.unknown+m.orphan.length,categories:Object.fromEntries(Object.entries(m.categories).map(([k,v])=>[k,v.forecast]))};
 }else if(action==='reference'){
  if(!m.final&&!p.reference)return false;
  if(!confirm(p.reference?'Remove approval to show this budget as a future reference?':'Approve this trip budget as a manual reference for future planning? No automatic profiling or changes.'))return false;
  next.reference=!p.reference;
 }else if(action==='deleteEntry'){
  if(budgetPayments(next,key).length){alert('This estimate has linked payments. Reclassify or detach those payments before deleting it.');return false;}
  if(!next.entries.some(e=>e.id===key)||!confirm('Delete this cost and its saved comparisons? This removes its payments and estimates from totals.'))return false;
  budgetSetSettlement(next,key,'');
  next.entries=next.entries.filter(e=>e.id!==key);next.options=next.options.filter(o=>o.entryId!==key);if(next.packageReview)next.packageReview.coverage=next.packageReview.coverage.filter(x=>x.entryId!==key);
 }else if(action==='confirmFinalCost'){
  const e=next.entries.find(r=>r.id===key);
  if(!e||budgetPaymentParent(next,e.id)||e.status.startsWith('cancelled')||e.estimate===null||budgetCombinedNet(next,e)===null||budgetCombinedNet(next,e)>=e.estimate||budgetHasFinalCost(next,e))return false;
  if(e.paid===null)e.paid=0;e.status='settled';
  if(!budgetConfirmFinalCost(next,e,p.currency))return false;
 }else if(action==='detachPayment'){
  if(!budgetPaymentParent(next,key)||!confirm('Treat this payment as a separate expense again? Its original estimate, payment and refund are preserved. The trip estimate may increase.'))return false;
  budgetSetSettlement(next,key,'');
 }else if(action==='deleteOption'){
  if(!next.options.some(o=>o.id===key)||!confirm('Delete this price alternative?'))return false;
  next.options=next.options.filter(o=>o.id!==key);
 }else if(action==='applyOption'){
  const o=p.options.find(x=>x.id===key),change=o&&budgetCompare(state.trip,state.activities,p,o);
  if(!change||!confirm('Use this alternative as the new estimate only? Actual payments/refunds and itinerary are unchanged. No booking is made.'))return false;
  next.entries.find(e=>e.id===o.entryId).estimate=o.amount;
 }else if(action==='remove'){
  if(!confirm('Remove this trip budget, cost records, comparisons and saved forecast? Other trip data remains unchanged.'))return false;
  if(!commitRecordChange(()=>{delete state.trip.budgetPlan;}))return false;
  go('budget',false,true,true);return true;
 }else return false;
 budgetPruneFinalCosts(next);
 if(!validBudgetPlan(next)||!commitRecordChange(()=>{state.trip.budgetPlan=next;}))return false;
 go('budget',false,true,true);return true;
}
function budgetOptionRows(t,activities,p,e,model){
 const rows=p.options.filter(o=>o.entryId===e.id).sort((a,b)=>a.amount-b.amount);
 if(!rows.length)return '';
 return '<details class="budget-options"><summary>Compare '+rows.length+' saved price option(s)</summary>'+rows.map(o=>{
  const x=budgetCompare(t,activities,p,o,model);
  return '<div class="budget-line"><div><b>'+esc(o.label)+'</b> · '+esc(budgetMoney(o.amount,p.currency))+(x?'<small>'+(x.delta<0?'Cheaper by ':x.delta>0?'Higher by ':'Same as current · ')+esc(budgetMoney(Math.abs(x.delta),p.currency))+' · '+(x.uncertain?'Provisional balance ':'Projected balance ')+esc(budgetMoney(x.balance,p.currency))+' · '+(x.available<0?'Exceeds allocation after reserve by '+esc(budgetMoney(-x.available,p.currency)):x.uncertain?'Within known allocation only':'Within allocation after reserve')+'</small>':'<small>Comparison unavailable: linked item, basis or settlement changed.</small>')+'</div><div class="row ux-wrap">'+(x?budgetButton('budgetApplyOption','Use estimate',o.id):'')+budgetButton('budgetDeleteOption','Remove',o.id)+'</div></div>';
 }).join('')+'</details>';
}
function budgetRecordMarkup(t,activities,p,e,m,linkLabels,money){
 const parentId=budgetPaymentParent(p,e.id),parent=p.entries.find(x=>x.id===parentId),isPayment=!!parent;
 const paid=isPayment?budgetNet(e):budgetCombinedNet(p,e),forecast=isPayment?budgetNet(e):budgetCombinedForecast(p,e);
 const children=budgetPayments(p,e.id),shown=isPayment?forecast:(e.estimate??forecast),review=!isPayment&&budgetNeedsFinalReview(p,e);
 return '<article class="budget-cost'+(isPayment?' budget-payment':'')+'"><div class="row ux-wrap"><div><b>'+esc(e.label)+'</b><small>'+esc(e.date||'Linked day / undated')+' · '+(isPayment?'Payment against '+esc(parent.label):esc(budgetPaymentStatus(p,e)))+'</small></div><b>'+money(shown)+'</b></div>'+
 (isPayment?'<p class="muted">Paid '+money(e.paid)+' · Refund '+money(e.refund)+'</p>':'<p class="muted">Estimated '+money(e.estimate)+' · Paid so far '+money(paid)+' · Outstanding '+money(forecast===null?null:forecast-(paid??0))+(forecast!==null&&e.estimate!==null&&forecast!==e.estimate?' · '+(budgetEffectiveSettled(p,e)?'Final cost ':'Projected cost ')+money(forecast):'')+'</p>')+
 (review?'<p class="muted">Previously marked settled below the estimate. Remaining amount is counted until you confirm the final cost.</p>':'')+
 (m.orphan.some(x=>x.id===e.id)?'<p class="budget-alert">Original itinerary or reservation link changed. Cost retained; review the link.</p>':e.link?'<small>Linked to '+esc(linkLabels.get(e.link)||'trip item')+'</small>':'')+
 (!budgetEditor?'<div class="row ux-wrap">'+budgetButton('budgetEdit','Edit',e.id)+(review?budgetButton('budgetConfirmFinalCost','Confirm final cost',e.id):'')+(!isPayment&&budgetParentCandidates(p).some(x=>x.id===e.id)&&p.entries.length<BUDGET_LIMIT?budgetButton('budgetPay','Record payment',e.id):'')+(budgetCanReclassify(p,e)?budgetButton('budgetReclass',isPayment?'Change estimate':'Reclassify as payment',e.id):'')+(isPayment?budgetButton('budgetDetachPayment','Treat as extra expense',e.id):'')+(!isPayment&&e.basis&&e.estimate!==null&&budgetCanCompare(p,e)&&!m.orphan.some(x=>x.id===e.id)&&p.options.length<BUDGET_OPTION_LIMIT?budgetButton('budgetCompare','Compare price',e.id):'')+budgetButton('budgetDeleteEntry','Delete',e.id)+'</div>':'')+(!budgetEditor&&!isPayment?budgetOptionRows(t,activities,p,e,m):'')+
 (children.length?'<div class="budget-payment-list">'+children.map(x=>budgetRecordMarkup(t,activities,p,x,m,linkLabels,money)).join('')+'</div>':'')+'</article>';
}
function budgetManageMarkup(p,m,reviewPackage){
 const q=p.packageReview,money=x=>esc(budgetMoney(x,p.currency).replace(/\u00a0/g,' '));
 const quote=q&&(q.inclusive||q.base)?'<div class="budget-quote"><small>Supplier quoted package'+(q.inclusive?' (including TCS)':'')+'</small><b>'+money(q.inclusive||q.base)+'</b>'+(q.base&&q.selectedBase!==null&&q.base!==q.selectedBase?'<small>Selected costs differ from quoted subtotal by '+money(Math.abs(q.selectedBase-q.base))+'. Review package pricing.</small>':'')+'</div>':'';
 return '<details class="card budget-advanced"><summary class="btn">Edit budget</summary><div class="budget-management">'+budgetButton('budgetSetup','Change budget limit')+
 (reviewPackage?quote+(m.covered.length?'<p class="muted">'+m.covered.length+' itinerary item(s) covered by confirmed package costs.</p>':'')+budgetButton('budgetPackage','Review package'):'')+
 '<details><summary>Other settings</summary>'+(!p.baseline?budgetButton('budgetBaseline','Save current estimate'):'')+((m.final||p.reference)?budgetButton('budgetReference',p.reference?'Remove reference approval':'Approve as future budget reference'):'')+budgetButton('budgetRemove','Remove this budget')+'</details></div></details>';
}
function pageBudget(){
 const t=state.trip,p=t.budgetPlan,activities=state.activities,editable=budgetAvailable();
 const top='<section class="panel budget-page"><div class="row ux-wrap"><div><h2>Trip budget</h2><p class="muted">'+esc(t.name||'My trip')+' · Estimates and payments you review; no live prices.</p></div>'+budgetButton('go','← My trip','trip')+'</div>';
 if(!editable)return top+'<p class="callout">Budget changes are disabled while saved data needs recovery or an account operation is running.</p>'+budgetSummary(t,activities,false)+'</section>';
 if(!p)return top+(budgetEditor?budgetForm():budgetButton('budgetSetup','Set budget','',true)+budgetRefs(null))+'</section>';
 const m=budgetModel(t,activities),linkLabels=new Map(budgetLinks(t,activities).map(l=>[l.key,l.label])),money=x=>esc(budgetMoney(x,p.currency).replace(/\u00a0/g,' ')),canAdd=!budgetEditor&&p.entries.length<BUDGET_LIMIT;
 const reviewPackage=p.packageReview||t.pdfImportFingerprint||activities.some(a=>String(a.recommendationReason||'').startsWith('PDF itinerary · reviewed suggestion'));
 return top+budgetMetrics(p,m,true,t)+
 (budgetEditor?budgetForm():('<div class="row ux-wrap budget-actions">'+(canAdd?budgetButton('budgetExpense','+ Add expense','',true):'')+budgetManageMarkup(p,m,reviewPackage)+'</div>'))+
 '<section class="card budget-category-glance budget-cost-records"><h3>Budget breakdown</h3>'+Object.entries(BUDGET_CATEGORIES).map(([k,l])=>{
  const a=m.categories[k],roots=p.entries.filter(e=>e.category===k&&!budgetPaymentParent(p,e.id)),has=roots.some(e=>budgetCombinedForecast(p,e)!==null)||a.actual>0,covered=budgetLinks(t,activities).some(l=>l.category===k&&m.covered.some(x=>x.key===l.key));
  const estimate=roots.reduce((sum,e)=>sum+(e.estimate??budgetCombinedForecast(p,e)??budgetCombinedNet(p,e)??0),0);
  const value=has?money(m.final?a.actual:a.forecast):covered?'Included in package':'Not estimated';
  return '<details name="tc-budget-category" class="budget-category budget-category--'+k+'"><summary><span><b>'+l+'</b>'+(!m.final&&a.actual?'<small>Paid '+money(a.actual)+'</small>':'')+(!m.final&&has&&estimate!==a.forecast?'<small>Original estimate '+money(estimate)+'</small>':'')+'</span><span>'+value+'</span></summary><div class="budget-category-detail">'+(roots.length?'<p class="muted">Paid '+money(a.actual)+' · Outstanding estimate '+money(a.forecast-a.actual)+(a.unknown?' · '+a.unknown+' cost(s) to review':'')+'</p>'+roots.map(e=>budgetRecordMarkup(t,activities,p,e,m,linkLabels,money)).join(''):'<p class="muted">'+(covered?'Confirmed in package. Costs are recorded against the linked aggregate estimate.':'No separate costs recorded.')+'</p>')+'</div></details>';
 }).join('')+'</section>'+
 (m.missing.length?'<details class="card budget-items-review" '+(!p.entries.length?'open':'')+'><summary>Costs to review ('+m.missing.length+')</summary>'+'<p class="muted">Confirm inclusions in Edit budget or enter known costs. Unknown prices are not assumed free.</p>'+m.missing.slice(0,40).map(l=>'<div class="budget-line"><span>'+esc(l.label)+'</span>'+(canAdd&&!p.entries.some(e=>e.link===l.key)?budgetButton(budgetParentCandidates(p).some(e=>e.category===l.category)||budgetCoverage(t,activities).some(x=>x.key===l.key)?'budgetItem':'budgetLink','Add cost',l.key):'<small>Resolve older link or open editor.</small>')+'</div>').join('')+(m.missing.length>40?'<p class="muted">More items are available in the Add cost link selector.</p>':'')+'</details>':'')+
 '' +'</section>';
}

/* PR-018: existing-screen entry points and a local, explicit trip readiness editor. */
function readyButton(action,label,arg='',primary=false){return '<button type="button" class="btn '+(primary?'primary':'')+'" data-action="'+action+'" data-arg="'+esc(arg)+'">'+esc(label)+'</button>';}
function readySummary(t,editable=true,compact=false){
 const m=readyModel(t),exists=readyHasContent(t.readinessPlan);
 if(!exists&&!editable)return '';
 const review=m.staleTasks.length+m.stalePlaces.length+(m.meetingStale?1:0);
 return '<section class="card readiness-summary"><div class="row ux-wrap"><div><h3>Trip readiness</h3><small>'+(!exists?'Optional essentials and group checklist.':m.done+' of '+m.p.tasks.length+' checks done · '+m.p.places.length+' saved public place(s) · '+m.roles+' role(s)'+(review?' · '+review+' need review':''))+'</small></div>'+
 (editable&&(!journeyReadOnly(t)||exists)?readyButton('readyOpen',journeyReadOnly(t)?'View readiness records':exists?'Manage readiness':'Set up readiness','essentials',!compact):'')+'</div></section>';
}
function readyAvailable(){return !entryPending&&!accountBusy()&&(!storageReadFailed||demoMode||temporaryMode||inAccountMode());}
function readySignature(){return JSON.stringify([state.trip.id,state.trip.destination,state.trip.startDate,state.trip.endDate,state.trip.readinessPlan||null]);}
function readyKind(){return readinessTab==='group'?'group':'essential';}
function readyOpen(tab='essentials'){
 if(!['essentials','group'].includes(tab)||entryPending)return false;
 if(current==='readiness')return readySwitch(tab);
 const previous=readinessTab;readinessTab=tab;
 if(!go('readiness',false,false,true)){readinessTab=previous;return false;}
 return true;
}
function readySwitch(tab){
 if(current!=='readiness'||!['essentials','group'].includes(tab))return false;
 if(tab===readinessTab)return true;
 if(readinessEditor&&!confirm('Discard the open readiness form?'))return false;
 readinessEditor=null;readinessTab=tab;go('readiness',false,true,true);return true;
}
function readyEdit(mode,key=''){if(journeyReadOnly())return false;
 if(current!=='readiness'||!readyAvailable())return false;
 const p=state.trip.readinessPlan||newReadiness(),kind=readyKind();
 if(!['place','task','role','coordination'].includes(mode)||(mode==='place'&&(kind!=='essential'||!readyDestination(state.trip)))||(['role','coordination'].includes(mode)&&kind!=='group')||(mode==='coordination'&&key))return false;
 const rows=mode==='place'?p.places:mode==='task'?p.tasks:mode==='role'?p.roles:[],limit=mode==='place'?READY_PLACE_LIMIT:mode==='task'?READY_TASK_LIMIT:READY_ROLE_LIMIT;
 if(mode!=='coordination'&&(key?!rows.some(x=>x.id===key&&(mode!=='task'||x.kind===kind)):rows.length>=limit))return false;
 if(readinessEditor&&!confirm('Discard the open readiness form?'))return false;
 readinessEditor={mode,key,kind,signature:readySignature(),stateRef:state};
 go('readiness',false,true,true);return true;
}
function readyCancel(){if(current!=='readiness'||!readinessEditor)return false;readinessEditor=null;go('readiness',false,true,true);return true;}
function readyRead(id){return String(document.getElementById(id)?.value??'').trim();}
function readyChecked(id){return document.getElementById(id)?.checked===true;}
function readyField(id,label,value='',type='text',max=160){return '<label for="'+id+'">'+esc(label)+'</label><input class="field" id="'+id+'" type="'+type+'" value="'+esc(value)+'" '+(type==='text'?'maxlength="'+max+'" autocomplete="off"':'')+'>';}
function readySelect(id,label,options,value){return '<label for="'+id+'">'+esc(label)+'</label><select class="field" id="'+id+'">'+optionMarkup(options,value)+'</select>';}
function readyRoleOptions(p){return [['','Unassigned'],...p.roles.map(r=>[r.id,r.label])];}
function readyForm(){
 if(!readinessEditor)return '';
 const ed=readinessEditor,p=state.trip.readinessPlan||newReadiness(),destination=readyDestination(state.trip);let heading='',body='';
 if(ed.mode==='place'){
  const old=p.places.find(x=>x.id===ed.key);
  heading=old?'Edit public place reference':'Add public place reference';
  body='<p>Destination: <b>'+esc(destination)+'</b></p>'+readySelect('readyPlaceKind','Category',Object.entries(READY_KINDS),old?.kind||'other')+readyField('readyPlaceLabel','Public place name',old?.label||'','text',120)+readyField('readyPlaceArea','Public locality or area (optional)',old?.area||'','text',160)+readyField('readyPlaceChecked','Date you independently checked it (optional)',old?.checkedOn||'','date')+
   (old?'<label class="readiness-check"><input id="readyPlaceRechecked" type="checkbox"> I have independently checked this reference for the destination shown above.</label>':'')+
   (old&&readyPlaceStale(old,state.trip)?'<p class="callout">Previously saved for '+esc(old.destination)+'. Confirm it belongs to this destination before saving, or retain the old record using Cancel.</p>':'')+
   '<p class="muted">Use public names and areas only. No personal addresses, coordinates, contacts, health details or payment information. This is your reference, not a verified venue, emergency directory or availability check.</p>';
 }else if(ed.mode==='task'){
  const old=p.tasks.find(x=>x.id===ed.key);
  heading=old?'Edit checklist item':'Add checklist item';
  body=readyField('readyTaskLabel','What needs checking?',old?.label||'')+readySelect('readyPhase','When',Object.entries(READY_PHASES),old?.phase||'before')+readySelect('readyRole','Responsible role (optional)',readyRoleOptions(p),old?.roleId||'')+
   '<p class="muted">Keep tasks general, trip-specific and non-recurring. Use My Priorities for personal recurring reminders. Editing a completed task’s wording, phase or destination reopens it for confirmation.</p>'+
   (old&&readyTaskStale(old,state.trip)?'<p class="callout">Destination changed. Saving this item updates its scope and leaves it open for a fresh check.</p>':'');
 }else if(ed.mode==='role'){
  const old=p.roles.find(x=>x.id===ed.key);
  heading=old?'Edit group role':'Add group role';
  body=readyField('readyRoleLabel','Role or alias (e.g. Navigator)',old?.label||'','text',60)+'<p class="muted">Use a role or generic alias, not a person’s full name or identifying details. Assign roles to trip checklist items; no invitations or shared account access are created.</p>';
 }else{
  const c=p.coordination;
  heading='Group arrangements';
  body='<p>Destination: <b>'+esc(destination||'Not set')+'</b></p>'+
   readyField('readyMeeting','Public meeting point (optional)',c?.meeting||'')+readyField('readyMeetingDate','Meeting date (optional)',c?.date||'','date')+readyField('readyMeetingTime','Meeting time (optional)',c?.time||'','time')+readyField('readyFallback','Fallback arrangement (optional)',c?.fallback||'')+
   '<h4>Group planning needs (optional)</h4>'+Object.entries(READY_NEEDS).map(([key,label])=>'<label class="readiness-check"><input id="readyNeed-'+key+'" type="checkbox" '+(c?.needs.includes(key)?'checked':'')+'> '+label+'</label>').join('')+
   (c&&readyMeetingStale(c,state.trip)?'<p class="callout">Destination or trip dates changed. Review the meeting details before saving. A saved meeting does not prove that everyone agreed or arrived.</p>':'')+
   '<p class="muted">Use general arrangements and public landmarks only; no private contact, identity, location tracking or medical details. These selections are reminders, not automatic changes to itinerary or Travel DNA.</p>';
 }
 return '<section class="card readiness-editor"><div class="row ux-wrap"><h3>'+heading+'</h3>'+readyButton('readyCancel','Cancel')+'</div><form id="readinessForm" data-submit="readySave" novalidate>'+body+'<div class="row"><button type="submit" class="btn primary">Save</button></div></form></section>';
}
function readyCommit(next){
 if(!validReadiness(next)){alert('Invalid readiness data or record limit reached. Check entries.');return false;}
 return commitRecordChange(()=>{if(readyHasContent(next))state.trip.readinessPlan=next;else delete state.trip.readinessPlan;});
}
function readySave(){if(journeyReadOnly())return false;
 if(current!=='readiness'||!readinessEditor||!readyAvailable())return false;
 const ed=readinessEditor,t=state.trip,p=clone(t.readinessPlan||newReadiness()),destination=readyDestination(t),fail=m=>{alert(m);return false;};
 if(ed.stateRef!==state||ed.signature!==readySignature())return fail('The trip or readiness details changed. Reopen the editor before saving.');
 if(ed.mode==='place'){
  const old=p.places.find(x=>x.id===ed.key);
  const v={id:old?.id||id('ready-place'),kind:readyRead('readyPlaceKind'),label:readyRead('readyPlaceLabel'),area:readyRead('readyPlaceArea'),destination,checkedOn:readyRead('readyPlaceChecked')};
  if(!validReadyPlace(v)||(v.checkedOn&&v.checkedOn>dateKey(new Date())))return fail('Enter a public place name, destination and valid check date no later than today.');
  if(old&&readyPlaceStale(old,t)&&!readyChecked('readyPlaceRechecked'))return fail('Confirm this reference is for the current destination, or cancel to retain the existing reference.');
  const identityChanged=old&&(old.kind!==v.kind||old.label!==v.label||old.area!==v.area||!readySameDestination(old.destination,t));
  if(identityChanged&&v.checkedOn&&!readyChecked('readyPlaceRechecked'))return fail('Confirm the changed reference was independently checked, or leave the check date blank.');
  if(p.places.some(x=>x.id!==v.id&&x.kind===v.kind&&x.label.toLowerCase()===v.label.toLowerCase()&&x.area.toLowerCase()===v.area.toLowerCase()&&readySameDestination(x.destination,t)))return fail('This public place is already saved for this destination.');
  if(old)p.places=p.places.map(x=>x.id===v.id?v:x);else p.places.push(v);
 }else if(ed.mode==='task'){
  const old=p.tasks.find(x=>x.id===ed.key),label=readyRead('readyTaskLabel'),phase=readyRead('readyPhase'),roleId=readyRead('readyRole');
  const v={id:old?.id||id('ready-task'),kind:ed.kind,label,phase,roleId,done:!!(old?.done&&old.label===label&&old.phase===phase&&!readyTaskStale(old,t)),template:old?.template||'',destination:ed.kind==='essential'?destination:''};
  if(!validReadyTask(v)||(roleId&&!p.roles.some(r=>r.id===roleId)))return fail('Enter a checklist item, valid phase and optional existing role.');
  if(old)p.tasks=p.tasks.map(x=>x.id===v.id?v:x);else p.tasks.push(v);
 }else if(ed.mode==='role'){
  const old=p.roles.find(x=>x.id===ed.key),v={id:old?.id||id('ready-role'),label:readyRead('readyRoleLabel')};
  if(!validReadyRole(v)||p.roles.some(x=>x.id!==v.id&&x.label.toLowerCase()===v.label.toLowerCase()))return fail('Enter a unique role or alias of 1–60 characters.');
  if(old)p.roles=p.roles.map(x=>x.id===v.id?v:x);else p.roles.push(v);
 }else if(ed.mode==='coordination'){
  const v={destination,meeting:readyRead('readyMeeting'),date:readyRead('readyMeetingDate'),time:readyRead('readyMeetingTime'),fallback:readyRead('readyFallback'),needs:Object.keys(READY_NEEDS).filter(k=>readyChecked('readyNeed-'+k))};
  if(!validReadyCoordination(v))return fail('Enter a public meeting point for meeting date/time or fallback details, or choose group planning needs. Use Remove arrangements to clear them.');
  if(v.meeting&&!destination)return fail('Set a trip destination before saving a public meeting point.');
  if(v.date&&((t.startDate&&v.date<t.startDate)||(t.endDate&&v.date>t.endDate)))return fail('Choose a meeting date within the saved trip dates.');
  p.coordination=v;
 }else return false;
 if(!readyCommit(p)){ed.stateRef=state;alert('Readiness not saved. Your earlier records remain unchanged.');return false;}
 readinessEditor=null;go('readiness',false,true,true);return true;
}
function readyChange(action,key=''){if(journeyReadOnly())return false;
 if(current!=='readiness'||!readyAvailable()||readinessEditor)return false;
 const t=state.trip,p=clone(t.readinessPlan||newReadiness());
 if(action==='templates'){
  const kind=readyKind(),destination=readyDestination(t),existing=new Set(p.tasks.map(x=>x.template).filter(Boolean));
  const items=Object.entries(READY_TEMPLATES).filter(([k,v])=>v.kind===kind&&!existing.has(k));
  if(!items.length)return false;
  if(p.tasks.length+items.length>READY_TASK_LIMIT){alert('Not enough room for all suggested checks. Remove unused items or add individual checks.');return false;}
  p.tasks.push(...items.map(([k,v])=>({id:id('ready-task'),kind:v.kind,label:v.label,phase:v.phase,roleId:'',done:false,template:k,destination:v.kind==='essential'?destination:''})));
 }else if(action==='toggle'||action==='recheck'){
  const task=p.tasks.find(x=>x.id===key&&x.kind===readyKind());if(!task)return false;
  const stale=readyTaskStale(task,t);
  if(action==='toggle'){if(stale){alert('Destination changed. Recheck this item for the current trip first.');return false;}task.done=!task.done;}
  else{if(!stale||!confirm('Reopen this check for the current destination? Its previous completion no longer applies.'))return false;task.destination=readyDestination(t);task.done=false;}
 }else if(action==='deleteTask'){
  if(!p.tasks.some(x=>x.id===key&&x.kind===readyKind())||!confirm('Remove this checklist item?'))return false;
  p.tasks=p.tasks.filter(x=>x.id!==key);
 }else if(action==='deletePlace'){
  if(readyKind()!=='essential'||!p.places.some(x=>x.id===key)||!confirm('Remove this saved public place reference?'))return false;
  p.places=p.places.filter(x=>x.id!==key);
 }else if(action==='deleteRole'){
  if(readyKind()!=='group'||!p.roles.some(x=>x.id===key)||!confirm('Remove this group role and clear its assignments? Checklist items and completion stay.'))return false;
  p.roles=p.roles.filter(x=>x.id!==key);p.tasks.forEach(x=>{if(x.roleId===key)x.roleId='';});
 }else if(action==='removeCoordination'){
  if(readyKind()!=='group'||!p.coordination||!confirm('Remove group meeting and planning-needs details? Checklist and roles stay.'))return false;
  p.coordination=null;
 }else if(action==='remove'){
  if(!readyHasContent(t.readinessPlan)||!confirm('Remove this trip’s readiness checklist, public place references, group roles and arrangements? Trip, itinerary, budget and unrelated data stay.'))return false;
  if(!readyCommit(newReadiness()))return false;go('readiness',false,true,true);return true;
 }else return false;
 if(!readyCommit(p))return false;go('readiness',false,true,true);return true;
}
function readyTaskRows(t,p,kind,editable){
 const rows=p.tasks.filter(x=>x.kind===kind),done=rows.filter(x=>x.done&&!readyTaskStale(x,t)).length,existing=new Set(p.tasks.map(x=>x.template)),newCount=Object.entries(READY_TEMPLATES).filter(([k,v])=>v.kind===kind&&!existing.has(k)).length;
 return '<section class="card"><div class="row ux-wrap"><div><h3>'+(kind==='group'?'Group checklist':'Destination checklist')+'</h3><small>'+done+' of '+rows.length+' checked</small></div>'+(editable&&p.tasks.length<READY_TASK_LIMIT?readyButton('readyAddTask','+ Add check','',true):'')+'</div>'+
 (editable&&newCount?'<p>'+readyButton('readyTemplates','Add '+newCount+' suggested check'+(newCount===1?'':'s'))+'</p>':'')+
 (rows.length?Object.entries(READY_PHASES).map(([phase,label])=>{const list=rows.filter(x=>x.phase===phase);return list.length?'<h4>'+label+'</h4>'+list.map(x=>{
  const stale=readyTaskStale(x,t),role=p.roles.find(r=>r.id===x.roleId);
  return '<article class="readiness-line"><div><b>'+esc(x.label)+'</b><small>'+esc(role?'Role: '+role.label:'Unassigned')+' · '+(stale?'Destination changed — review':x.done?'Checked':'Open')+'</small></div>'+
   (editable?'<div class="row ux-wrap">'+(stale?readyButton('readyRecheck','Recheck',x.id):readyButton('readyToggle',x.done?'Reopen':'Mark checked',x.id,!x.done))+readyButton('readyEditTask','Edit',x.id)+readyButton('readyDeleteTask','Remove',x.id)+'</div>':'')+'</article>';
 }).join(''):'';}).join(''):'<p class="muted">No checklist items yet. Add only checks relevant to this trip.</p>')+'</section>';
}
function readyPlaceRows(t,p,editable){
 return '<section class="card"><div class="row ux-wrap"><div><h3>Saved public essentials</h3><small>References you enter and check yourself; not live listings.</small></div>'+(editable&&readyDestination(t)&&p.places.length<READY_PLACE_LIMIT?readyButton('readyAddPlace','+ Add place','',true):'')+'</div>'+
 (!readyDestination(t)?'<p class="muted">Set a trip destination first to add public place references.</p>'+(editable?readyButton('setupTrip','Set trip destination'):''):'')+
 (p.places.length?p.places.map(x=>'<article class="readiness-line"><div><b>'+esc(x.label)+'</b><small>'+esc(READY_KINDS[x.kind])+(x.area?' · '+esc(x.area):'')+' · '+esc(x.destination)+'</small><small>'+ (readyPlaceStale(x,t)?'Destination changed — review before using. ': '')+(x.checkedOn?'You entered last-check date '+esc(x.checkedOn)+'. Reconfirm locally.':'Not independently checked in this record.')+'</small></div>'+
 (editable?'<div class="row ux-wrap">'+(readyDestination(t)?readyButton('readyEditPlace','Edit',x.id):'')+readyButton('readyDeletePlace','Remove',x.id)+'</div>':'')+'</article>').join(''):'<p class="muted">No saved public essentials yet.</p>')+
 '<p class="muted">Use official local sources to verify emergency contacts and public services. For urgent help contact local emergency services directly; this app does not locate, dispatch or monitor them.</p>'+readyButton('go','Browse existing Explore guides','explore')+'</section>';
}
function readyRoleRows(t,p,editable){
 const c=p.coordination;
 return '<section class="card"><div class="row ux-wrap"><div><h3>Group roles</h3><small>Optional aliases for coordinating trip tasks, not accounts or travellers counted.</small></div>'+(editable&&p.roles.length<READY_ROLE_LIMIT?readyButton('readyAddRole','+ Add role','',true):'')+'</div>'+
 (p.roles.length?p.roles.map(r=>'<article class="readiness-line"><div><b>'+esc(r.label)+'</b><small>'+p.tasks.filter(x=>x.roleId===r.id).length+' assigned check(s)</small></div>'+(editable?'<div class="row ux-wrap">'+readyButton('readyEditRole','Edit',r.id)+readyButton('readyDeleteRole','Remove',r.id)+'</div>':'')+'</article>').join(''):'<p class="muted">No roles yet. You can also use this checklist when travelling alone.</p>')+'</section>'+
 '<section class="card"><div class="row ux-wrap"><h3>Group arrangements</h3>'+(editable?readyButton('readyCoordination',c?'Edit arrangements':'Set arrangements','',true):'')+'</div>'+
 (c?(c.meeting?'<p><b>Public meeting point:</b> '+esc(c.meeting)+'</p><small>'+esc([c.destination,c.date,c.time].filter(Boolean).join(' · '))+'</small>'+(c.fallback?'<p><b>Fallback:</b> '+esc(c.fallback)+'</p>':''):'')+
 (readyMeetingStale(c,t)?'<p class="callout">Trip destination or dates changed. Review meeting arrangements before relying on them.</p>':'')+
 (c.needs.length?'<p><b>Planning needs:</b> '+esc(c.needs.map(k=>READY_NEEDS[k]).join(' · '))+'</p>':'')+
 (editable?readyButton('readyRemoveCoordination','Remove arrangements'):''):'<p class="muted">Agree a public meeting point, fallback and general comfort needs.</p>')+
 '<p class="muted">For your planning only. No messages, live locations, invitations, bookings or automated changes are sent or made.</p></section>';
}
function pageReadiness(){
 const t=state.trip,m=readyModel(t),p=m.p,editable=readyAvailable()&&!readinessEditor&&!journeyReadOnly(),tab=readinessTab;
 const top='<section class="panel readiness-page"><div class="row ux-wrap"><div><h2>Trip readiness</h2><p class="muted">'+esc(t.name||'My trip')+' · '+esc(readyDestination(t)||'Destination not set')+'</p></div>'+readyButton('go','← My trip','trip')+'</div>'+
 '<div class="view-tabs" aria-label="Trip readiness views">'+[['essentials','Destination essentials'],['group','Family / group']].map(([k,l])=>'<button type="button" class="filter-btn '+(tab===k?'active':'')+'" aria-pressed="'+(tab===k)+'" data-action="readyTab" data-arg="'+k+'">'+l+'</button>').join('')+'</div>';
 if(!readyAvailable())return top+'<p class="callout">Readiness changes are disabled while saved data needs recovery or an account operation is running.</p>'+readySummary(t,false)+'</section>';
 return top+(journeyReadOnly()?'<p class="muted">Past journey · saved readiness records.</p>':'')+(!readinessEditor&&!journeyReadOnly()?'<p class="muted">'+(tab==='essentials'?'Identify practical essentials and check arrangements before you rely on them.':'Coordinate roles, checks and meetings on this device. No shared family account or live tracking.')+'</p>':'')+(journeyReadOnly()?'':readyForm())+
 (tab==='essentials'?readyTaskRows(t,p,'essential',editable)+readyPlaceRows(t,p,editable):readyRoleRows(t,p,editable)+readyTaskRows(t,p,'group',editable))+
 (editable&&readyHasContent(p)?'<details class="card"><summary>Manage readiness records</summary>'+readyButton('readyRemove','Remove this trip’s readiness')+'</details>':'')+
 '<p class="footer">Readiness stays with this trip. Guest records stay on-device; account records are saved only by the existing explicit private-account workflow when configured. No group data sharing. Do not enter sensitive personal details.</p></section>';
}

const APP_RELEASE='PR-022B.4';
const PILOT_KINDS=Object.freeze({issue:'App issue',suggestion:'Feature suggestion',correction:'Destination information correction',feedback:'General feedback'});
const PILOT_SCREENS=Object.freeze({today:'Today dashboard',home:'Home',trip:'My trip',explore:'Explore / destination guide',help:'Ask Companion',review:'Trip review',memory:'My travel preferences',priorities:'My Priorities',feedback:'Improve this app',journeys:'My journeys',privacy:'Privacy & Security',account:'My account',pilot:'Pilot help & reports',other:'Other / not sure'});
const PILOT_DEVICES=Object.freeze({'':'Not provided',android:'Android phone/tablet',ios:'iPhone / iPad',desktop:'Desktop / laptop',other:'Other'});
const PILOT_SEVERITY=Object.freeze({'':'Not sure',blocked:'Cannot complete a task',major:'Task difficult or incorrect',minor:'Small improvement'});
const PILOT_FIELDS=Object.freeze({kind:'pilotKind',screen:'pilotScreen',device:'pilotDevice',severity:'pilotSeverity',summary:'pilotSummary',details:'pilotDetails',expected:'pilotExpected',place:'pilotPlace',evidence:'pilotEvidence'});
const PILOT_LIMITS=Object.freeze({summary:120,details:3000,expected:800,place:120,evidence:350});
let pilotDraft=null,pilotPreview='',pilotStatus='',pilotEpoch=0;
function makePilotDraft(kind='issue',screen='other'){
 return {kind:Object.hasOwn(PILOT_KINDS,kind)?kind:'issue',screen:Object.hasOwn(PILOT_SCREENS,screen)?screen:'other',device:'',severity:'',summary:'',details:'',expected:'',place:'',evidence:''};
}
function clearPilotSession(){pilotDraft=null;pilotPreview='';pilotStatus='';pilotEpoch++;}
function pilotCanLeave(){if(current!=='pilot')return true;readPilotFields();return !pilotHasContent()||confirm('Leave this unsent pilot report? Its draft will be discarded.');}
function pilotHasContent(d=pilotDraft){return !!d&&Object.keys(PILOT_LIMITS).some(k=>String(d[k]||'').trim());}
function pilotMessage(msg){pilotStatus=msg;const el=document.getElementById('pilotStatus');if(current==='pilot'&&el)el.textContent=msg;}
function pilotHidePreview(){
 pilotPreview='';pilotEpoch++;const p=document.getElementById('pilotPreviewPanel');if(p)p.hidden=true;
 const t=document.getElementById('pilotPreviewText');if(t)t.value='';
}
function readPilotFields(){
 const d=pilotDraft||makePilotDraft();
 for(const [k,id] of Object.entries(PILOT_FIELDS)){const el=document.getElementById(id);if(el&&typeof el.value==='string')d[k]=el.value;}
 pilotDraft=d;return d;
}
function updatePilotField(target){
 if(current!=='pilot'||entryPending||!pilotDraft||!target)return;
 const k=Object.keys(PILOT_FIELDS).find(k=>PILOT_FIELDS[k]===target.id);
 if(!k||!['INPUT','SELECT','TEXTAREA'].includes(target.tagName)||typeof target.value!=='string')return;
 pilotDraft[k]=target.value;
 pilotHidePreview();pilotMessage('');
 const correction=document.getElementById('pilotCorrectionFields'),issue=document.getElementById('pilotIssueFields');
 if(correction)correction.hidden=pilotDraft.kind!=='correction';if(issue)issue.hidden=pilotDraft.kind!=='issue';
}
function openPilotDraft(next){
 if(entryPending||accountBusy())return false;
 if(current==='pilot')readPilotFields();
 if(pilotHasContent()&&!confirm('Replace the current unsent pilot report? Its draft will be discarded.'))return false;
 const old=[pilotDraft,pilotPreview,pilotStatus];
 pilotDraft=next;pilotPreview='';pilotStatus='';pilotEpoch++;
 closeHelpCenter();
 if(!go('pilot',false,false,true)){[pilotDraft,pilotPreview,pilotStatus]=old;return false;}
 return true;
}
function openPilot(kind){return openPilotDraft(makePilotDraft(kind,current));}
function reportGuide(){
 if(current!=='explore'||!selectedGuideKey)return;
 const g=guideByKey(selectedGuideKey);if(!g)return;
 const form=document.getElementById('guidePlanner');
 if(form&&!form.hidden){if(!confirm('Leave the unsaved add-to-itinerary form?'))return;closeGuidePlanner();}
 const d=makePilotDraft('correction','explore');d.place=g.name;openPilotDraft(d);
}
function pilotFromFeedback(index){
 if(current!=='feedback'||entryPending||!Number.isInteger(index))return;
 const r=state.feedback[index];if(!r)return;
 const d=makePilotDraft('feedback','feedback');
 // Explicitly chosen record only: no IDs, timestamps, account email, trip data or other records.
 d.summary='Feedback on '+String(r.category||'Travel Companion').slice(0,90);
 d.details=[['Rating',ratingText(r.rating)],['Traveller',r.traveller],['Feature',r.feature],['Feedback',r.missing],['Use again',r.use],['Other comments',r.other]].filter(([,v])=>v!=null&&String(v).trim()).map(([k,v])=>k+': '+String(v)).join('\n').slice(0,PILOT_LIMITS.details);
 return openPilotDraft(d);
}
function pilotSelect(key,label,options,value){
 return '<label for="'+PILOT_FIELDS[key]+'">'+esc(label)+'</label><select class="field" id="'+PILOT_FIELDS[key]+'">'+Object.entries(options).map(([k,v])=>'<option value="'+esc(k)+'" '+(value===k?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select>';
}
function pilotText(key,label,value,area=false,placeholder=''){
 const id=PILOT_FIELDS[key],max=PILOT_LIMITS[key];
 return '<label for="'+id+'">'+esc(label)+'</label>'+(area?'<textarea class="field" id="'+id+'" maxlength="'+max+'" rows="4" placeholder="'+esc(placeholder)+'">'+esc(value)+'</textarea>':'<input class="field" id="'+id+'" type="text" maxlength="'+max+'" autocomplete="off" placeholder="'+esc(placeholder)+'" value="'+esc(value)+'">');
}
function pagePilot(){
 if(!pilotDraft)pilotDraft=makePilotDraft();
 const d=pilotDraft;
 const nativeShare=typeof navigator!=='undefined'&&typeof navigator.share==='function';
 return `<section class="panel pilot-panel"><div class="row"><div><h2>Pilot help &amp; reports</h2><p class="muted">Help us improve your travel experience.</p></div><span class="tag">${APP_RELEASE}</span></div>
 <details class="card pilot-faq"><summary>Quick guide &amp; common questions</summary>
 <details><summary>How do I begin a trip?</summary><p>Home → Create a new trip. Add dates and preferences, then build a day-wise plan. Try a sample trip if you want to practise.</p></details>
 <details><summary>Where did my saved guest trip go?</summary><p>Continue as guest always opens a blank Home. If this browser has earlier records, the new session is temporary. Choose Recover saved guest trips to access the earlier workspace. To keep a new trip on this device, recover first and then create a new trip. The previous trip is archived. Do not clear browser data.</p></details>
 <details><summary>Is feedback sent automatically?</summary><p>No. Your feedback form saves locally or in your current account/session. To send feedback to the pilot owner, prepare a report, review the text, then use Copy, Share or Download and send it through your agreed contact channel. There is no connected feedback inbox.</p></details>
 <details><summary>Are facilities and travel times live?</summary><p>No. Curated guides cover selected places in North Goa, Jaipur and the Lonavala region. Documented amenities are not a guarantee of current availability. Route durations and current conditions are not verified; confirm with official sources or a suitable provider.</p></details>
 <details><summary>Can I access my records on other devices?</summary><p>Guest records belong to this browser profile only. Temporary or sample records disappear on exit. Account sign-in and cloud storage are optional and may not be connected in this pilot. A protected data backup is available in Privacy &amp; Security for saved workspaces, but automatic restore is not yet available.</p></details>
 <details><summary>What if I lose internet access?</summary><p>Prepare the public app files in Help → Install &amp; offline use while connected. Core local tools can then reopen offline on supported browsers, subject to device storage. Recover saved guest trips as usual. New PDF imports, external maps and connected services require connectivity. Test before travel.</p></details>
 </details>
 <section class="card pilot-form"><div class="row"><div><h3>Prepare a report</h3><p class="muted">Share only information you choose. Do not include passwords, booking references, identity documents, contact details, private trip data or payment details.</p></div><button class="btn" type="button" data-action="clearPilotDraft">New / clear</button></div>
 <form id="pilotForm" novalidate data-submit="previewPilot">
 ${pilotSelect('kind','Report type',PILOT_KINDS,d.kind)}
 ${pilotSelect('screen','Where in the app?',PILOT_SCREENS,d.screen)}
 ${pilotText('summary','Short title *',d.summary,false,'e.g. Cannot open day plan')}
 <div id="pilotCorrectionFields" ${d.kind==='correction'?'':'hidden'}>${pilotText('place','Place or guide name *',d.place,false,'e.g. Candolim Beach')}${pilotText('evidence','Source or observation (optional)',d.evidence,true,'Public source, date, or non-personal observation')}</div>
 ${pilotText('details','What happened or what would help? *',d.details,true,'Describe the problem, steps to reproduce, or your suggestion.')}
 <details class="card pilot-extra"><summary>More details (optional)</summary><div id="pilotIssueFields" ${d.kind==='issue'?'':'hidden'}>${pilotSelect('severity','How much does this affect you?',PILOT_SEVERITY,d.severity)}</div>${pilotSelect('device','Device (optional)',PILOT_DEVICES,d.device)}${pilotText('expected','What should happen instead?',d.expected,true,'What did you expect?')}</details>
 <button class="btn primary" type="submit">Review report</button>
 </form><p class="record-message" id="pilotStatus" role="status" tabindex="-1">${esc(pilotStatus)}</p>
 <section class="card pilot-preview" id="pilotPreviewPanel" ${pilotPreview?'':'hidden'}><h3>Review before sharing</h3><p class="muted">Only this text will be copied, shared or downloaded. Remove anything private by editing the form and reviewing again.</p><label for="pilotPreviewText">Report text (select to copy manually if needed)</label><textarea class="field" readonly rows="9" id="pilotPreviewText">${esc(pilotPreview)}</textarea><div class="pilot-actions"><button class="btn primary" data-action="copyPilotReport">Copy report</button>${nativeShare?'<button class="btn" data-action="sharePilotReport">Share via device</button>':''}<button class="btn" data-action="downloadPilotReport">Download text</button></div><p class="muted">Send the report to your pilot owner using the contact method they provided. Copying or downloading does not send it. No automatic delivery or submission tracking.</p></section>
 <p class="muted">Drafts exist only in this session. They are cleared when you leave, switch workspaces, reload or choose New / clear.</p>
 </section><button class="btn" data-action="pilotBack">← Back to previous screen</button></section>`;
}
function validatePilotDraft(d){
 if(!Object.hasOwn(PILOT_KINDS,d.kind))return 'Select a valid report type.';
 if(!Object.hasOwn(PILOT_SCREENS,d.screen)||!Object.hasOwn(PILOT_DEVICES,d.device)||!Object.hasOwn(PILOT_SEVERITY,d.severity))return 'Select valid report options.';
 for(const [k,max] of Object.entries(PILOT_LIMITS)){
  if(typeof d[k]!=='string'||d[k].length>max)return 'One of your fields is too long. Please shorten it.';
  if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(d[k]))return 'Remove unsupported control characters from your report.';
 }
 if(d.summary.trim().length<5)return 'Enter a short title of at least 5 characters.';
 if(d.details.trim().length<10)return 'Enter at least 10 characters describing what happened or what would help.';
 if(d.kind==='correction'&&d.place.trim().length<2)return 'Enter the place or guide name.';
 const selected=[d.summary,d.details,d.expected,...(d.kind==='correction'?[d.place,d.evidence]:[])].join(' ');
 if(/(?:sb_secret_|sk-(?:proj-)?[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9]{20,}|-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----)/i.test(selected))return 'The report may contain a private credential. Remove it before sharing.';
 return '';
}
function composePilotReport(d){
 const lines=['Travel Companion pilot report','Release: '+APP_RELEASE,'Type: '+PILOT_KINDS[d.kind],'Screen: '+PILOT_SCREENS[d.screen]];
 if(d.device)lines.push('Device: '+PILOT_DEVICES[d.device]);
 if(d.kind==='issue'&&d.severity)lines.push('Impact: '+PILOT_SEVERITY[d.severity]);
 lines.push('Title: '+d.summary.trim());
 if(d.kind==='correction'){lines.push('Place / guide: '+d.place.trim());if(d.evidence.trim())lines.push('Observation / source: '+d.evidence.trim());}
 lines.push('','Details:',d.details.trim());if(d.expected.trim())lines.push('','Expected / suggested improvement:',d.expected.trim());
 return lines.join('\n');
}
function previewPilot(event){
 event?.preventDefault();if(current!=='pilot'||entryPending)return false;
 pilotHidePreview();const d=readPilotFields(),error=validatePilotDraft(d);
 if(error){pilotMessage(error);document.getElementById('pilotStatus')?.focus?.();return false;}
 pilotPreview=composePilotReport(d);pilotStatus='Report prepared. Nothing has been sent.';
 go('pilot',false,true,false);document.getElementById('pilotPreviewText')?.focus?.();return true;
}
function clearPilotDraft(){
 if(current!=='pilot'||entryPending)return;
 readPilotFields();if((pilotHasContent()||pilotPreview)&&!confirm('Clear this unsent pilot report? Existing feedback and travel records are not affected.'))return;
 clearPilotSession();pilotDraft=makePilotDraft('issue','pilot');pilotStatus='Report cleared.';go('pilot',false,true,true);
}
function canHandOffPilot(){return current==='pilot'&&!entryPending&&!!pilotPreview;}
async function copyPilotReport(){
 if(!canHandOffPilot())return;
 const token=pilotEpoch,text=pilotPreview;
 try{if(typeof navigator==='undefined'||!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');await navigator.clipboard.writeText(text);
  if(token===pilotEpoch&&current==='pilot')pilotMessage('Report copied. Paste it into your agreed contact channel; nothing has been sent.');
 }catch{if(token===pilotEpoch&&current==='pilot'){document.getElementById('pilotPreviewText')?.focus?.();document.getElementById('pilotPreviewText')?.select?.();pilotMessage('Clipboard unavailable. Select and copy the report text manually, or download it.');}}
}
async function sharePilotReport(){
 if(!canHandOffPilot())return;
 const token=pilotEpoch,text=pilotPreview;
 try{if(typeof navigator==='undefined'||typeof navigator.share!=='function')throw Error('Share unavailable');await navigator.share({title:'Travel Companion pilot report',text});
  if(token===pilotEpoch&&current==='pilot')pilotMessage('Device share finished. Confirm delivery with your chosen recipient.');
 }catch{if(token===pilotEpoch&&current==='pilot')pilotMessage('Sharing cancelled or unavailable. Copy or download the report instead.');}
}
function downloadPilotReport(){
 if(!canHandOffPilot())return;
 try{downloadData(pilotPreview,'travel-companion-pilot-report.txt','text/plain;charset=utf-8');pilotMessage('Text download requested. Send it manually to your pilot owner; nothing has been sent.');}
 catch{pilotMessage('Download unavailable. Copy the preview text instead.');}
}

const pages = { readiness:pageReadiness, budget:pageBudget, priorities:pagePriorities, today:pageToday, planb:pagePlanB, dna:pageDna, entry: pageEntry, journeys: pageJourneys, home: pageHome, trip: pageTrip, explore: pageExplore, help: pageHelp, review: pageReview, memory: pageMemory, feedback: pageFeedback, pilot: pagePilot, privacy: pagePrivacy, account:()=>typeof tcAccount==='undefined'?'<section class="panel"><h2>My account</h2><p>Account connection is unavailable.</p></section>':tcAccount.page() };
/* PR-010B.1: same-document navigation. Only an opaque document marker and
   integer cursor are put in browser history. Route metadata is memory-only;
   no workspace, record, credential, draft or URL/query is stored there. */
const NAV_MARKER='tc-'+Math.random().toString(36).slice(2)+'-'+Date.now().toString(36);
let navPosition=0,navFloor=0,navScope=0,navEntries=new Map(),navResetPending=true,navRestoring=false,navRepair=null,navMoving=false,navHistoryFailed=false;
const navBrowser=()=>!navHistoryFailed&&window.history&&typeof window.history.pushState==='function'&&typeof window.history.replaceState==='function'&&typeof window.history.go==='function';
function navToken(position=navPosition){return {tcNavigation:NAV_MARKER,position};}
function navWrite(push=false){
 if(!navBrowser())return false;
 try{window.history[push?'pushState':'replaceState'](navToken(),'');return true;}catch{navHistoryFailed=true;return false;}
}
function navSnapshot(){
 const j=current==='journeys'&&journeyDetail!==null?getJourney(journeyDetail):null;
 return {scope:navScope,page:current,key:routeKey(current),entry:entryPending,account:inAccountMode(),sample:demoMode,temp:temporaryMode,
  scroll:Math.max(0,Number(window.scrollY)||0),tripView,tripSettingsTab,day:current==='trip'?focusedDay():null,tripId:current==='trip'?state.trip.id:null,
  guide:current==='explore'?selectedGuideKey:'',guideView,nearbyMode,guideBack:current==='explore'?guideBackStack.map(x=>({...x})):[],
  exploreFilter,exploreRegion,exploreDestination,exploreMode,exploreList,exploreLimit,journeyCategory,journeyLimit,journeyActivityLimit,journeyIndex:j?journeyDetail:null,journeyId:j?.trip?.id??null,
  recordTab:['review','feedback'].includes(current)?recordTabs[current]:null,overlay:null};
}
function navIdentity(s){return s.page==='explore'?'explore:'+s.guide:s.page==='journeys'?'journeys:'+String(s.journeyIndex):s.page==='trip'?'trip:'+s.tripView+(s.tripView==='settings'?':'+s.tripSettingsTab:''):s.page;}
function navValid(s){return !!s&&s.scope===navScope&&Object.hasOwn(pages,s.page)&&s.entry===entryPending&&s.account===inAccountMode()&&s.sample===demoMode&&s.temp===temporaryMode;}
function navButton(){
 const b=document.getElementById('appBackButton');if(!b)return;
 b.hidden=!navValid(navEntries.get(navPosition-1));b.disabled=navMoving;
}
function navCaptureScroll(){const s=navEntries.get(navPosition);if(navValid(s))s.scroll=Math.max(0,Number(window.scrollY)||0);}
function navTrim(){for(const pos of navEntries.keys())if(pos>navPosition)navEntries.delete(pos);}
function navRecord(){
 const snapshot=navSnapshot();
 if(navRestoring){navButton();return;}
 if(navResetPending){
  navResetPending=false;navScope++;snapshot.scope=navScope;navEntries.clear();navFloor=navPosition;navEntries.set(navPosition,snapshot);navWrite();navButton();return;
 }
 const old=navEntries.get(navPosition);
 // Dialogs opened on an existing screen take one history slot. If an action
 // closes a dialog and opens a new screen, reuse that slot, not a phantom page.
 if(!old||old.overlay||navIdentity(old)===navIdentity(snapshot)){if(old?.overlay&&navIdentity(old)===navIdentity(snapshot)){const el=document.getElementById(old.overlay);if(old.overlay==='mobileMore'?!el?.hidden:el?.open)snapshot.overlay=old.overlay;}navEntries.set(navPosition,snapshot);navWrite();}
 else{
  navTrim();navPosition++;navEntries.set(navPosition,snapshot);
  if(!navWrite(true)&&navBrowser())navEntries.get(navPosition).localOnly=true;
 }
 navButton();
}
function navRefresh(){
 if(navRestoring)return;
 const old=navEntries.get(navPosition);if(!navValid(old)||old.overlay)return;
 const s=navSnapshot();if(navIdentity(s)===navIdentity(old))navEntries.set(navPosition,s);
}
function navOverlayOpen(name){
 if(navRestoring||!['helpCenter','uiSettings','backupDialog','mobileMore'].includes(name))return;
 const old=navEntries.get(navPosition);if(!navValid(old))return;
 if(old.overlay===name)return;
 const s=navSnapshot();s.overlay=name;
 if(!old.overlay){navCaptureScroll();navTrim();navPosition++;navEntries.set(navPosition,s);if(!navWrite(true)&&navBrowser())s.localOnly=true;}
 else{navEntries.set(navPosition,s);navWrite();}
 navButton();
}
function navCloseOverlays(){
 closeHelpCenter();closeUiSettings();closeBackup();toggleMore(false);
}
function navDismissOverlay(name){
 const top=navEntries.get(navPosition);
 if(top?.overlay===name&&navValid(navEntries.get(navPosition-1)))return appBack();
 if(name==='helpCenter')closeHelpCenter();else if(name==='uiSettings')closeUiSettings();else if(name==='backupDialog')closeBackup();else if(name==='mobileMore')toggleMore(false);
 return true;
}
function navExtraDraft(){
 if(pdfImportDraft&&(pdfImportDraft.loading||pdfImportDraft.result))return 'Discard the unsaved PDF itinerary preview?';
 if(current==='readiness'&&readinessEditor)return 'Discard the open readiness form?';
 if(current==='budget'&&budgetEditor)return 'Discard the open budget form?';
 const priorityPrompt=priorityDraftPrompt();if(priorityPrompt)return priorityPrompt;
 if(current==='explore'&&selectedGuideKey){
  const g=document.getElementById('guidePlanner');if(g&&g.hidden===false&&g.tagName==='SECTION')return 'Discard the open add-to-itinerary form?';
 }
 if(current==='help'&&['assistantInput','issueNotes'].some(k=>String(document.getElementById(k)?.value||'').trim()))return 'Discard unsent assistant text or issue notes?';
 return '';
}
function navStepBack(){
 // A wizard step is still the same live form, so keep the inputs rather than
 // prompting to discard them. Its own Back button and browser Back agree.
 const kind=activeRecordForm();if(!kind||recordTabs[kind]!=='form')return false;
 if(kind==='feedback'&&feedbackStep>0){setFeedbackStep(feedbackStep-1);return true;}
 if(kind==='review'&&reviewStep>0){setReviewStep(reviewStep-1);return true;}
 return false;
}
function navCanLeave(){
 if(!dnaCanLeave())return false;
 if(accountBusy()){alert('Wait for the account operation to finish first.');return false;}
 if(current==='trip'&&!tripCanLeave())return false;
 if(current==='pilot'&&!pilotCanLeave())return false;
 const active=activeRecordForm();if(active&&!canDiscard(active))return false;
 const extra=navExtraDraft();if(extra&&!confirm(extra))return false;
 return true;
}
function navApply(s){
 // Only snapshots from the current live workspace and known routes can be
 // rendered. A history traversal is never an entry/recovery/login action.
 if(!navValid(s))return false;
 const old=navEntries.get(navPosition);
 const same=old&&navIdentity(old)===navIdentity(s);
 navRestoring=true;
 try{
  navCloseOverlays();
  // Returning from a dialog leaves live fields, scroll and the current page
  // intact. Forward traversal never resurrects a closed dialog/passphrase.
  if(same&&(old.overlay||s.overlay)){s.overlay=null;return true;}
  const active=activeRecordForm();if(active){forms[active]={edit:null,notice:''};recordErrorField[active]=null;if(active==='review')reviewStep=0;else feedbackStep=0;}
  if(current==='pilot'){clearPilotSession();}
  if(current==='dna')resetDnaDraft();
  if(current==='priorities')resetPrioritiesEditor();
  if(current==='planb')resetPlanB();
  if(current==='budget')budgetEditor=null;
  if(current==='readiness')readinessEditor=null;
  historicalDetailsTrip=null;tripDirty=false;
  if(entryPending){
   if(typeof tcAccount!=='undefined')tcAccount.resetEntry();
   entryStage=s.page==='account'?'login':'choose';entryNotice='';
  }
  selectedGuideKey=guideByKey(s.guide)?s.guide:'';guideView=['overview','nearby','facilities','sources'].includes(s.guideView)?s.guideView:'overview';
  nearbyMode=s.nearbyMode==='personal'?'personal':'new';
  guideBackStack=(s.page==='explore'?s.guideBack:[]).map(x=>({...x}));
  resetDiscovery();exploreFilter=s.exploreFilter;exploreRegion=s.exploreRegion||'auto';exploreDestination=s.exploreDestination||'';exploreMode=s.exploreMode;exploreList=s.exploreList;exploreLimit=s.exploreLimit;
  tripView=s.tripView;tripSettingsTab=s.tripSettingsTab;tripNotice='';
  if(s.page==='trip'&&s.tripId===state.trip.id&&dayGroups().some(d=>d.key===s.day)){
   if(demoMode||temporaryMode)sampleDay=s.day;else ui.focusedDays[focusKey()]=s.day;
  }
  journeyCategory=s.journeyCategory;journeyLimit=s.journeyLimit;journeyActivityLimit=s.journeyActivityLimit;
  const j=s.journeyIndex!==null?getJourney(s.journeyIndex):null;journeyDetail=j&&j.trip.id===s.journeyId?s.journeyIndex:null;
  routeScroll[s.key]=s.scroll;
  if(!go(s.page,true,true,false))return false;
  if(s.page==='explore'&&selectedGuideKey)guideBackStack=s.guideBack.map(x=>({...x}));
  if(s.recordTab==='history'&&['review','feedback'].includes(s.page))setRecordTab(s.page,'history');
  window.scrollTo?.({top:s.scroll,behavior:'instant'});
  s.overlay=null;
  return true;
 }finally{navRestoring=false;}
}
function navRepairPosition(target){
 // popstate is delivered after the browser cursor has moved. To honor a
 // cancelled discard, traverse back to the original entry without rendering.
 const delta=navPosition-target;
 if(navBrowser()&&delta){navRepair=navPosition;navMoving=true;navButton();try{window.history.go(delta);return;}catch{navRepair=null;navMoving=false;}}
 navWrite();navMoving=false;navButton();
}
function navPop(event){
 const t=event?.state;
 if(t?.tcNavigation!==NAV_MARKER||!Number.isSafeInteger(t.position)||t.position<0){navMoving=false;navButton();return;}
 const target=t.position,old=navEntries.get(navPosition),next=navEntries.get(target);
 if(navRepair!==null){if(target===navRepair){navRepair=null;navMoving=false;navButton();}else navRepairPosition(target);return;}
 navMoving=false;
 if(target===navPosition){navButton();return;}
 // A root Back is an intentional exit, never a way to recover another
 // workspace. Skip only entries positively identified as ours and older
 // than this mode boundary. If no previous document exists, no trap is added.
 if(!navValid(next)){
  if(!navCanLeave()){navRepairPosition(target);return;}
  if(target<navFloor&&navPosition===navFloor){
   navCloseOverlays();navPosition=target;navFloor=target;navEntries.clear();navEntries.set(target,navSnapshot());navWrite();navButton();
   if(target>=0&&navBrowser())try{window.history.go(-target-1);}catch{}
  }else navRepairPosition(target);
  return;
 }
 const overlayReturn=old&&navIdentity(old)===navIdentity(next)&&(old.overlay||next.overlay);
 if(target<navPosition&&!overlayReturn&&navStepBack()){navRepairPosition(target);return;}
 if(!overlayReturn&&!navCanLeave()){navRepairPosition(target);return;}
 navCaptureScroll();
 if(!navApply(next)){navRepairPosition(target);return;}
 navPosition=target;navEntries.set(target,next);navButton();
}
function appBack(){
 if(navMoving)return false;
 const previous=navEntries.get(navPosition-1),old=navEntries.get(navPosition);
 if(!navValid(previous))return false;
 if(!old?.overlay&&navStepBack())return true;
 if(navBrowser()&&!old?.localOnly){
  navMoving=true;navButton();
  try{window.history.go(-1);return true;}catch{navMoving=false;navButton();}
 }
 const overlayReturn=old&&navIdentity(old)===navIdentity(previous)&&(old.overlay||previous.overlay);
 if(!overlayReturn&&!navCanLeave())return false;
 navCaptureScroll();if(!navApply(previous))return false;navPosition--;navButton();return true;
}
function pilotBack(){if(current!=='pilot')return;if(!navValid(navEntries.get(navPosition-1)))go('feedback');else appBack();}

function toggleMore(force) {
  const menu=document.getElementById('mobileMore'), button=document.getElementById('moreButton');
  if (!menu || !button) return;
  const show=typeof force==='boolean'?force:menu.hidden;
  menu.hidden=!show;
  if(button.setAttribute)button.setAttribute('aria-expanded',String(show));
}
function temporaryBanner(){
 if(entryScratch)return '<div class="sample-banner fresh-guest-banner" role="status"><div><b>Fresh guest · Temporary session</b><small>You have started blank. Changes disappear on exit or reload; existing device records are not overwritten. To save a new trip, recover your records first, then create a new trip.</small></div><div class="fresh-guest-actions">'+(localTripAvailable()!=='absent'?recoveryLabel():'')+'<button class="btn" data-action="exitTemporary">Exit temporary session</button></div></div>';
 return '<div class="sample-banner" role="status"><div><b>Temporary session</b><small>No travel records will be saved. Exit or reload discards this session.</small></div><button class="btn" data-action="exitTemporary">Exit temporary session</button></div>';
}
function go(p,preserveGuide=false,forceRecordRender=false,forceTop=false) {
 
  if(!Object.hasOwn(pages,p))return false;
  if(entryPending&&p!=='entry'&&!(p==='account'&&entryStage==='login'))return false;
  if(!entryPending&&p==='entry')return false;
  if(current==='account'&&p!=='account'&&accountBusy()){alert('Wait for the account operation to finish first.');return false;}
  if(current==='dna'&&p!=='dna'&&!forceRecordRender&&!dnaCanLeave())return false;
  if(current==='trip'&&(tripDirty||pdfImportDraft)&&!forceRecordRender&&!tripCanLeave())return false;
  if(pdfImportDraft)pdfImportReset();
  if((current!==p||current==='priorities')&&!forceRecordRender){const extra=navExtraDraft();if(extra&&!confirm(extra))return false;}
  if(current==='pilot'&&p!=='pilot'){if(!forceRecordRender&&!pilotCanLeave())return false;clearPilotSession();}
  tripDirty=false;
  const active=activeRecordForm();
  if(active&&!forceRecordRender){if(!canDiscard(active))return false;forms[active]={edit:null,notice:''};recordErrorField[active]=null;if(active==='review')reviewStep=0;else feedbackStep=0;}
  if(current==='today'&&p!=='today'){priorityTodayContext().notice='';uxAgendaFilter='all';}
  if(current==='review'&&p!=='review')uxReviewQuick=false;
  navCaptureScroll();captureRouteScroll();
  if(current==='explore'&&p!=='explore')resetDiscovery();
  if(p==='explore'&&current!=='explore'&&!preserveGuide)selectedGuideKey='';
  if(p!=='explore')guideBackStack=[];
  if(['review','feedback'].includes(p)&&current!==p){recordTabs[p]='form';if(p==='review')reviewStep=0;else feedbackStep=0;}
  if(!entryPending&&p!=='home'&&p!=='privacy'&&!ui.welcomeDone)saveWelcome();
  if(current==='dna'&&p!=='dna')resetDnaDraft();
  if(current==='priorities'&&(p!=='priorities'||!forceRecordRender))resetPrioritiesEditor();
  if(current==='planb'&&p!=='planb')resetPlanB();
  if(p!=='budget')budgetEditor=null;
  if(p!=='readiness')readinessEditor=null;
  if(p!=='trip')resetItineraryEditor();
  if(current!==p||(renderedRoute!==routeKey(p)&&current==='explore'))learningNotice='';
  const priorRoute=renderedRoute;if(p!=='trip')historicalDetailsTrip=null;current=p;renderedRoute=routeKey(p);if(document.documentElement?.dataset)document.documentElement.dataset.entryMode=entryPending?'yes':'no'; renderMarkup(content,(storageReadFailed&&!entryPending&&!temporaryMode&&!demoMode?'<div class="callout" role="alert">Saved data could not be read. Saving is disabled to protect existing browser storage. Do not clear site data until you have backed it up.</div>':'')+(demoMode?'<div class="sample-banner" role="status"><div><b>Sample trip · practice mode</b><small>Changes are temporary and never affect your real trips.</small></div><button class="btn" data-action="exitSample">Exit sample</button></div>':temporaryMode?temporaryBanner():'')+(inAccountMode()?tcAccount.banner():'')+'<div id="tourRegion">'+tourCoach()+'</div>'+(learningNotice?'<p class="callout" role="status">'+esc(learningNotice)+'</p>':'')+pages[p]()+'<p class="pilot-release">Travel Companion · Pilot release '+APP_RELEASE+'</p>');
  document.querySelectorAll('[data-page]').forEach(b=>{
    const active=b.dataset.page===p||(['planb','budget','readiness'].includes(p)&&b.dataset.page==='trip')||((p==='pilot'&&b.dataset.page==='feedback')||(p==='dna'&&b.dataset.page==='memory')); b.classList.toggle('active',active);
    if(b.setAttribute)b.setAttribute('aria-current',active?'page':'false');
  });
  const localNote=document.getElementById('localNote');if(localNote)localNote.textContent=demoMode||temporaryMode?'Temporary session · not saved':inAccountMode()?'Account workspace · save explicitly':'Saved on this device';
  const desktopMore=document.getElementById('desktopMore');if(desktopMore&&['review','memory','feedback','privacy','account','journeys','pilot','dna'].includes(p))desktopMore.open=true;
  const more=document.getElementById('moreButton');
  if(more && more.classList)more.classList.toggle('active',['today','review','memory','feedback','privacy','account','journeys','pilot','dna','priorities'].includes(p));
  toggleMore(false);
  applyUi();refreshHeaderOffset();restoreRouteScroll(renderedRoute,forceTop);highlightTour();if(forceTop||priorRoute!==renderedRoute){const heading=document.querySelector?.('#content h2');heading?.setAttribute?.('tabindex','-1');heading?.focus?.({preventScroll:true});}navRecord();return true;
}
function savePlannerProfile() {const historicalCorrection=journeyReadOnly();if(historicalCorrection&&!historicalDetailsAllowed())return false;
  if(pdfImportDraft)return false;
  const name=document.getElementById('tripName').value.trim();
  const destination=document.getElementById('tripDestination').value.trim();
  const startDate=document.getElementById('tripStartDate').value;
  const endDate=document.getElementById('tripEndDate').value;
  const travellerCount=Number(document.getElementById('travellerCount').value);
  if(!Number.isInteger(travellerCount)||travellerCount<1||travellerCount>20){alert('Enter a whole number of travellers from 1 to 20.');return false;}
  if(name.length>120||destination.length>120){alert('Trip name and destination must be at most 120 characters.');return false;}
  if((startDate&&!endDate)||(!startDate&&endDate)){alert('Enter both start and end dates.');return false;}
  if(!validDateValue(startDate)||!validDateValue(endDate)){alert('Choose valid travel dates.');return false;}
  if(startDate && endDate && endDate<startDate){alert('End date must be on or after the start date.');return false;}
  if(startDate && endDate && dateRangeCount(startDate,endDate)>31){alert('For this prototype, a trip can be up to 31 days.');return false;}
  const interests=Array.from(document.querySelectorAll('input[name="tripInterest"]:checked')).map(x=>x.value).filter(v=>interestOptions.some(p=>p[0]===v));
  if(!['family','solo'].includes(document.getElementById('tripType').value)||!['relaxed','balanced','packed'].includes(document.getElementById('tripPace').value)||!['budget','moderate','premium'].includes(document.getElementById('tripBudget').value)){alert('Choose valid trip settings.');return false;}
  if(!commitRecordChange(()=>{state.trip={...state.trip,name:name||'My trip',destination:destination||'Destination to be confirmed',startDate,endDate,dates:startDate&&endDate?displayDate(startDate)+' – '+displayDate(endDate):'',type:document.getElementById('tripType').value==='family'?'Family trip':'Solo trip',travellerType:document.getElementById('tripType').value,travellerCount,pace:document.getElementById('tripPace').value,budgetRange:document.getElementById('tripBudget').value,interests};
  if(tripHasContent(state.trip,state.activities)&&((destination&&destination!=='Destination to be confirmed')||name&&name!=='My new trip'||startDate||state.activities.length))state.onboardingComplete=true;
  if(startDate && endDate&&!historicalCorrection) state.activities.forEach(a=>{if(!a.dayDate)a.dayDate=startDate;});
  }))return false;historicalDetailsTrip=null;tripDirty=false;tripView='settings';tripSettingsTab=journeyReadOnly()?'details':'build';tripNotice=journeyReadOnly()?'Trip details corrected. Your saved itinerary is retained.':'Trip details saved. Build a suggested plan or add your own activities.';go('trip',false,false,true);return true;
}
/* PR-019: user-controlled foreground cues. Derived counts only, no notifications,
   timers, monitoring, predictions, state edits, history inference or service calls.
   Guest control is UI metadata; sample/temporary controls are memory-only. */
const PROACTIVE_CATEGORIES=Object.freeze({priorities:'Personal priorities',trip:'Itinerary & review',readiness:'Trip readiness',budget:'Trip budget'});
function proactiveDefaults(){return {enabled:false,priorities:true,trip:true,readiness:true,budget:true};}
function cleanProactive(v){
 const d=proactiveDefaults();
 return plainRecord(v)&&Object.keys(v).length===Object.keys(d).length&&Object.keys(d).every(k=>Object.hasOwn(v,k)&&typeof v[k]==='boolean')?Object.fromEntries(Object.keys(d).map(k=>[k,v[k]])):d;
}
let proactiveIsolated=proactiveDefaults(),proactivePauseDay='',proactiveWriteFailed=false,proactiveNotice='';
function resetProactiveSession(){proactiveIsolated=proactiveDefaults();proactivePauseDay='';proactiveWriteFailed=false;proactiveNotice='';}
function proactiveAvailable(){
 return !entryPending&&!accountBusy()&&(!inAccountMode()||demoMode||temporaryMode)&&((demoMode||temporaryMode)||(!storageReadFailed&&storeMatches()));
}
function proactiveOptions(){
 const cfg=demoMode||temporaryMode?proactiveIsolated:readUi().proactive;
 return proactiveWriteFailed?{...cfg,enabled:false}:cfg;
}
function proactiveSet(key,value){
 if(current!=='privacy'||navMoving||!proactiveAvailable()||!Object.hasOwn(proactiveDefaults(),key)||typeof value!=='boolean')return false;
 const isolated=demoMode||temporaryMode;
 try{
  if(isolated){proactiveIsolated={...proactiveIsolated,[key]:value};}
  else{
   // Update exactly one preference against the latest UI metadata, not travel
   // state. Do not normalize, clear or overwrite malformed existing metadata.
   const raw=localStorage.getItem(UI_KEY),data=raw===null?{}:raw.length<=250000?JSON.parse(raw):null;
   if(!plainRecord(data))throw Error('Invalid UI preferences');
   const cfg={...cleanProactive(data.proactive),[key]:value};
   const next=JSON.stringify({...data,proactive:cfg});if(next.length>250000)throw Error('Preference limit');
   if(localStorage.getItem(UI_KEY)!==raw||!storeMatches())throw Error('Concurrent change');
   localStorage.setItem(UI_KEY,next);
  }
  proactiveWriteFailed=false;proactiveNotice=isolated?'Applies to this practice or temporary session only.':'Preferences saved on this device.';
  if(key==='enabled')proactivePauseDay='';
 }catch(e){proactiveWriteFailed=true;proactiveNotice='The preference could not be saved. Cues are hidden in this session; the stored preference may be unchanged. Retry when browser storage is available.';}
 refreshProactiveRegions();document.getElementById('proactive-'+key)?.focus?.({preventScroll:true});return !proactiveWriteFailed;
}
function proactivePhase(t,day){
 if(!journeyDestination(t)||Object.hasOwn(JOURNEY_OUTCOMES,t.lifecycle)||!priorityDate(t.startDate)||!priorityDate(t.endDate)||t.endDate<t.startDate||dateRangeCount(t.startDate,t.endDate)>31)return '';
 const until=priorityDayNumber(t.startDate)-priorityDayNumber(day),since=priorityDayNumber(day)-priorityDayNumber(t.endDate);
 return until>0?(until<=7?'before':''):since>0?(since<=7?'after':''):'during';
}
function proactiveRows(now=new Date(),surface='home',explicit=false){
 const available=proactiveAvailable();
 if(!available&&!explicit)return [];
 if(explicit&&!companionAvailable())return [];
 // Do not use a stale guest workspace even for a direct question.
 if(explicit&&!available&&!inAccountMode())return [];
 const cfg=available?proactiveOptions():{...proactiveDefaults(),priorities:false},day=dateKey(now);
 if((!cfg.enabled&&!explicit)||proactivePauseDay===day)return [];
 const t=state.trip,phase=proactivePhase(t,day)||(explicit&&journeyDestination(t)&&!Object.hasOwn(JOURNEY_OUTCOMES,t.lifecycle)&&priorityDate(t.startDate)&&priorityDate(t.endDate)&&t.endDate>=t.startDate&&dateRangeCount(t.startDate,t.endDate)<=31?(day<t.startDate?'before':day>t.endDate?'after':'during'):''),rows=[];
 const allow=k=>cfg[k]&&(!explicit||phase||k==='priorities')&&(surface!=='today'||uxAgendaFilter==='all'||(uxAgendaFilter==='personal'?k==='priorities':k!=='priorities'));
 const add=(category,title,detail,rank)=>rows.push({category,title,detail,rank});
 if(allow('priorities')&&priorityTodayAvailable()){
  const p=priorityTodayModel(now),visible=explicit?p.visible.filter(r=>r.p.travelRelevant===true):p.visible,overdue=visible.filter(r=>r.status==='Overdue').length;
  if(visible.length)add('priorities',overdue?'Review overdue commitments':'Review today’s commitments',visible.length+' visible reminder(s) · '+overdue+' overdue. Check the entered schedule.',overdue?0:2);
  else if((phase==='before'||phase==='during')&&priorityRows().some(p=>p.travelRelevant===true&&!p.archived)){
   const v=priorityTravelModel(t,priorityRows(),state.activities,now);
   const dismissed=priorityTodayContext(now).dismissed,minute=priorityLocalMinute(now);
   const overlap=v.kind==='ready'?v.groups.during.reduce((n,g)=>n+g.items.filter(i=>i.overlap&&i.date>=day&&!(i.next&&dismissed.has(g.id))&&!(i.snooze&&i.snooze.date+'T'+i.snooze.time>minute)).length,0):0;
   if(overlap)add('priorities','Review possible priority overlap',overlap+' upcoming entered-time overlap(s). No activity or commitment has been moved.',2);
  }
 }
 if(allow('trip')&&phase){
  if(phase==='before'){
   const n=state.activities.filter(a=>a.status==='Planned'&&(!priorityDate(a.dayDate)||a.dayDate<t.startDate||a.dayDate>t.endDate||planMins(a.startTime)===null||!planValidDuration(a.durationMinutes))).length;
   if(n)add('trip','Review itinerary before travel',n+' planned item(s) have incomplete or unmatched dates, times or durations.',3);
  }else if(phase==='during'){
   const m=todayModel(now);
   if(m.stage==='during'){
    if(m.earlier.length||m.priorPending)add('trip','Confirm activity progress',(m.earlier.length+m.priorPending)+' planned start(s) or earlier-day item(s) need a status check. No outcome is inferred.',1);
    else if(m.unknown.length||m.unassigned||m.warnings.length)add('trip','Review today’s plan','Check incomplete timings, unassigned activities or planning warnings.',3);
    else if(m.next&&m.mins>=m.checkTime)add('trip','Review next activity readiness','A planned readiness window is due by your device clock. Confirm actual conditions.',3);
   }
  }else if(!state.retrospectives.some(r=>r.tripId===t.id))add('trip','Review your trip when ready','The entered trip dates have ended. Actual completion is not assumed.',5);
 }
 if(allow('readiness')&&phase&&readyHasContent(t.readinessPlan)){
  const m=readyModel(t),phases=phase==='before'?['before']:phase==='during'?['before','during']:['after'];
  const open=m.p.tasks.filter(x=>phases.includes(x.phase)&&(!x.done||readyTaskStale(x,t))).length;
  const stale=phase==='after'?0:m.stalePlaces.length+(m.meetingStale?1:0);
  if(open||stale)add('readiness','Review trip readiness',open+' applicable unchecked task(s)'+(stale?' · '+stale+' saved place/meeting detail(s) need rechecking':'')+'. Verify arrangements yourself.',stale?2:4);
 }
 if(explicit&&allow('readiness')&&(phase==='before'||phase==='during')&&!readyHasContent(t.readinessPlan))add('readiness','Optional readiness check','No readiness checklist is set up. Review travel essentials if useful; nothing is assumed complete.',6);
 if(allow('budget')&&phase&&t.budgetPlan){
  const p=t.budgetPlan,m=budgetModel(t,state.activities);
  if(m.spent>p.total)add('budget','Recorded spend exceeds budget','Recorded spending is above the chosen allocation by '+budgetMoney(m.spent-p.total,p.currency)+'. Check the ledger.',1);
  else if(m.projected>p.total)add('budget','Review projected budget overrun','Known costs and estimates exceed the allocation by '+budgetMoney(m.projected-p.total,p.currency)+'. Forecast may be incomplete.',2);
  else if(m.available<0)add('budget','Review your reserve','Known costs and estimates exceed the allocation after reserve. Check missing amounts.',3);
  else if(m.unknown||m.orphan.length||m.actualUnknown||(phase==='after'&&m.unsettled))add('budget','Review incomplete budget','Some costs, actual payments, links or settlements need attention. No savings are assumed.',4);
 }
 return rows.sort((a,b)=>a.rank-b.rank||Object.keys(PROACTIVE_CATEGORIES).indexOf(a.category)-Object.keys(PROACTIVE_CATEGORIES).indexOf(b.category)).slice(0,4);
}
function proactiveCard(surface){
 if(!proactiveAvailable())return '';
 const now=new Date(),cfg=proactiveOptions(),paused=proactivePauseDay===dateKey(now),rows=proactiveRows(now,surface);
 const settings='<button class="text-control" type="button" data-action="proactiveManage">Proactive assistance settings</button>';
 if(!rows.length){
  if(surface==='home')return '';
  return '<div class="row ux-wrap">'+(cfg.enabled&&paused?'<span class="muted">Proactive cues hidden today in this session.</span><button class="btn" type="button" data-action="proactiveResume">Restore cues</button>':cfg.enabled?'<span class="muted">No additional proactive cues for this view.</span>':'')+settings+'</div>';
 }
 const cueRow=(r,primary=false)=>'<div class="next-item" style="overflow-wrap:anywhere"><div style="flex:1;min-width:0"><b>'+esc(r.title)+'</b><div class="muted">'+esc(r.detail)+'</div></div><button class="btn '+(primary?'primary':'')+'" type="button" data-action="proactiveOpen" data-arg="'+r.category+'" aria-label="Review '+PROACTIVE_CATEGORIES[r.category]+'">Review</button></div>';
 return '<section class="card journey-focus" aria-label="Proactive assistance"><h3>Worth your attention</h3>'+cueRow(rows[0],true)+
 (rows.length>1?'<details class="journey-secondary-cues"><summary>Other reminders ('+(rows.length-1)+')</summary>'+rows.slice(1).map(r=>cueRow(r)).join('')+'</details>':'')+
 '<div class="row ux-wrap journey-cue-controls"><button class="text-control" type="button" data-action="proactivePause">Hide for today (this session)</button>'+settings+'</div></section>';
}
function proactiveRegion(surface){const body=proactiveCard(surface);return '<div id="proactiveRegion" '+(body?'':'hidden')+'>'+body+'</div>';}
function proactiveSettingsMarkup(){
 if(!proactiveAvailable())return '<p class="muted">Proactive cues are unavailable in this workspace. Recover or reload saved guest records, or use a sample or temporary session. Account-mode cues are not enabled.</p>';
 const cfg=proactiveOptions(),paused=proactivePauseDay===dateKey(new Date()),isolated=demoMode||temporaryMode;
 const toggle=(key,label)=>'<label class="privacy-toggle"><input type="checkbox" id="proactive-'+key+'" data-change="proactiveSetting" data-arg="'+key+'" '+(cfg[key]?'checked':'')+'><span><b>'+label+'</b></span></label>';
 return '<p>Optional, in-app only. Cues update when you visit Home or Today, focus the app, or refresh time. No background monitoring, notifications, messages, booking, payment or automatic record changes.</p>'+
 toggle('enabled','Enable proactive cues')+'<p class="muted">Choose which categories can appear. '+(isolated?'Practice/temporary setting ends with this session.':'Preferences stay on this browser and are separate from your saved trip records.')+'</p>'+
 Object.entries(PROACTIVE_CATEGORIES).map(([k,l])=>toggle(k,l)).join('')+
 (paused?'<button class="btn" type="button" data-action="proactiveResume">Restore cues</button>':'')+
 (proactiveNotice?'<p class="callout" role="status">'+esc(proactiveNotice)+'</p>':'')+
 '<p class="muted">Turning this off hides only the additional cues. Existing Today reminders, planning warnings and features continue to work.</p>';
}
function proactiveSettingsPanel(){return '<section class="privacy-card" id="proactiveSettings" style="scroll-margin-top:calc(var(--header-offset) + 10px)"><h3 tabindex="-1">Proactive assistance</h3><div id="proactivePrivacyControls">'+proactiveSettingsMarkup()+'</div></section>';}
function refreshProactiveRegions(){
 if(entryPending||!['home','today','privacy'].includes(current))return;
 if(current==='privacy'){const el=document.getElementById('proactivePrivacyControls');if(el)renderMarkup(el,proactiveSettingsMarkup());return;}
 const el=document.getElementById('proactiveRegion');if(el){const body=proactiveCard(current);renderMarkup(el,body);el.hidden=!body;}
}
function proactiveManage(){
 if(!['home','today'].includes(current)||!proactiveAvailable())return false;
 if(!go('privacy',false,false,true))return false;
 const panel=document.getElementById('proactiveSettings');panel?.scrollIntoView?.({block:'start'});panel?.querySelector?.('h3')?.focus?.({preventScroll:true});return true;
}
function proactivePause(){
 if(!['home','today'].includes(current)||!proactiveRows(new Date(),current).length)return false;
 proactivePauseDay=dateKey(new Date());refreshProactiveRegions();return true;
}
function proactiveResume(){
 if(!['home','today','privacy'].includes(current)||!proactiveAvailable()||!proactiveOptions().enabled||proactivePauseDay!==dateKey(new Date()))return false;
 proactivePauseDay='';refreshProactiveRegions();return true;
}
function proactiveOpen(category){
 if(!['home','today'].includes(current)||!Object.hasOwn(PROACTIVE_CATEGORIES,category)||!proactiveRows(new Date(),current).some(r=>r.category===category))return false;
 if(category==='priorities')return go('priorities',false,false,true);
 if(category==='budget')return budgetOpen();
 if(category==='readiness')return readyOpen('essentials');
 if(category==='trip'){if(proactivePhase(state.trip,dateKey(new Date()))==='after')return go('review',false,false,true);setTripView('overview');return current==='trip';}
 return false;
}

/* PR-018C: one optional local PDF import inside Trip details. Draft and parser
   are ephemeral. Only an explicit, validated create operation archives the old
   active trip and writes the new trip, through the existing atomic commit. */
const PDF_IMPORT_LIMIT=10*1024*1024,PDF_IMPORT_ROW_LIMIT=60;
const PDF_IMPORT_CATEGORIES=[['transport','Transport / flights'],['stay','Accommodation'],...interestOptions,['activity','Other activity']];
function pdfImportAvailable(){return !entryPending&&!accountBusy()&&!storageReadFailed&&current==='trip'&&tripView==='settings'&&tripSettingsTab==='details';}
function pdfImportReset(){const d=pdfImportDraft;pdfImportDraft=null;d?.controller?.abort();const region=document.getElementById('pdfImportRegion'),manual=document.getElementById('pdfManualTripFields');if(region){region.hidden=true;renderMarkup(region,'');}if(manual)manual.hidden=false;}
function pdfImportDiscard(){if(!pdfImportDraft)return true;const d=pdfImportDraft;if((d.loading||d.result)&&!confirm('Discard the unsaved PDF itinerary preview? Your existing trip is unchanged.'))return false;pdfImportReset();return true;}
function pdfImportOpen(){
 if(!pdfImportAvailable()||pdfImportDraft)return false;
 if(tripDirty){if(!tripCanLeave())return false;tripDirty=false;go('trip',false,true,false);}
 pdfImportDraft={snapshot:JSON.stringify(state),result:null,loading:false,error:'',controller:null};pdfImportRender();document.getElementById('pdfImportFile')?.focus?.();return true;
}
function pdfImportError(e){const key=String(e?.message||'');return ({
 'file-limit':'Choose a PDF file no larger than 10 MB.','not-pdf':'This is not a valid PDF file. Choose a genuine text-based PDF.',
 'page-limit':'This PDF exceeds the 32-page limit. Use a shorter itinerary.','text-limit':'This PDF contains too much text to import safely. Use a shorter itinerary.',
 'time-limit':'The PDF took too long to read. Try a smaller itinerary or enter it manually.','no-text':'No usable text was found. Scanned or image-only PDFs are not supported.',
 'password':'Password-protected PDFs are not supported. Use an unencrypted itinerary you are allowed to open.',
 'parser-unavailable':'The local PDF reader could not start. Check browser support and connection. Reconnect and retry, or enter the trip manually.',
 'cancelled':'Import cancelled.'}[key]|| (e?.name==='PasswordException'?'Password-protected PDFs are not supported.':'This PDF could not be read safely. It may be corrupt or unsupported; enter your trip manually.'));}
// The existing budget ledger stores integer minor units and open estimates.
// A selected total is never added to its own breakdown.
function pdfBudgetDefaults(r){
 const costs=r.costs||[],safe=costs.filter(x=>!x.optional&&!x.conflict);
 const currencies=[...new Set(safe.map(x=>x.currency))];
 const currency=(currencies.length===1?currencies[0]:r.quote?.currency||r.inclusiveQuote?.currency||currencies[0]||costs[0]?.currency)||'INR';
 const mode=safe.some(x=>x.currency===currency)?'items':(r.quote||r.inclusiveQuote)?'package':'items';
 return {currency,mode};
}
const pdfCostKey=v=>journeyNorm(v).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function pdfBudgetCalculation(v){
 const bad=error=>({error});
 if(!v||!Object.hasOwn(BUDGET_CURRENCIES,v.currency)||!['items','package'].includes(v.mode))return bad('Choose a supported currency and budget source.');
 const c=v.currency,categories=Object.fromEntries(Object.keys(BUDGET_CATEGORIES).map(k=>[k,0])),entries=[],keys=new Set();
 if(v.mode==='package'){
  if(!v.quote||c!==v.quote.currency)return bad('Choose the currency printed on the package quote; no currency conversion is performed.');
  const amount=budgetParseMoney(v.quote.amount,c);if(!amount)return bad('Enter a positive package estimate.');
  entries.push({label:'Quoted package estimate (check inclusions)',category:'misc',estimate:amount});categories.misc=amount;
 }else{
  if(!Array.isArray(v.costs)||v.costs.length>PDF_IMPORT_ROW_LIMIT)return bad('Cost review exceeds the 60-item limit.');
  for(const row of v.costs){
   if(!row.keep)continue;
   if(row.currency!==c)return bad('Selected costs use different currencies. Uncheck incompatible rows; amounts are never converted.');
   const label=row.label;
   if(!journeyText(label,160)||!label||!Object.hasOwn(BUDGET_CATEGORIES,row.category)||!Number.isInteger(row.page)||row.page<1||row.page>32)return bad('Enter a valid label and category for every selected cost.');
   const k=pdfCostKey(label),original=pdfCostKey(row.sourceLabel||label);
   if(!k||!original)return bad('Enter a descriptive label for each selected cost.');
   if(keys.has('label:'+k)||keys.has('source:'+original))return bad('Duplicate or conflicting cost: keep only one row for each original cost label.');
   keys.add('label:'+k);keys.add('source:'+original);
   const amount=budgetParseMoney(row.amount,c);if(!amount)return bad('Enter a positive, valid whole-trip cost for each selected row.');
   categories[row.category]+=amount;entries.push({label,category:row.category,estimate:amount});
  }
 }
 const baseSum=entries.reduce((n,e)=>n+e.estimate,0);
 if(!baseSum||!budgetInt(baseSum))return bad('Select at least one positive cost; the combined estimate must fit the budget limit.');
 const quote=v.sourceQuote?.currency===c?budgetParseMoney(v.sourceQuote.amount,c):null;
 const inclusive=v.inclusiveQuote?.currency===c?budgetParseMoney(v.inclusiveQuote.amount,c):null;
 if(v.useInclusive){
  if(!inclusive||!quote||inclusive<quote)return bad('Review the two comparable supplier totals before including TCS.');
  if(v.mode==='package'){entries[0].estimate=inclusive;categories.misc=inclusive;}
  else if(inclusive>quote){
   if(entries.some(e=>/\b(?:TCS|tax collected at source)\b/i.test(e.label)))return bad('TCS is already in the selected costs. Uncheck the duplicate or use the subtotal only.');
   entries.push({label:'TCS (difference between quoted totals)',category:'misc',estimate:inclusive-quote});categories.misc+=inclusive-quote;
  }
 }
 const sum=entries.reduce((n,e)=>n+e.estimate,0);
 if(!sum||!budgetInt(sum))return bad('Select at least one positive cost; the combined estimate must fit the budget limit.');
 return {sum,baseSum,categories,entries,quote,inclusive,allocationSuggestion:v.useInclusive&&inclusive?inclusive:sum,mismatch:v.mode==='items'&&quote>0&&baseSum!==quote};
}
function pdfBudgetRead(r){
 if(!r?.quote&&!r?.inclusiveQuote&&!r?.costs?.length)return null;
 const read=id=>String(document.getElementById(id)?.value||'').trim(),checked=id=>document.getElementById(id)?.checked===true,d=pdfBudgetDefaults(r);
 return {enabled:checked('pdfIncludeQuote'),mode:read('pdfBudgetMode')||d.mode,currency:read('pdfCurrency')||d.currency,
  quote:(r.quote||r.inclusiveQuote)?{currency:(r.quote||r.inclusiveQuote).currency,amount:read('pdfQuoteAmount')}:null,sourceQuote:r.quote||null,inclusiveQuote:r.inclusiveQuote||null,useInclusive:checked('pdfBudgetInclusive'),allocation:read('pdfBudgetTotal'),ack:checked('pdfBudgetAck'),
  costs:(r.costs||[]).map((x,i)=>({keep:checked('pdfCostKeep-'+i),label:read('pdfCostLabel-'+i),sourceLabel:x.label,category:read('pdfCostCategory-'+i),amount:read('pdfCostAmount-'+i),currency:x.currency,page:x.page}))};
}
function pdfBudgetUpdate(target=null){
 const d=pdfImportDraft,v=pdfBudgetRead(d?.result);if(!v)return;
 const allocation=document.getElementById('pdfBudgetTotal'),ack=document.getElementById('pdfBudgetAck'),ackRegion=document.getElementById('pdfBudgetAckRegion');
 if(target?.id==='pdfBudgetTotal')d.manualAllocation=!!allocation.value.trim();
 else if(target&&target.id!=='pdfBudgetAck'&&ack)ack.checked=false;
 const items=document.getElementById('pdfBudgetItems'),pkg=document.getElementById('pdfBudgetPackage'),controls=document.getElementById('pdfBudgetControls');
 if(items)items.hidden=v.mode!=='items';if(pkg)pkg.hidden=v.mode!=='package';if(controls)controls.hidden=!v.enabled;
 for(let i=0;i<v.costs.length;i++){const el=document.getElementById('pdfCostStatus-'+i);if(el)el.textContent=v.costs[i].keep?' · Included':' · Not included';}
 const result=pdfBudgetCalculation(v),summary=document.getElementById('pdfBudgetEstimateSummary'),comparison=document.getElementById('pdfBudgetComparison');
 if(ackRegion)ackRegion.hidden=!v.enabled||!result.mismatch;
 if(!v.enabled){if(summary)summary.textContent='No budget will be created.';if(comparison)comparison.textContent='';return;}
 if(result.error){if(summary)summary.textContent=result.error;if(comparison)comparison.textContent='';for(const k of Object.keys(BUDGET_CATEGORIES)){const el=document.getElementById('pdfBudgetCat-'+k);if(el)el.textContent='Review needed';}if(!d.manualAllocation&&allocation&&target?.id!=='pdfBudgetTotal')allocation.value='';return;}
 if(!d.manualAllocation&&allocation&&target?.id!=='pdfBudgetTotal')allocation.value=budgetInputMoney(result.allocationSuggestion,v.currency);
 if(summary)summary.textContent='Selected estimated costs: '+budgetMoney(result.sum,v.currency);
 if(comparison)comparison.textContent=(result.quote==null?'No separate quoted subtotal available.':result.mismatch?'Selected item costs differ from the PDF package subtotal by '+budgetMoney(Math.abs(result.baseSum-result.quote),v.currency)+' ('+(result.baseSum>result.quote?'above':'below')+'). No balancing cost is invented.':'Selected amount corresponds to the quoted package subtotal.')+(result.inclusive?' Supplier total including TCS: '+budgetMoney(result.inclusive,v.currency)+(v.useInclusive?'. Estimated TCS difference from supplier totals: '+budgetMoney(result.inclusive-result.quote,v.currency)+'.':v.mode==='package'&&!result.quote?' (package total, no separate TCS estimate).':' (not added separately).'):'');
 for(const k of Object.keys(BUDGET_CATEGORIES)){const el=document.getElementById('pdfBudgetCat-'+k);if(el)el.textContent=budgetMoney(result.categories[k],v.currency);}
}
function pdfBudgetRender(r,field,evidence){
 if(!r.quote&&!r.inclusiveQuote&&!r.costs?.length)return '';
 const defaults=pdfBudgetDefaults(r),costs=r.costs||[],quoteForPackage=r.quote||r.inclusiveQuote,opts=(values,selected)=>values.map(([k,l])=>'<option value="'+k+'" '+(k===selected?'selected':'')+'>'+l+'</option>').join('');
 const currencies=[...new Set([r.quote?.currency,r.inclusiveQuote?.currency,...costs.map(x=>x.currency)].filter(Boolean))];
 const categoryOptions=x=>opts(Object.entries(BUDGET_CATEGORIES),x);
 return '<details class="card pdf-budget-review" '+(costs.length?'open':'')+'><summary>'+(!costs.length?'Optional quoted package cost: '+esc(quoteForPackage.currency+' '+quoteForPackage.amount):'Review extracted budget costs')+evidence(quoteForPackage?.page)+'</summary>'+
  '<p class="muted">Amounts are estimates, not payments or verified bookings. Amounts are not scaled if you change traveller count. Confirm the chosen budget separately. Package total and itemised costs are alternatives, never added together.</p>'+
  '<label><input type="checkbox" id="pdfIncludeQuote" checked> Populate the trip budget from reviewed estimates</label><div id="pdfBudgetControls">'+
  (quoteForPackage&&costs.length?'<label><b>Cost source</b><select class="field" id="pdfBudgetMode">'+opts([['items','Itemised costs by category'],['package','Package total only']],defaults.mode)+'</select></label>':'')+
  '<label><b>Currency (no conversion)</b><select class="field" id="pdfCurrency">'+opts(currencies.map(c=>[c,c]),defaults.currency)+'</select></label>'+
  (quoteForPackage?'<div id="pdfBudgetPackage" '+(defaults.mode!=='package'?'hidden':'')+'><p class="muted">Quote scope: '+esc(quoteForPackage.scope||'quoted total')+'. Costs are unallocated when the package has no reliable split.</p>'+field('pdfQuoteAmount','Quoted package estimate',quoteForPackage.amount,'text','inputmode="decimal" maxlength="16"')+'</div>':'')+
  (costs.length?'<div id="pdfBudgetItems" '+(defaults.mode!=='items'?'hidden':'')+'><p class="muted">Edit, recategorise or uncheck individual whole-trip costs. No price is assumed for unpriced itinerary items; review those separately rather than adding the package again.</p>'+
  costs.map((x,i)=>'<details class="card pdf-budget-cost" style="overflow-wrap:anywhere"><summary>'+esc(x.label)+' · '+esc(x.currency+' '+x.amount)+evidence(x.page)+'<small id="pdfCostStatus-'+i+'"></small></summary><label><input type="checkbox" id="pdfCostKeep-'+i+'" '+(!x.optional&&!x.conflict&&x.currency===defaults.currency?'checked':'')+'> Include this estimate</label>'+
   (x.optional||x.conflict?'<p class="muted">'+(x.conflict?'Conflicting cost label; select only one amount.':'Optional/excluded; select only if needed.')+'</p>':'')+
   field('pdfCostLabel-'+i,'Cost label',x.label,'text','maxlength="160"')+'<label><b>Category</b><select class="field" id="pdfCostCategory-'+i+'">'+categoryOptions(x.category)+'</select></label>'+field('pdfCostAmount-'+i,'Whole-trip amount ('+esc(x.currency)+')',x.amount,'text','inputmode="decimal" maxlength="16"')+'</details>').join('')+'</div>':'')+
  (r.inclusiveQuote&&r.quote&&r.inclusiveQuote.currency===r.quote.currency&&Number(r.inclusiveQuote.amount)>=Number(r.quote.amount)?'<label><input type="checkbox" id="pdfBudgetInclusive" checked> Include TCS using the difference between supplier totals ('+esc(r.inclusiveQuote.currency+' '+r.inclusiveQuote.amount)+')</label><p class="muted">No tax rate is calculated. A supplier discrepancy remains visible; the spending limit uses the quoted inclusive total when selected.</p>':'')+
  '<p class="callout" id="pdfBudgetEstimateSummary" role="status"></p><p id="pdfBudgetComparison" class="muted"></p><div id="pdfBudgetAckRegion" hidden><label><input type="checkbox" id="pdfBudgetAck"> I reviewed the difference from the package quote and want to use the selected item costs.</label></div>'+
  '<details class="card"><summary>Category totals</summary>'+Object.entries(BUDGET_CATEGORIES).map(([k,l])=>'<div class="budget-line"><b>'+l+'</b><span id="pdfBudgetCat-'+k+'"></span></div>').join('')+'</details>'+
  field('pdfBudgetTotal','Your chosen total trip budget (suggested from selected costs)','','text','inputmode="decimal" maxlength="16"')+
  '<p class="muted">Change the amount to include a buffer or other spending. Blank it to return to the calculated suggestion on the next cost change.</p></div></details>';
}

function pdfImportRender(){
 const d=pdfImportDraft,region=document.getElementById('pdfImportRegion'),manual=document.getElementById('pdfManualTripFields');if(!d||!region||!manual)return false;
 manual.hidden=true;region.hidden=false;
 const r=d.result,field=(id,label,value,type='text',extra='')=>'<label for="'+id+'"><b>'+label+'</b><input class="field" id="'+id+'" type="'+type+'" value="'+esc(value||'')+'" '+extra+'></label>';
 const evidence=p=>p?' <small class="muted">PDF page '+p+'</small>':'';
 let body='<section class="card pdf-import-panel"><div class="row ux-wrap"><h3>Import itinerary (PDF)</h3><button class="btn" type="button" data-action="pdfImportCancel">Cancel</button></div><p class="muted">Choose a text-based travel itinerary, up to 10 MB and 32 pages. Your file is read on this device to suggest trip fields. Nothing is saved until you confirm; the PDF itself is never uploaded or retained. A local file fingerprint is saved with the created trip to prevent repeat imports. Avoid PDFs containing sensitive details.</p>';
 if(d.loading)body+='<p role="status" class="callout">Reading your PDF locally…</p>';
 else if(!r){
  body+='<label for="pdfImportFile"><b>Select PDF</b></label><input class="field" id="pdfImportFile" type="file" accept=".pdf,application/pdf" data-change="pdfImportFile"><p class="muted">Scans, protected files and unusual layouts may need manual entry. The offline app package does not include new PDF imports; reconnect before importing.</p>';
  if(d.error)body+='<p class="callout" role="alert">'+esc(d.error)+'</p>';
 }else{
  const items=r.items.slice(0,PDF_IMPORT_ROW_LIMIT);
  body+='<p class="callout" role="status"><b>Review before creating</b> · '+items.length+' suggested item(s). This is a quote or plan, not a verified booking. Uncheck anything you do not want to save.</p>'+
   (r.notices.length?'<details class="card" open><summary>Items to verify</summary><ul>'+r.notices.map(n=>'<li>'+esc(n)+'</li>').join('')+'</ul></details>':'')+
   '<h4>Trip details</h4>'+field('pdfTripName','Trip name',r.destination?r.destination+' trip':'','text','maxlength="120"')+
   field('pdfDestination','Destination'+evidence(r.destinationPage),r.destination,'text','maxlength="120"')+
   '<div class="grid">'+field('pdfStart','Start date'+evidence(r.startPage||r.datePage),r.start,'date')+field('pdfEnd','End date'+evidence(r.endPage||r.datePage),r.end,'date')+'</div>'+
   '<div class="grid">'+field('pdfTravellerCount','Number of travellers'+evidence(r.travellerPage),r.travellers,'number','min="1" max="20"')+'<label><b>Traveller type</b><select class="field" id="pdfTravellerType"><option value="family" '+(r.travellers==='1'?'':'selected')+'>Family / group</option><option value="solo" '+(r.travellers==='1'?'selected':'')+'>Solo</option></select></label></div>'+
   (r.stay?'<details class="card"><summary>Optional accommodation anchor'+evidence(r.stayPage)+'</summary>'+field('pdfStay','Accommodation name (optional)',r.stay,'text','maxlength="120"')+'<p class="muted">Clear this field if there are multiple stays. The itinerary items remain editable.</p></details>':'')+
   (r.arrival?'<details class="card"><summary>Optional arrival point'+evidence(r.arrivalPage)+'</summary>'+field('pdfArrival','Airport, station or arrival point',r.arrival,'text','maxlength="120"')+'<label><b>Arrival type</b><select class="field" id="pdfArrivalType">'+Object.entries(JOURNEY_ARRIVAL_TYPES).map(([k,l])=>'<option value="'+k+'" '+(k===r.arrivalType?'selected':'')+'>'+l+'</option>').join('')+'</select></label></details>':'')+
   pdfBudgetRender(r,field,evidence)+
   '<h4>Itinerary suggestions</h4><p class="muted">Day 1 is the start date. Blank times and durations stay unknown. Add missing items later in My trip.</p>'+
   items.map((a,i)=>'<section class="card pdf-import-item" style="overflow-wrap:anywhere"><div class="row ux-wrap"><label><input type="checkbox" id="pdfKeep-'+i+'" checked> Include</label><small class="muted">PDF page '+a.page+'</small></div><p id="pdfSummary-'+i+'"><b>'+esc('Day '+a.day+' · '+a.title)+'</b><br><small class="muted">'+esc([a.time,a.minutes?a.minutes+' min':'Duration unknown'].filter(Boolean).join(' · '))+'</small></p><details><summary>Edit item</summary>'+field('pdfTitle-'+i,'Activity or arrangement',a.title,'text','maxlength="200"')+
    '<div class="grid">'+field('pdfDay-'+i,'Day number',String(a.day),'number','min="1" max="31"')+field('pdfTime-'+i,'Start time (optional)',a.time,'time')+'</div><div class="grid">'+field('pdfDuration-'+i,'Duration in minutes (optional)',a.minutes,'number','min="15" max="600"')+
    '<label><b>Category</b><select class="field" id="pdfCategory-'+i+'">'+PDF_IMPORT_CATEGORIES.map(([k,l])=>'<option value="'+k+'" '+(k===a.category?'selected':'')+'>'+l+'</option>').join('')+'</select></label></div></details>'+((r.quote||r.inclusiveQuote||r.costs?.length)?'<label><input type="checkbox" id="pdfCovered-'+i+'"> Covered by a selected cost in this category (confirm only if included)</label>':'')+'</section>').join('')+
   '<p class="muted">'+(demoMode||temporaryMode?'Temporary or sample session only; this will not replace saved device records.':inAccountMode()?'New trip is staged in your account workspace; no automatic sync.':'Your existing active trip will be archived intact in this workspace.')+'</p><p id="pdfImportError" class="callout" role="alert" hidden></p>'+
   '<div class="row ux-wrap"><button class="btn primary" type="button" data-action="pdfImportCreate">Create new trip from review</button><button class="btn" type="button" data-action="pdfImportCancel">Cancel import</button></div>';
 }
 body+='</section>';const rendered=renderMarkup(region,body);if(r)pdfBudgetUpdate();return rendered;
}
function pdfImportCancel(){if(!pdfImportDraft)return false;pdfImportReset();document.querySelector?.('[data-action="pdfImportOpen"]')?.focus?.();return true;}
async function pdfImportFile(file){
 const d=pdfImportDraft;if(!pdfImportAvailable()||!d||d.loading||d.result||!file)return false;
 if(!Number.isInteger(file.size)||file.size<8||file.size>PDF_IMPORT_LIMIT||!(/\.pdf$/i.test(file.name||''))){d.error=pdfImportError(Error('file-limit'));pdfImportRender();return false;}
 d.loading=true;d.error='';d.controller=new AbortController();pdfImportRender();
 let loaderReady=false;
 try{const module=await import('./pdf-import.mjs?v=pr022b4');loaderReady=true;const r=await module.extractPdf(file,d.controller.signal);
  if(pdfImportDraft!==d||!pdfImportAvailable())return false;
  d.result=r;d.manualAllocation=false;d.loading=false;d.controller=null;pdfImportRender();document.getElementById('pdfTripName')?.focus?.();return true;
 }catch(e){if(pdfImportDraft!==d||!pdfImportAvailable())return false;d.error=!loaderReady||e?.message==='parser-load-unavailable'?'The local PDF reader files could not load. Reconnect and retry; reopen the app online if needed. Existing trips remain unchanged.':pdfImportError(e);d.loading=false;d.controller=null;pdfImportRender();return false;}
}
function pdfImportUpdateItem(target){
 if(/^pdf(?:Budget|Currency|QuoteAmount|IncludeQuote|Cost)/.test(target?.id||'')){pdfBudgetUpdate(target);return;}
 const m=/^pdf(?:Title|Day|Time|Duration)-(\d{1,2})$/.exec(target?.id||'');if(!m||!pdfImportDraft?.result)return;
 const i=Number(m[1]);if(i>=pdfImportDraft.result.items.length)return;
 const summary=document.getElementById('pdfSummary-'+i),read=k=>String(document.getElementById(k+'-'+i)?.value||'').trim();if(!summary)return;
 const title=summary.querySelector?.('b'),detail=summary.querySelector?.('small');if(title)title.textContent='Day '+(read('pdfDay')||'?')+' · '+(read('pdfTitle')||'Untitled item');
 if(detail)detail.textContent=[read('pdfTime'),read('pdfDuration')?read('pdfDuration')+' min':'Duration unknown'].filter(Boolean).join(' · ');
}
function pdfImportRead(){
 const d=pdfImportDraft,r=d?.result,read=id=>String(document.getElementById(id)?.value||'').trim(),checked=id=>document.getElementById(id)?.checked===true;
 if(!r)return null;
 return {name:read('pdfTripName'),destination:read('pdfDestination'),start:read('pdfStart'),end:read('pdfEnd'),travellers:read('pdfTravellerCount'),type:read('pdfTravellerType'),stay:read('pdfStay'),arrival:read('pdfArrival'),arrivalType:read('pdfArrivalType'),fingerprint:r.fingerprint||'',
  items:r.items.map((a,i)=>({keep:checked('pdfKeep-'+i),covered:checked('pdfCovered-'+i),title:read('pdfTitle-'+i),day:read('pdfDay-'+i),time:read('pdfTime-'+i),minutes:read('pdfDuration-'+i),category:read('pdfCategory-'+i),page:a.page})),
  budget:pdfBudgetRead(r)};
}
function pdfImportNormalize(v){
 const bad=message=>({error:message});
 if(!v||!journeyText(v.name)||!v.name||!journeyText(v.destination)||!v.destination||v.destination.toLowerCase()==='destination to be confirmed')return bad('Enter a trip name and destination (1–120 characters).');
 if(!v.start||!v.end||!validDateValue(v.start)||!validDateValue(v.end)||v.end<v.start||dateRangeCount(v.start,v.end)>31)return bad('Enter valid trip dates spanning 1–31 calendar days.');
 if(!/^\d{1,2}$/.test(v.travellers)||+v.travellers<1||+v.travellers>20||!['family','solo'].includes(v.type))return bad('Choose a traveller type and a whole number of travellers from 1 to 20.');
 if(!journeyText(v.stay)||!journeyText(v.arrival||'')||(v.arrival&&!Object.hasOwn(JOURNEY_ARRIVAL_TYPES,v.arrivalType)))return bad('Confirm valid accommodation and arrival details (up to 120 characters).');
 if(!Array.isArray(v.items)||v.items.length>PDF_IMPORT_ROW_LIMIT)return bad('The itinerary exceeds the 60-item review limit.');
 const count=dateRangeCount(v.start,v.end),keys=new Set(),activities=[],confirmedCovered=[];
 for(const a of v.items){
  if(!a.keep)continue;
  if(!journeyText(a.title,200)||!a.title)return bad('Each included item needs a name of 1–200 characters.');
  if(!/^\d{1,2}$/.test(a.day)||+a.day<1||+a.day>count)return bad('Included items must use a day number within your confirmed trip dates.');
  if(!validClock(a.time)||!PDF_IMPORT_CATEGORIES.some(([k])=>k===a.category))return bad('Choose a valid time and category for each included item.');
  if(a.minutes&&(!/^\d{2,3}$/.test(a.minutes)||+a.minutes<15||+a.minutes>600))return bad('Each duration must be blank or a whole number from 15 to 600 minutes.');
  if(!Number.isInteger(a.page)||a.page<1||a.page>32)return bad('The PDF preview is no longer valid. Import again.');
  const k=+a.day+'|'+journeyNorm(a.title);if(keys.has(k))return bad('Duplicate item on the same day: uncheck or correct one entry.');keys.add(k);
  const dayDate=new Date(Date.parse(v.start+'T00:00:00Z')+(+a.day-1)*86400000).toISOString().slice(0,10);
  const activityId=id('act');if(a.covered===true)confirmedCovered.push(activityId);
  activities.push({id:activityId,title:a.title,dayDate,startTime:a.time,durationMinutes:a.minutes?+a.minutes:null,category:a.category,timing:(a.time||'Time not set')+' · '+a.category,status:'Planned',recommendationReason:'PDF itinerary · reviewed suggestion (source page '+a.page+')'});
 }
 const trip={...blankState().trip,name:v.name,destination:v.destination,startDate:v.start,endDate:v.end,dates:displayDate(v.start)+' – '+displayDate(v.end),travellerCount:+v.travellers,travellerType:v.type,type:v.type==='family'?'Family trip':'Solo trip'};
 if(v.stay||v.arrival)trip.journeyContext={destination:v.destination,stayName:v.stay,stayArea:'',arrivalName:v.arrival||'',arrivalArea:'',arrivalType:v.arrival?v.arrivalType:'',mode:'other'};
 if(v.fingerprint){if(!/^[a-f0-9]{64}$/.test(v.fingerprint))return bad('The PDF preview is invalid. Import again.');trip.pdfImportFingerprint=v.fingerprint;}
 if(v.budget?.enabled){
  const result=pdfBudgetCalculation(v.budget);if(result.error)return bad(result.error);
  if(result.mismatch&&!v.budget.ack)return bad('Review the difference between the selected item costs and quoted package total, then confirm it.');
  const total=budgetParseMoney(v.budget.allocation,v.budget.currency);
  if(!total)return bad('Enter a positive total trip budget (you can use the calculated suggestion).');
  trip.budgetPlan={version:1,currency:v.budget.currency,total,originalTotal:total,reserve:0,entries:result.entries.map(e=>({id:id('cost'),...e,date:'',link:'',anchor:'',paid:null,refund:0,status:'open',basis:null})),options:[],baseline:null,reference:false};
  const p=trip.budgetPlan;
  p.packageReview={base:result.quote>0?result.quote:null,inclusive:result.inclusive>0&&(!result.quote||result.inclusive>=result.quote)?result.inclusive:null,selectedBase:result.quote>0?result.baseSum:null,coverage:[]};
  for(const l of budgetLinks(trip,activities).filter(l=>confirmedCovered.includes(l.key.slice(9))&&l.key.startsWith('activity:'))){
   const candidates=p.entries.filter(e=>budgetCoverageEntry(e)&&(v.budget.mode==='package'||e.category===l.category)&&!/^TCS /i.test(e.label));
   if(candidates.length!==1)return bad('The covered item '+l.label+' needs one matching selected cost. Uncheck it and review package coverage after import.');
   p.packageReview.coverage.push(budgetCoverRow(l,candidates[0]));
  }
  const m=budgetModel(trip,activities);
  p.baseline={at:new Date().toISOString(),allocation:p.total,known:m.projected,unknown:m.unknown+m.orphan.length,categories:Object.fromEntries(Object.entries(m.categories).map(([k,v])=>[k,v.forecast]))};
 }
 if(!validateTripShape(trip)||!activities.every(validateActivityShape))return bad('These suggested records did not pass existing trip and activity validation.');
 return {trip,activities};
}
function pdfImportCreate(){
 const d=pdfImportDraft;if(!d?.result||!pdfImportAvailable())return false;
 const fail=msg=>{const el=document.getElementById('pdfImportError');if(el){el.textContent=msg;el.hidden=false;el.setAttribute?.('tabindex','-1');el.focus?.();}return false;};
 if(d.snapshot!==JSON.stringify(state)||(!demoMode&&!temporaryMode&&!inAccountMode()&&!storeMatches()))return fail('Your workspace changed while reviewing the PDF. Cancel and reopen the import; nothing was saved.');
 const next=pdfImportNormalize(pdfImportRead());if(next.error)return fail(next.error);
 const priorTrips=[state.trip,...state.tripArchive.map(a=>a.trip)];
 if(next.trip.pdfImportFingerprint&&priorTrips.some(t=>t.pdfImportFingerprint===next.trip.pdfImportFingerprint))return fail('This PDF has already been imported into this workspace. Edit or reopen the existing trip rather than importing again.');
 const duplicate=priorTrips.some(t=>journeyNorm(t.destination)===journeyNorm(next.trip.destination)&&t.startDate===next.trip.startDate&&t.endDate===next.trip.endDate);
 if(duplicate)return fail('A trip for this destination and date range already exists in this workspace. Edit or reopen it rather than importing a duplicate.');
 const budgetConfirmation=next.trip.budgetPlan?' Budget '+budgetMoney(next.trip.budgetPlan.total,next.trip.budgetPlan.currency)+'; '+next.trip.budgetPlan.entries.length+' estimated cost record(s), not actual spend.':' No budget will be created.';
 if(!confirm('Create this new trip from the reviewed PDF?'+budgetConfirmation+' Your current trip and activities will be archived intact in this workspace. No booking or payment is made.'))return false;
 if(d!==pdfImportDraft||d.snapshot!==JSON.stringify(state))return fail('The preview is no longer current. Import again.');
 if(!commitRecordChange(()=>{if(tripHasContent(state.trip,state.activities))state.tripArchive.push({trip:clone(state.trip),activities:clone(state.activities),archivedAt:new Date().toISOString()});state.trip=next.trip;state.activities=next.activities;state.onboardingComplete=true;}))return fail('The trip could not be saved. Your previous records and this preview are unchanged.');
 pdfImportReset();resetDiscovery();tripDirty=false;assistantMessages=[];selectedGuideKey='';exploreFilter='all';exploreRegion='auto';exploreDestination='';tripView='day';tripSettingsTab='details';tripNotice='New trip created from your reviewed PDF. '+next.activities.length+' item(s) added. Review times, travel details, budget and planning warnings. No original PDF is retained; a local file fingerprint prevents repeated imports.';go('trip',false,true,true);return true;
}
function pdfUnknownDuration(a){return String(a.recommendationReason||'').startsWith('PDF itinerary · reviewed suggestion')&&!planValidDuration(a.durationMinutes);}

// Count inclusive calendar dates, not local elapsed hours (DST days can be 23/25 hours).
function dateRangeCount(start,end){return (Date.parse(end+'T00:00:00Z')-Date.parse(start+'T00:00:00Z'))/86400000+1;}
function startNewTrip(){
 if(pdfImportDraft&&!pdfImportDiscard())return;
 if(!dnaCanLeave()||!priorityCanLeave())return;
 if(!confirm('Start a new trip? Your current trip and activities will be archived in your current workspace.'))return;
 if(!commitRecordChange(()=>{if(tripHasContent(state.trip,state.activities)){state.onboardingComplete=true;state.tripArchive.push({trip:clone(state.trip),activities:clone(state.activities),archivedAt:new Date().toISOString()});}state.trip=blankState().trip;state.activities=[];}))return;
 resetDiscovery();tripDirty=false;assistantMessages=[];selectedGuideKey='';exploreFilter='all';exploreRegion='auto';exploreDestination='';tripView='settings';tripSettingsTab='details';tripNotice='';go('trip',false,false,true);
}
function generateItinerary() {if(journeyReadOnly())return false;
  const start=document.getElementById('tripStartDate').value, end=document.getElementById('tripEndDate').value;
  if(!start||!end){alert('Add both trip dates and save your trip preferences before generating an itinerary.');return;}
  if(end<start){alert('End date must be on or after the start date.');return;}
  const count=dateRangeCount(start,end);if(count>14){alert('The first planner version supports automatic itinerary generation for trips of up to 14 days.');return;}
  if(!savePlannerProfile()||journeyReadOnly())return;
  if(!confirm('Generate a new suggested itinerary? Existing activities will be kept and the generated suggestions will be added.'))return;
  const suggestions=buildDnaPlan(dateRange().slice(0,count).map(dateKey),recommendPlaces(),effectiveDna());
  if(suggestions.activities.length&&!commitRecordChange(()=>state.activities.push(...suggestions.activities)))return;
  tripView='day';tripDirty=false;
  tripNotice=suggestions.activities.length?'Added '+suggestions.activities.length+' distinct suggestions. '+(suggestions.shortfall?'Some slots were left open to avoid repeats or respect estimated timings and limits. Use Plan B on a day to explore flexible short ideas. ':'')+'Review estimated timings, transport and venue conditions.':'No new distinct activity fits the available slots and estimated limits. Your existing activities are unchanged. Use Plan B to compare flexible short ideas, or keep time free.';
  go('trip',false,false,true);

}
function addPlannedActivity(){if(journeyReadOnly())return false;const title=document.getElementById('newActivity').value.trim();if(!title){alert('Enter an activity name first.');return;}const dayDate=document.getElementById('newDayDate').value;const startTime=document.getElementById('newStartTime').value;const durationMinutes=Number(document.getElementById('newDuration').value);const category=document.getElementById('newCategory').value;if(!validClock(startTime)||!Number.isFinite(durationMinutes)||durationMinutes<15||durationMinutes>600||!interestOptions.some(x=>x[0]===category)){alert('Choose a valid time, duration of 15–600 minutes and category.');return;}if(dayDate&&!dateRange().some(d=>dateKey(d)===dayDate)){alert('Choose a valid trip day.');return;}if(title.length>200){alert('Activity name must be no more than 200 characters.');return;}const experience=experienceForInput(String(document.getElementById('newPlaceName')?.value||'').trim(),String(document.getElementById('newPlaceArea')?.value||'').trim());if(experience===false)return;if(!commitRecordChange(()=>state.activities.push({id:id('act'),title,dayDate,startTime,durationMinutes,category,timing:(startTime||'Time not set')+' · '+category,status:'Planned',...(experience?{experience}:{})})))return;tripDirty=false;rememberDay(dayDate||(dateRange().length?'__unassigned__':''));tripView='day';tripNotice='Activity added. You can edit or mark it done from your day view.';go('trip',false,false,true);}
function addActivityForDay(dayDate){if(journeyReadOnly())return false;
 const title=prompt('Activity name:');if(!title||!title.trim()||title.length>200)return;
 const time=prompt('Start time (24-hour HH:MM):','10:00');if(time===null||!validClock(time))return;
 const duration=Number(prompt('Estimated duration in minutes:','90'));if(!Number.isFinite(duration)||duration<15||duration>600)return;
 if(dayDate&&!dateRange().some(d=>dateKey(d)===dayDate))return;
 if(commitRecordChange(()=>state.activities.push({id:id('act'),title:title.trim(),dayDate,startTime:time,durationMinutes:duration,category:'activity',timing:time+' · activity',status:'Planned'})))go('trip');
}
function addRecommendation(index){if(journeyReadOnly())return false;const p=placeSeed[index];if(!p)return;const g=guideForIndex(index);if(g){openGuide(g.key);if(current==='explore'&&selectedGuideKey===g.key)openGuidePlanner();return;}if(current==='explore'&&exploreRegion!=='auto'&&!confirm('This is a general planning idea, not a verified experience at the destination you are browsing. Add it to your current trip?'))return;const dates=dateRange();const selected=focusedDay();const dayDate=selected==='__unassigned__'?'':selected;state.activities.push({id:id('act'),title:p.name,guideKey:guideForIndex(index)?.key||undefined,dayDate,startTime:'10:00',durationMinutes:p.duration||90,category:p.interest,timing:'10:00 · Suggested',status:'Planned',recommendationReason:p.reason||'Added from Explore'});if(!persist()){state.activities.pop();return;}tripView='day';alert('Added to your trip itinerary.');go('trip');}
function toggleActivity(activityId, checked) {if(journeyReadOnly())return false; const a=state.activities.find(x=>x.id===activityId); if(a&&commitRecordChange(()=>{a.status=checked?'Completed':'Planned';a.completionConfirmed=!!checked;a.statusReason='';a.statusChangedAt=new Date().toISOString();}))go('trip'); }
function saveTripDetails(){return savePlannerProfile();}
function addActivity(){return addPlannedActivity();}
function editActivity(activityId){if(journeyReadOnly())return false;
 const a=state.activities.find(x=>x.id===activityId);if(!a)return;
 const title=prompt('Edit activity name:',a.title);if(title===null)return;if(!title.trim()||title.trim().length>200){alert('Enter an activity name of 1–200 characters.');return;}
 const timing=prompt('Edit activity time (HH:MM, or leave empty):',validClock(a.startTime)?a.startTime||'':'');if(timing===null)return;if(!validClock(timing)){alert('Enter a valid 24-hour time.');return;}
 const duration=prompt('Duration in minutes:',String(a.durationMinutes||90));if(duration===null)return;const n=Number(duration);if(!Number.isFinite(n)||n<15||n>600){alert('Enter 15–600 minutes.');return;}
 if(commitRecordChange(()=>{a.title=title.trim();a.startTime=timing;a.timing=(timing||'Flexible time')+' · '+(a.category||'activity');a.durationMinutes=n;}))go('trip');
}
function deleteActivity(activityId){if(journeyReadOnly())return false;if(!state.activities.some(x=>x.id===activityId)||!confirm('Delete this activity?'))return;if(commitRecordChange(()=>{state.activities=state.activities.filter(x=>x.id!==activityId);}))go('trip');}
function savePlace(i){const p=placeSeed[i];if(!p||state.savedPlaces.some(x=>x.name===p.name))return;if(commitRecordChange(()=>state.savedPlaces.push({id:id('place'),name:p.name,category:p.category,guideKey:guideForIndex(i)?.key||undefined})))go('explore');}
function removePlace(placeId){if(!state.savedPlaces.some(x=>x.id===placeId))return;if(commitRecordChange(()=>{state.savedPlaces=state.savedPlaces.filter(x=>x.id!==placeId);}))go('explore');}
function removePlaceByIndex(i){const place=state.savedPlaces[i];if(place)removePlace(place.id);}
function showIssue(v) { issue=v; const el=document.getElementById('issueResult'); if(el)renderMarkup(el,issueMarkup()); }
function recordIssue(status) { if(!issue||!['Resolved','Partially resolved','Unresolved'].includes(status))return;const notes=document.getElementById('issueNotes')?.value.trim()||'';if(notes.length>2000){alert('Issue notes must be at most 2,000 characters.');return;}if(commitRecordChange(()=>state.issues.push({id:id('issue'),category:issue,status,notes,createdAt:new Date().toLocaleString(),tripId:state.trip.id}))){issue='';go('help');} }
function toggleMemory(memoryId) { const m=state.memories.find(x=>x.id===memoryId);if(m&&!m.learning&&commitRecordChange(()=>{m.approved=!m.approved;}))go('memory'); }
function editMemory(memoryId) { const m=state.memories.find(x=>x.id===memoryId);if(!m||m.learning)return;const value=prompt('Edit this travel lesson:',m.text);if(value===null)return;if(!value.trim()||value.trim().length>2000){alert('A memory must contain 1–2,000 characters.');return;}if(commitRecordChange(()=>{m.text=value.trim();}))go('memory'); }
function deleteMemory(memoryId) { if(!confirm('Delete this travel memory?'))return;if(commitRecordChange(()=>{state.memories=state.memories.filter(x=>x.id!==memoryId);}))go('memory'); }
/* All view strings come from local templates. Escape every external/user value
   at interpolation, then reject unexpected DOM structure before insertion.
   This is a template assertion, NOT a general-purpose HTML sanitizer. */
const VIEW_TAGS=new Set('A ARTICLE B BR BUTTON DD DETAILS DIV DL DT FORM H2 H3 H4 INPUT LABEL LI OPTION P SECTION SELECT SMALL SPAN STRONG SUMMARY TEXTAREA UL'.split(' '));
const VIEW_ATTRS=new Set('class id style translate role tabindex hidden disabled type accept value selected checked name min max maxlength minlength readonly placeholder for required novalidate autocomplete inputmode href target rel open rows data-action data-arg data-arg2 data-change data-submit data-tour data-section-key'.split(' '));
const LINK_HOSTS=new Set(['www.google.com',...Object.values(guideSources).map(s=>new URL(s.url).hostname)]);
function validateViewElement(el){
 if(!VIEW_TAGS.has(el.tagName)||el.namespaceURI!=='http://www.w3.org/1999/xhtml')return false;
 for(const attr of Array.from(el.attributes)){
  const n=attr.name,v=attr.value;
  if(!VIEW_ATTRS.has(n)&&!/^aria-[a-z-]+$/.test(n))return false;
  if(n==='translate'&&v!=='no')return false;
  if(n==='accept'&&(el.tagName!=='INPUT'||el.getAttribute('type')!=='file'||v!=='.pdf,application/pdf'))return false;
  if(n==='style'&&/url\s*\(|expression\s*\(|@|\\/i.test(v))return false;
  if(n==='href'){
   try{const u=new URL(v);if(el.tagName!=='A'||u.protocol!=='https:'||u.username||u.password||u.port||!LINK_HOSTS.has(u.hostname)||el.getAttribute('target')!=='_blank'||!el.getAttribute('rel')?.split(/\s+/).includes('noopener')||!el.getAttribute('rel')?.split(/\s+/).includes('noreferrer'))return false;}catch(e){return false;}
  }
 }
 return true;
}
function renderMarkup(target,markup){
 // Existing Node-only smoke fixtures do not implement DOM parsing.
 if(typeof document.createElement!=='function'&&typeof window.document==='undefined'){target.innerHTML=markup;return true;}
 try{
  const template=document.createElement('template');template.innerHTML=markup;
  if(!Array.from(template.content.querySelectorAll('*')).every(validateViewElement))throw new Error('Unexpected view structure');
  target.replaceChildren(template.content);return true;
 }catch(e){target.textContent='This view could not be displayed safely. Reload or contact the prototype owner.';console.warn('Travel Companion blocked an unexpected view structure.');return false;}
}
/* PR-009C: explicit, typed event routing. No executable DOM attributes. */
const NO_ARG_ACTIONS=Object.freeze({
 addPlannedActivity,closeGuide,closeGuidePlanner,appBack,pilotBack,closeBackup:()=>navDismissOverlay('backupDialog'),closeHelpCenter:()=>navDismissOverlay('helpCenter'),closeUiSettings:()=>navDismissOverlay('uiSettings'),
 dismissSamples,enterSample,enterTemporary,eraseAllLocalData,exitSample,exitTemporary,exportLocalData,exportPlainBackup,
 generateItinerary,goToday,moreExplore,nextFeedbackStep,nextReviewStep,openGuidePlanner,openHelpCenter,
 openManualForDay,openToday,todayDay,todayPlanB,todayGuide,refreshToday,openUiSettings,resetUiSettings,savePlannerProfile,setupTrip,startNewTrip,visitTourStep,pdfImportOpen,pdfImportCancel,pdfImportCreate,
 historicalCorrectDetails,openPlanB,openPlanBSlot,resetLearning,saveDna,clearDna,eraseAllDna,entryBrand,entryBack,entryGuest,entryLogin,entryRecover:recoverGuest,entryWelcome,reportGuide,clearPilotDraft,copyPilotReport,sharePilotReport,downloadPilotReport,openJourneys,backJourneys,journeyMore,journeyMoreActivities,homeNewTrip,
 helpAppearance:()=>{closeHelpCenter();openUiSettings();}
});
const INDEX_ACTIONS=Object.freeze({historicalCorrectOutcome,pilotFromFeedback,addRecommendation,deleteActivityByIndex,editActivityByIndex,jumpToDay,openDayIndex,removePlaceByIndex,rescheduleActivity,savePlace,setActivityDone});
const recordKind=v=>['review','feedback'].includes(v);
const indexArg=v=>typeof v==='string'&&/^(0|[1-9][0-9]{0,3})$/.test(v)&&Number(v)<=5000;
function dispatchAction(name,arg='',arg2=''){
 if(navMoving||typeof name!=='string'||typeof arg!=='string'||typeof arg2!=='string')return false;
 if(entryPending&&!['entryBrand','entryBack','entryGuest','entryLogin','entryRecover','entryWelcome','accountChangeEmail','appBack'].includes(name))return false;
 if(!arg&&!arg2&&typeof tcAccount!=='undefined'&&tcAccount.dispatch(name))return true;
 if(Object.hasOwn(NO_ARG_ACTIONS,name)&&arg===''&&arg2===''){NO_ARG_ACTIONS[name]();return true;}
 if(Object.hasOwn(INDEX_ACTIONS,name)&&indexArg(arg)&&arg2===''){INDEX_ACTIONS[name](Number(arg));return true;}
 switch(name){
  case 'proactiveManage':if(!arg&&!arg2)return proactiveManage();break;
  case 'proactivePause':if(!arg&&!arg2)return proactivePause();break;
  case 'proactiveResume':if(!arg&&!arg2)return proactiveResume();break;
  case 'proactiveOpen':if(!arg2)return proactiveOpen(arg);break;
  case 'readyOpen':if(!arg2&&['essentials','group'].includes(arg))return readyOpen(arg);break;
  case 'readyTab':if(!arg2&&['essentials','group'].includes(arg))return readySwitch(arg);break;
  case 'readyAddPlace':case 'readyAddTask':case 'readyAddRole':case 'readyCoordination':if(!arg&&!arg2)return readyEdit({readyAddPlace:'place',readyAddTask:'task',readyAddRole:'role',readyCoordination:'coordination'}[name]);break;
  case 'readyEditPlace':case 'readyEditTask':case 'readyEditRole':if(!arg2&&readyId(arg))return readyEdit({readyEditPlace:'place',readyEditTask:'task',readyEditRole:'role'}[name],arg);break;
  case 'readyCancel':if(!arg&&!arg2)return readyCancel();break;
  case 'readyTemplates':case 'readyRemoveCoordination':case 'readyRemove':if(!arg&&!arg2)return readyChange({readyTemplates:'templates',readyRemoveCoordination:'removeCoordination',readyRemove:'remove'}[name]);break;
  case 'readyToggle':case 'readyRecheck':case 'readyDeleteTask':case 'readyDeletePlace':case 'readyDeleteRole':if(!arg2&&readyId(arg))return readyChange({readyToggle:'toggle',readyRecheck:'recheck',readyDeleteTask:'deleteTask',readyDeletePlace:'deletePlace',readyDeleteRole:'deleteRole'}[name],arg);break;
  case 'budgetOpen':if(!arg&&!arg2)return budgetOpen();break;
  case 'budgetFromActivity':if(!arg2&&budgetId(arg))return budgetFromActivity(arg);break;
  case 'budgetExpense':if(!arg&&!arg2)return budgetEdit('choose');break;
  case 'budgetPay':if(!arg2&&(!arg||budgetId(arg)))return budgetEdit('pay',arg);break;
  case 'budgetPayLinked':if(!arg2&&arg.length<=200)return budgetEdit('payLinked',arg);break;
  case 'budgetItem':if(!arg2&&arg.length<=200)return budgetItem(arg);break;
  case 'budgetReclass':if(!arg2&&budgetId(arg))return budgetEdit('reclass',arg);break;
  case 'budgetConfirmFinalCost':if(!arg2&&budgetId(arg))return budgetChange('confirmFinalCost',arg);break;
  case 'budgetDetachPayment':if(!arg2&&budgetId(arg))return budgetChange('detachPayment',arg);break;
  case 'budgetRevise':if(!arg&&!arg2)return budgetEdit('revise');break;
  case 'budgetSetup':case 'budgetAdd':case 'budgetPackage':if(!arg&&!arg2)return budgetEdit(name==='budgetSetup'?'setup':name==='budgetPackage'?'package':'entry');break;
  case 'budgetEdit':case 'budgetCompare':if(!arg2&&budgetId(arg))return budgetEdit(name==='budgetEdit'?'entry':'option',arg);break;
  case 'budgetLink':if(!arg2&&arg.length<=200)return budgetEdit('linked',arg);break;
  case 'budgetCancel':if(!arg&&!arg2)return budgetCancel();break;
  case 'budgetBaseline':case 'budgetReference':case 'budgetRemove':if(!arg&&!arg2)return budgetChange({budgetBaseline:'baseline',budgetReference:'reference',budgetRemove:'remove'}[name]);break;
  case 'budgetApplyOption':case 'budgetDeleteOption':case 'budgetDeleteEntry':if(!arg2&&budgetId(arg))return budgetChange({budgetApplyOption:'applyOption',budgetDeleteOption:'deleteOption',budgetDeleteEntry:'deleteEntry'}[name],arg);break;
  case 'priorityComplete':case 'prioritySnooze':case 'priorityUnsnooze':if(priorityId(arg)&&priorityDate(arg2))return priorityOccurrenceAction(arg,arg2,name.slice(8).toLowerCase());break;
  case 'companionDisruption':if(!arg2)return companionDisruption(arg);break;
  case 'contextAssistant':if(!arg2)return contextAssistant(arg);break;
  case 'uxAgendaFilter':if(!arg2&&['all','travel','personal'].includes(arg))return uxSetAgendaFilter(arg);break;
  case 'uxReviewMode':if(!arg2&&['quick','guided'].includes(arg))return uxSetReviewMode(arg);break;
  case 'openPriorityToday':if(!arg&&!arg2&&priorityTodayAvailable())return openToday();break;
  case 'priorityTodayDismiss':if(priorityId(arg)&&priorityDate(arg2))return priorityTodayDismiss(arg,arg2);break;
  case 'priorityTodayRestore':if(!arg&&!arg2)return priorityTodayRestore();break;
  case 'priorityNew':if(!arg&&!arg2)return priorityOpen();break;
  case 'priorityEdit':if(!arg2&&priorityId(arg))return priorityOpen(arg);break;
  case 'priorityCancel':if(!arg&&!arg2)return priorityCancel();break;
  case 'priorityArchive':case 'priorityRestore':case 'priorityDelete':if(!arg2&&priorityId(arg))return priorityManage(arg,name.slice(8).toLowerCase());break;
  case 'openItineraryOptimizer':if(!arg&&!arg2)return openItineraryOptimizer();break;
  case 'closeItineraryOptimizer':if(!arg&&!arg2)return closeItineraryOptimizer();break;
  case 'previewItinerary':if(!arg&&!arg2)return previewItinerary();break;
  case 'cancelItinerary':if(!arg&&!arg2)return cancelItinerary();break;
  case 'applyItinerary':if(!arg2&&/^[1-9][0-9]{0,12}$/.test(arg))return applyItinerary(arg);break;
  case 'experienceEdit':return experienceEdit(arg,arg2);
  case 'experienceReview':return experienceReviewAction(arg,arg2,'review');
  case 'experienceReviewDelete':return experienceReviewAction(arg,arg2,'delete');
  case 'experienceLearn':return experienceReviewAction(arg,arg2,'learn');
  case 'learningChoice':return learningChoice(arg,arg2);
  case 'learningManage':return learningManage(arg,arg2);
  case 'openPlanBForActivity':if(indexArg(arg)&&!arg2){return openPlanB(Number(arg));}break;
  case 'applyPlanB':if(indexArg(arg)&&/^[1-9][0-9]{0,12}$/.test(arg2)){return applyPlanB(Number(arg),arg2);}break;
  case 'dnaScope':if(['trip','profile'].includes(arg)&&!arg2){setDnaScope(arg);return true;}break;
  case 'openPilot':if(Object.hasOwn(PILOT_KINDS,arg)&&!arg2){openPilot(arg);return true;}break;
  case 'go':case 'helpGo':if(Object.hasOwn(pages,arg)&&!arg2){(name==='go'?go:helpGo)(arg);return true;}break;
  case 'beginTour':if(['true','false'].includes(arg)){beginTour(arg==='true');return true;}break;
  case 'moveTour':if(['-1','1'].includes(arg)){moveTour(Number(arg));return true;}break;
  case 'pauseTour':if(['paused','skipped'].includes(arg)){pauseTour(arg);return true;}break;
  case 'chooseIntent':if(['plan','travel','explore','sample','skip','help'].includes(arg)){chooseIntent(arg);return true;}break;
  case 'chooseSample':if(!arg2&&Object.hasOwn(GUIDE_REGIONS,arg)){enterSample(arg);return true;}break;
  case 'journeyLifecycle':return journeyLifecycle(arg,arg2);
  case 'selectJourneyCategory':if(Object.hasOwn(JOURNEY_CATEGORIES,arg)&&!arg2){selectJourneyCategory(arg);return true;}break;
  case 'viewJourney':case 'resumeJourney':case 'reviewJourney':if((arg==='-1'||indexArg(arg))&&!arg2){(name==='viewJourney'?viewJourney:name==='resumeJourney'?resumeJourney:reviewJourney)(Number(arg));return true;}break;
  case 'setTripView':if(['day','overview','settings'].includes(arg)){setTripView(arg);return true;}break;
  case 'setSettingsTab':if(!arg2&&['details','build','manual','locations'].includes(arg)){setSettingsTab(arg);return true;}break;
  case 'setGuideView':if(['overview','nearby','facilities','sources'].includes(arg)){setGuideView(arg);return true;}break;
  case 'setExploreList':if(['ideas','saved'].includes(arg)){setExploreList(arg);return true;}break;
  case 'setExploreMode':if(['all','guides','activities'].includes(arg)){setExploreMode(arg);return true;}break;
  case 'selectExploreRegion':if(arg==='auto'||Object.hasOwn(GUIDE_REGIONS,arg)){selectExploreRegion(arg);return true;}break;
  case 'journeyExplore':if(!arg&&!arg2)return journeyExplore();break;
  case 'clearJourneyContext':if(!arg&&!arg2)return clearJourneyContext();break;
  case 'discoveryFindRegions':if(!arg&&!arg2)return discoveryFindRegions();break;
  case 'discoveryFindPlaces':if(!arg&&!arg2)return discoveryFindPlaces();break;
  case 'discoverySelectRegion':if(!arg2&&discoveryValidId(arg))return discoverySelectRegion(arg);break;
  case 'discoverySaveRegion':if(!arg&&!arg2)return discoverySaveRegion();break;
  case 'discoverySaveAnchor':if(!arg2&&discoveryValidId(arg))return discoverySaveAnchor(arg);break;
  case 'discoveryMockDetails':if(!arg2&&discoveryValidId(arg))return discoveryMockDetails(arg);break;
  case 'discoveryShowSaved':if(!arg2)return discoveryShowSaved(arg);break;
  case 'discoveryPlanVisit':if(!arg2&&discoveryValidId(arg))return discoveryPlanVisit(arg);break;
  case 'discoveryClearSaved':if(!arg&&!arg2)return discoveryClearSaved();break;
  case 'discoveryDisconnect':if(!arg&&!arg2&&current==='explore'){resetDiscovery();discoveryRender();return true;}break;
  case 'selectExploreFilter':if(!arg2&&(arg==='walking'||arg==='all'||interestOptions.some(x=>x[0]===arg)||(discoveryOrigin()&&Object.hasOwn(DISCOVERY_TOPICS,arg)))){selectExploreFilter(arg);return true;}break;
  case 'openGuide':case 'addGuideToTrip':if(guideByKey(arg)){(name==='openGuide'?openGuide:addGuideToTrip)(arg);return true;}break;
  case 'selectNearby':if(['new','personal'].includes(arg)){selectNearby(arg);return true;}break;
  case 'quickAssistant':if(['Review my itinerary and tell me what to watch for.','Suggest alternatives if an activity changes.','Recommend activities based on my interests.','Use my approved travel memories.'].includes(arg)){quickAssistant(arg);return true;}break;
  case 'showIssue':if(['Transport delay','Hotel or booking issue','Lost item','Language barrier'].includes(arg)){showIssue(arg);return true;}break;
  case 'recordIssue':if(['Resolved','Partially resolved','Unresolved'].includes(arg)){recordIssue(arg);return true;}break;
  case 'setFeedbackStep':if(['0','1'].includes(arg)){setFeedbackStep(Number(arg));return true;}break;
  case 'setReviewStep':if(['0','1','2'].includes(arg)){setReviewStep(Number(arg));return true;}break;
  case 'resetRecordForm':if(recordKind(arg)){resetRecordForm(arg);return true;}break;
  case 'setRecordTab':if(recordKind(arg)&&['form','history'].includes(arg2)){setRecordTab(arg,arg2);return true;}break;
  case 'editRecord':case 'deleteRecord':if(recordKind(arg)&&indexArg(arg2)){(name==='editRecord'?editRecord:deleteRecord)(arg,Number(arg2));return true;}break;
  case 'changeActivityOutcome':if(indexArg(arg)&&['Postponed','Skipped'].includes(arg2)){changeActivityOutcome(Number(arg),arg2);return true;}break;
  case 'memoryAction':if(indexArg(arg)&&['toggle','edit','delete'].includes(arg2)){memoryAction(Number(arg),arg2);return true;}break;
  case 'eraseCategory':if(Object.hasOwn(PRIVACY_CATEGORIES,arg)){eraseCategory(arg);return true;}break;
 }return false;
}
if(document.addEventListener){
 document.addEventListener('click',e=>{
  const target=e.target?.closest?.('[data-action]');
  if(!target||target.disabled||!['BUTTON','A'].includes(target.tagName))return;
  e.preventDefault();dispatchAction(target.dataset.action,target.dataset.arg||'',target.dataset.arg2||'');
 });
 document.addEventListener('change',e=>{
  const target=e.target;if(!target?.dataset||target.disabled||entryPending)return;
  if(current==='pilot')updatePilotField(target);clearCorrectedField(target);
  if(target.closest?.('#pdfImportRegion')&&/^pdf(?:BudgetMode|Currency|CostCategory|CostKeep|IncludeQuote|BudgetAck|BudgetInclusive)/.test(target.id||''))pdfBudgetUpdate(target);
  if(current==='planb'&&target.dataset.change==='planBField')setPlanBField(target.dataset.arg,target.value);
  if(current==='dna'&&target.dataset.change==='dnaField')updateDnaField(target.dataset.arg,target.value);
  switch(target.dataset.change){
   case 'pdfImportFile':if(target.id==='pdfImportFile'&&target.type==='file'&&target.files?.length===1)void pdfImportFile(target.files[0]);break;
   case 'uiSetting':if(['mode','theme','text','density','motion'].includes(target.dataset.arg))changeUiSetting(target.dataset.arg,target.dataset.arg==='motion'?target.checked:target.value);break;
   case 'jumpToDay':if(indexArg(target.value))jumpToDay(Number(target.value));break;
   case 'experienceTripChanged':experienceTripChanged(target.value);break;
   case 'reviewTripChanged':reviewTripChanged();break;
   case 'proactiveSetting':if(target.type==='checkbox'&&target.id==='proactive-'+target.dataset.arg)proactiveSet(target.dataset.arg,target.checked);break;
   case 'historyConsent':if(target.type==='checkbox')setPersonalisation(target.checked);break;
  }
 });
 document.addEventListener('submit',e=>{
  e.preventDefault();
  if(e.target?.tagName!=='FORM')return;
  if(entryPending&&(current!=='account'||!['accountSend','accountVerify'].includes(e.target.dataset.submit)))return;
  switch(e.target.dataset.submit){
   case 'readySave':if(e.target.id==='readinessForm')readySave();break;
   case 'budgetSave':if(e.target.id==='budgetForm')budgetSave();break;
   case 'savePriority':if(e.target.id==='priorityForm')savePriority();break;
   case 'saveJourneyContext':saveJourneyContext();break;
   case 'searchExploreDestination':searchExploreDestination();break;
   case 'sendAssistantMessage':sendAssistantMessage(e);break;
   case 'saveRetrospective':saveRetrospective(e);break;
   case 'submitFeedback':submitFeedback(e);break;
   case 'previewPilot':previewPilot(e);break;
   case 'submitEncryptedBackup':void submitEncryptedBackup(e);break;
   case 'accountSend':if(typeof tcAccount!=='undefined')void tcAccount.send();break;
   case 'accountVerify':if(typeof tcAccount!=='undefined')void tcAccount.verify();break;
  }
 });
 const backup=document.getElementById('backupDialog');
 for(const name of ['backupDialog','helpCenter','uiSettings'])document.getElementById(name)?.addEventListener?.('cancel',e=>{e.preventDefault();navDismissOverlay(name);});
 backup?.addEventListener?.('close',()=>{backupEpoch++;backupBusy=false;clearBackupFields();const b=document.getElementById('backupEncryptButton');if(b)b.disabled=false;});
}

document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>{if(navMoving)return;if(b.dataset.page==='explore'){const pending=navExtraDraft();if(current==='explore'&&selectedGuideKey&&pending){if(!confirm(pending))return;closeGuidePlanner();}selectedGuideKey='';guideBackStack=[];}if(b.dataset.page==='trip')setTripView(tripStage()==='before'&&!Object.hasOwn(JOURNEY_OUTCOMES,state.trip.lifecycle)?'overview':'day');else if(b.dataset.page==='journeys')openJourneys();else go(b.dataset.page)}));
const moreButton=document.getElementById('moreButton');
if(moreButton && moreButton.addEventListener)moreButton.addEventListener('click',()=>{const menu=document.getElementById('mobileMore');if(menu&&!menu.hidden)navDismissOverlay('mobileMore');else{toggleMore(true);navOverlayOpen('mobileMore');}});
if(document.addEventListener)document.addEventListener('keydown',e=>{if(e.key==='Escape'){const menu=document.getElementById('mobileMore');if(menu&&!menu.hidden)navDismissOverlay('mobileMore');}});
if(window.addEventListener)window.addEventListener('beforeunload',e=>{const active=activeRecordForm();if((active&&formDirty(active))||(current==='dna'&&dnaDirty())||(current==='pilot'&&pilotHasContent())||(current==='trip'&&tripDirty)||navExtraDraft()||(inAccountMode()&&tcAccount.dirty())){e.preventDefault();e.returnValue='';}});
if(content?.addEventListener){content.addEventListener('toggle',rememberDisclosure,true);content.addEventListener('input',e=>{if(e.target?.closest?.('#pdfImportRegion'))pdfImportUpdateItem(e.target);else if(e.target?.closest?.('#tripSettingsView'))tripDirty=true;if(current==='pilot')updatePilotField(e.target);clearCorrectedField(e.target);});}
if(window.addEventListener){
 window.addEventListener('popstate',navPop);
 // A document restored from the browser back/forward cache after actually
 // leaving the site starts at neutral entry, never a stale private session.
 window.addEventListener('pageshow',event=>{if(event.persisted)window.location?.reload?.();});
 window.addEventListener('resize',refreshHeaderOffset);
 window.addEventListener('focus',()=>{if(current==='home'||current==='today')refreshProactiveRegions();});
 window.addEventListener('storage',event=>{
  if(entryPending||inAccountMode()||entryScratch||demoMode||temporaryMode)return;
  if(event.key===UI_KEY||event.key===STORAGE_KEY||event.key===null){proactiveNotice='';refreshProactiveRegions();}
  if(event.key!==UI_KEY&&event.key!==null)return;
  if(consentUnsaved)return;
  const consent=readUi().personalisationConsent;
  if(ui.personalisationConsent!==consent){ui.personalisationConsent=consent;assistantMessages=[];if(current==='privacy'&&!activeRecordForm())go('privacy',false,true,true);}
 });
}
if(typeof ResizeObserver!=='undefined'&&document.querySelector){const header=document.querySelector('.app-header');if(header)new ResizeObserver(refreshHeaderOffset).observe(header);}
applyUi();
go('entry',false,true,true);
