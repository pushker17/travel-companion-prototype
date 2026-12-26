/* PR-012: decision engine and diverse planning regression, synthetic local state. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const app=fs.readFileSync(__dirname+'/../js/app.js','utf8'),K='travelCompanion.pr004.v1';
function boot(storage={}){
 let html='',allow=true,fail=false,writes=0;const fields={},alerts=[];
 const node=()=>({value:'',hidden:true,checked:false,classList:{toggle(){},add(){},remove(){}},setAttribute(){},focus(){},addEventListener(){}});
 const content={get innerHTML(){return html},set innerHTML(v){html=v},addEventListener(){}};
 const doc={getElementById:k=>k==='content'?content:(fields[k]??=node()),querySelectorAll:()=>[],querySelector:()=>null,documentElement:{dataset:{},style:{setProperty(){}}},addEventListener(){}};
 const ctx={document:doc,window:{scrollTo(){},scrollY:0,addEventListener(){}},localStorage:{getItem:k=>storage[k]??null,setItem(k,v){if(fail)throw Error('quota');storage[k]=v;writes++},removeItem:k=>delete storage[k]},console:{...console,warn(){}},alert:v=>alerts.push(v),confirm:()=>allow,prompt:()=>null,URL};
 vm.createContext(ctx);vm.runInContext(app,ctx);
 return {r:s=>vm.runInContext(s,ctx),get html(){return html},get writes(){return writes},storage,allow:b=>allow=b,fail:b=>fail=b,field:doc.getElementById,alerts};
}
const b=boot(),r=b.r,j=s=>JSON.parse(r('JSON.stringify('+s+')'));
assert.equal(r("dispatchAction('openPlanB')"),false);
r('entryGuest()');r("go('help')");assert.match(b.html,/Open Plan B/);r('openPlanB()');assert.match(b.html,/No estimated option fits yet/);assert.equal(r('planBPreview.options.length'),0);assert.equal(r('state.activities.length'),0);
r("state.trip.destination='Goa';state.trip.name='Synthetic QA';state.trip.startDate='2027-01-10';state.trip.endDate='2027-01-13';state.trip.dna={visit:'60',daily:'240',buffer:'60',focus:'food'};persist();go('trip')");
const original=b.storage[K];
const plan=j("buildDnaPlan(dateRange().map(dateKey),recommendPlaces(),effectiveDna())");
assert.ok(plan.activities.length>=2);assert.ok(new Set(plan.activities.map(a=>a.dayDate)).size>=2,'scarce distinct ideas spread across days');assert.equal(new Set(plan.activities.map(a=>a.title.toLowerCase())).size,plan.activities.length);assert.ok(plan.activities.every(a=>a.durationMinutes<=60));assert.ok(plan.activities.some(a=>a.title==='Short local snack tasting'));assert.ok(plan.shortfall);assert.equal(b.storage[K],original);
assert.ok(plan.activities.some(a=>/Flexible generic idea/.test(a.recommendationReason)));
r("commitRecordChange(()=>state.activities.push(...buildDnaPlan(dateRange().map(dateKey),recommendPlaces(),effectiveDna()).activities))");
const again=j("buildDnaPlan(dateRange().map(dateKey),recommendPlaces(),effectiveDna())");assert.equal(again.activities.length,0,'repeat generation cannot pad with duplicate ideas');
r("state.trip.dna={daily:'240',visit:'60',buffer:'60',focus:'food'};state.activities=[{id:'target',title:'Visit Fort Aguada',guideKey:'aguada',status:'Planned',dayDate:'2027-01-10',startTime:'10:00',durationMinutes:120,category:'sightseeing'},{id:'fixed',title:'Fixed booking',status:'Completed',dayDate:'2027-01-10',startTime:'13:00',durationMinutes:60,category:'food'}];persist();go('trip')");
const base=b.storage[K];
assert.match(b.html,/Find alternatives/);assert.equal(r("dispatchAction('openPlanBForActivity','1')"),false,'completed activity cannot be changed through Plan B');
assert.equal(r("dispatchAction('openPlanBForActivity','0')"),true);assert.equal(r('current'),'planb');assert.match(b.html,/Nothing changes until you confirm/);assert.equal(b.storage[K],base);
assert.equal(r("setPlanBField('reason','unknown')"),false);assert.equal(r("setPlanBField('target','1')"),false);assert.equal(r("setPlanBField('day','2027-01-11')"),false);
r("setPlanBField('reason','weather')");
let opts=j('planBPreview.options');assert.ok(opts.some(o=>o.type==='replace'));assert.ok(opts.filter(o=>o.type==='replace').every(o=>o.generic&&['food','relaxation'].includes(o.category)));assert.ok(opts.every(o=>o.type!=='move'));assert.match(b.html,/verified sheltered option/);assert.doesNotMatch(b.html,/Fort Aguada.*Outside time limit.*open now/);
let i=opts.findIndex(o=>o.type==='replace'),serial=r('planBPreview.serial');
assert.equal(r("dispatchAction('applyPlanB','0','999999')"),false);assert.equal(r("dispatchAction('applyPlanB','99',planBPreview.serial)"),false);assert.equal(r("dispatchAction('applyPlanB','0','__proto__')"),false);
b.allow(false);assert.equal(r("applyPlanB("+i+",planBPreview.serial)"),false);assert.equal(b.storage[K],base);assert.equal(r("state.activities[0].status"),'Planned');b.allow(true);
b.fail(true);assert.equal(r("applyPlanB("+i+",planBPreview.serial)"),false);assert.equal(b.storage[K],base);assert.equal(r("state.activities[0].status"),'Planned');assert.equal(r('state.activities.length'),2);b.fail(false);
// Old preview serial is invalid after rollback refresh.
assert.equal(r("applyPlanB("+i+","+JSON.stringify(serial)+")"),false);
opts=j('planBPreview.options');i=opts.findIndex(o=>o.type==='replace');
assert.equal(r("applyPlanB("+i+",planBPreview.serial)"),true);assert.equal(r('state.activities.length'),3);assert.equal(r('state.activities[0].status'),'Postponed');assert.equal(r('state.activities[1].status'),'Completed');assert.equal(r('state.activities[2].status'),'Planned');assert.equal(r('current'),'trip');assert.match(b.html,/original activity kept as postponed/);assert.match(j('state.activities[0].statusReason'),/Bad weather/);assert.equal(r("applyPlanB(0,'1')"),false);
const changed=b.storage[K];let fresh=boot({[K]:changed});fresh.r('entryGuest()');assert.equal(fresh.r('state.activities.length'),0);fresh.r('recoverGuest()');assert.equal(fresh.r('state.activities[0].status'),'Postponed');assert.equal(fresh.r('state.activities[2].status'),'Planned');
// Delay applies only after reported delay; move keeps original id, no third-party booking.
r("state.trip.dna={visit:'60',daily:'240',buffer:'30'};state.activities=[{id:'move',title:'Fixed original',status:'Planned',dayDate:'2027-01-10',startTime:'10:00',durationMinutes:60,category:'food'},{id:'fixed',title:'Another activity',status:'Completed',dayDate:'2027-01-10',startTime:'14:00',durationMinutes:60,category:'sightseeing'}];persist();go('trip');openPlanB(0);setPlanBField('reason','delay60')");
opts=j('planBPreview.options');assert.ok(opts.filter(o=>o.time).every(o=>o.day!=='2027-01-10'||o.time>='11:00'));
i=opts.findIndex(o=>o.type==='move');assert.ok(i>=0);assert.equal(opts[i].time,'11:00');assert.equal(r("applyPlanB("+i+",planBPreview.serial)"),true);assert.equal(r('state.activities.length'),2);assert.equal(r('state.activities[0].id'),'move');assert.equal(r('state.activities[0].startTime'),'11:00');assert.equal(r('state.activities[1].startTime'),'14:00');
// Safe open-slot addition on another day; no duplicate titles or guides.
r("openPlanBSlot();setPlanBField('day','2027-01-11')");opts=j('planBPreview.options');assert.ok(opts.every(o=>o.type==='add'));assert.ok(opts.length>0);
assert.equal(r("applyPlanB(0,planBPreview.serial)"),true);assert.equal(r('state.activities.length'),3);assert.equal(r('state.activities[2].dayDate'),'2027-01-11');
// Stale preview and foreign-trip payload cannot apply.
r("openPlanB(0)");serial=r('planBPreview.serial');const beforeStale=b.storage[K];
r("state.activities[0].durationMinutes=45");
assert.equal(r("applyPlanB(0,"+JSON.stringify(serial)+")"),false);assert.equal(b.storage[K],beforeStale);assert.match(b.alerts.at(-1),/changed/);
r("state.activities[0].durationMinutes=60;go('trip');openPlanB(0);setPlanBField('reason','closed')");opts=j('planBPreview.options');assert.ok(opts.filter(o=>o.type==='move').every(o=>o.day>'2027-01-10'));
r("state.activities[1].startTime='';go('planb',false,true)");opts=j('planBPreview.options');assert.ok(opts.every(o=>!['replace','add'].includes(o.type)));assert.ok(opts.some(o=>o.type==='postpone'));
r("go('trip');state.activities[0].id='fixed';");assert.equal(r('openPlanB(0)'),false); // duplicate ID rejects target
// Non-Goa or no destination: no named Goa venue from the rule-based engine.
r("state.activities=[];state.trip.destination='Pune';go('trip');openPlanBSlot();setPlanBField('day','2027-01-12')");
assert.ok(j('planBPreview.options').every(o=>!o.guideKey));assert.ok(j("buildDnaPlan(dateRange().map(dateKey),recommendPlaces(),effectiveDna()).activities").every(o=>!o.guideKey));
r("state.trip.destination='';go('planb',false,true)");assert.ok(j('planBPreview.options').every(o=>!o.guideKey));
// XSS string in a legacy activity title is escaped in text and select option.
r("state.activities=[{id:'xss',title:'<img src=x onerror=alert(1)>',status:'Planned',dayDate:'2027-01-12',startTime:'10:00',durationMinutes:60}];go('trip');openPlanB(0)");
assert.match(b.html,/&lt;img src=x onerror=alert\(1\)&gt;/);assert.doesNotMatch(b.html,/<img src=x/);
r("go('home');persist()");const real=b.storage[K];r('enterSample()');r("go('trip');openPlanBSlot()");assert.equal(r('current'),'planb');assert.equal(b.storage[K],real);const sampleOptions=j('planBPreview.options');if(sampleOptions.length)r("applyPlanB(0,planBPreview.serial)");assert.equal(b.storage[K],real);r('exitSample()');assert.equal(r('planBContext'),null);assert.equal(r('planBPreview'),null);assert.equal(b.storage[K],real);
// A cross-tab write must not overwrite the newer data.
r("go('trip');openPlanB(0)");const newer=JSON.stringify({...JSON.parse(real),feedback:[{id:'newer',missing:'other tab'}]});b.storage[K]=newer;assert.equal(r("applyPlanB(planBPreview.options.findIndex(o=>o.type==='postpone'),planBPreview.serial)"),false);assert.equal(b.storage[K],newer);assert.equal(r('state.activities[0].status'),'Planned');
const code=app.slice(app.indexOf('/* PR-012: local decision engine'),app.indexOf('/* PR-010B: pilot reports'));
assert.doesNotMatch(code,/\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|localStorage|sessionStorage)\b\s*[.(]/);
console.log('PR-012 passed: across-trip diversity, short generic fallback, safe slots, scenario ranking, explicit review, replace/move/postpone/add, stale guards, rollback, consent-preserving scope, escaping, sample and guest isolation.');
