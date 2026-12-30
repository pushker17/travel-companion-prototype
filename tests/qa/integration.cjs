/* Isolated whole-application logic/HTML integration tests, with explicit synthetic fixtures.
   Real app.js runs in a VM; no real browser, production origin, account or storage. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const APP=fs.readFileSync(path.join(__dirname,'../../js/app.js'),'utf8');
const K='travelCompanion.pr004.v1',copy=v=>JSON.parse(JSON.stringify(v));
const fixture=()=>({schemaVersion:1,trip:{id:'qa-trip',name:'QA Goa',destination:'Goa',startDate:'2027-01-10',endDate:'2027-01-12'},activities:[{id:'qa-hotel',title:'Hotel check-in',category:'activity',status:'Planned',dayDate:'2027-01-10',startTime:'10:00',durationMinutes:60}],priorities:[{id:'priority-qa',title:'QA family call',category:'family',dueDate:'2027-01-11',dueTime:'09:00',recurrence:'monthly',importance:'normal',travelRelevant:true,notes:'QA private note',archived:false}],savedPlaces:[{id:'qa-saved',name:'QA saved place'}],issues:[],retrospectives:[],memories:[],feedback:[],tripArchive:[]});
function boot(raw=JSON.stringify(fixture()),globals={}){
 const storage=raw===null?{}:{[K]:raw},fields={},alerts=[],writes=[],calls=[];
 let html='',allow=true,fail=false,clock='2027-01-11T10:15:00';
 class Clock extends Date{constructor(...args){super(...(args.length?args:[clock]));}static now(){return new Date(clock).getTime();}}
 const node=()=>({value:'',textContent:'',hidden:true,checked:false,classList:{toggle(){},add(){},remove(){}},setAttribute(){},focus(){},addEventListener(){}});
 const content={get innerHTML(){return html},set innerHTML(v){html=v},addEventListener(){}};
 const doc={getElementById:k=>k==='content'?content:(fields[k]??=node()),querySelectorAll:()=>[],querySelector:()=>null,documentElement:{dataset:{},style:{setProperty(){}}},addEventListener(){}};
 const ctx=vm.createContext({Date:Clock,document:doc,window:{scrollTo(){},scrollY:0,addEventListener(){}},localStorage:{getItem:k=>storage[k]??null,setItem(k,v){if(fail)throw Error('QA quota');storage[k]=v;writes.push(k)},removeItem(k){delete storage[k]}},console:{...console,warn(){}},alert:v=>alerts.push(String(v)),confirm:()=>allow,prompt:()=>null,URL,fetch:(...a)=>{calls.push(a);throw Error('QA prohibits external network')},...globals});
 vm.runInContext(APP,ctx,{filename:'js/app.js',timeout:10000});
 const r=s=>vm.runInContext(s,ctx,{timeout:10000}),j=s=>JSON.parse(r('JSON.stringify('+s+')'));
 return {r,j,storage,alerts,writes,calls,get html(){return html},allow:b=>allow=b,fail:b=>fail=b,clock:s=>clock=s,put:(obj)=>{for(const [k,v] of Object.entries(obj)){const f=doc.getElementById(k);if(typeof v==='boolean')f.checked=v;else f.value=String(v)}},act:(a,b='',c='')=>r('dispatchAction('+[a,b,c].map(JSON.stringify).join(',')+')'),recover:()=>r('recoverGuest()'),saved:()=>JSON.parse(storage[K]),raw:()=>storage[K]};
}
const good=()=>{const b=boot();b.recover();return b};
const planFields={tripName:'QA Goa',tripDestination:'Goa',tripStartDate:'2027-01-10',tripEndDate:'2027-01-12',travellerCount:'2',tripType:'family',tripPace:'balanced',tripBudget:'moderate'};
const activityFields={newActivity:'QA lunch',newDayDate:'2027-01-11',newStartTime:'12:30',newDuration:'60',newCategory:'food',newPlaceName:'',newPlaceArea:''};
const priorityFields={priorityTitle:'QA bill',priorityCategory:'financial',priorityDate:'2027-01-11',priorityTime:'10:00',priorityRecurrence:'monthly',priorityImportance:'normal',priorityTravel:true,priorityNotes:'QA notes'};
const budgetFields={budgetCurrency:'INR',budgetTotal:'40000',budgetReserve:'2000'};
const costFields={budgetLabel:'QA hotel',budgetCategory:'stay',budgetDate:'2027-01-10',budgetLink:'',budgetEstimate:'14000',budgetPaid:'4000',budgetRefund:'1000',budgetStatus:'open',budgetBasis:false};
function budget(b){b.r("go('budget');budgetEdit('setup')");b.put(budgetFields);assert.equal(b.r('budgetSave()'),true)}
function cost(b,extra={}){assert.equal(b.act('budgetAdd'),true);b.put({...costFields,...extra});assert.equal(b.r('budgetSave()'),true)}
function ready(b){assert.equal(b.act('readyOpen','essentials'),true)}
function readyTask(b,label='QA check',phase='before',role=''){assert.equal(b.act('readyAddTask'),true);b.put({readyTaskLabel:label,readyPhase:phase,readyRole:role});assert.equal(b.r('readySave()'),true)}
function noWrite(b,fn){const old=b.raw();fn();assert.equal(b.raw(),old,'rejected action must preserve original bytes')}
function setup(b,extra={}){b.r('setupTrip()');b.put({...planFields,...extra})}
function priority(b,extra={}){b.r("go('priorities');priorityOpen('')");b.put({...priorityFields,...extra})}
const cases=[];
const test=(id,kind,area,title,fn)=>cases.push({id,kind,area,title,fn});

test('INT-001','positive','Guest/entry','Recovery is explicit and untouched on read',()=>{const b=boot(),raw=b.raw();assert.match(b.html,/Your journey starts here/);b.r('entryGuest()');assert.equal(b.r('temporaryMode'),true);assert.equal(b.r('state.activities.length'),0);noWrite(b,()=>b.recover());assert.equal(b.r('state.activities.length'),1);assert.equal(b.raw(),raw)});
test('INT-002','positive','Journey','Create/modify trip and persist on reload',()=>{const b=good();setup(b,{tripName:'QA renamed'});assert.equal(b.r('savePlannerProfile()'),true);assert.equal(b.saved().trip.name,'QA renamed');const c=boot(b.raw());c.recover();assert.equal(c.r('state.trip.name'),'QA renamed');assert.equal(c.r('state.activities.length'),1)});
for(const [n,title,extra] of [
 [3,'End date earlier than start date',{tripEndDate:'2027-01-09'}],
 [4,'Missing paired date',{tripEndDate:''}],
 [5,'Invalid calendar date',{tripStartDate:'2027-02-30'}],
 [6,'Zero travellers',{travellerCount:'0'}],
 [7,'Above maximum travellers',{travellerCount:'21'}],
 [8,'Unsupported trip mode',{tripType:'invented'}],
 [9,'32-day journey in non-DST timezone',{tripStartDate:'2027-01-01',tripEndDate:'2027-02-01'}],
 [10,'Overlong trip name',{tripName:'x'.repeat(121)}]
])test('INT-'+String(n).padStart(3,'0'),'negative','Journey',title,()=>{const b=good();setup(b,extra);noWrite(b,()=>assert.equal(b.r('savePlannerProfile()'),false));assert.ok(b.alerts.length)});
test('INT-011','negative','Journey','Reject 32 calendar days spanning the DST spring change',()=>{const prev=process.env.TZ;try{process.env.TZ='America/New_York';const b=good();setup(b,{tripStartDate:'2027-03-01',tripEndDate:'2027-04-01'});const old=b.raw();const result=b.r('savePlannerProfile()');assert.equal(result,false,'32 calendar days must be rejected, even when one local day is 23 hours');assert.equal(b.raw(),old)}finally{if(prev===undefined)delete process.env.TZ;else process.env.TZ=prev}});
test('INT-012','positive','Journey','31 calendar days are allowed across DST',()=>{const prev=process.env.TZ;try{process.env.TZ='America/New_York';const b=good();setup(b,{tripStartDate:'2027-03-01',tripEndDate:'2027-03-31'});assert.equal(b.r('savePlannerProfile()'),true);assert.equal(b.r('dateRange().length'),31)}finally{if(prev===undefined)delete process.env.TZ;else process.env.TZ=prev}});
test('INT-013','positive','Itinerary','Add activity, complete it and recover saved status',()=>{const b=good();b.r("go('trip')");b.put(activityFields);b.r('addPlannedActivity()');const a=b.saved().activities.find(x=>x.title==='QA lunch');assert.ok(a);b.r('toggleActivity('+JSON.stringify(a.id)+',true)');const c=boot(b.raw());c.recover();assert.equal(c.saved().activities.find(x=>x.id===a.id).status,'Completed')});
for(const [n,title,extra] of [[14,'Blank activity title',{newActivity:' '}],[15,'Invalid itinerary time',{newStartTime:'25:00'}],[16,'Insufficient duration',{newDuration:'14'}],[17,'Excessive duration',{newDuration:'601'}],[18,'Date outside saved trip',{newDayDate:'2027-01-13'}],[19,'Invalid activity category',{newCategory:'other-impossible'}],[20,'Overlong activity title',{newActivity:'x'.repeat(201)}]])test('INT-'+String(n).padStart(3,'0'),'negative','Itinerary',title,()=>{const b=good();b.r("go('trip')");b.put({...activityFields,...extra});noWrite(b,()=>b.r('addPlannedActivity()'));assert.equal(b.r('state.activities.length'),1);assert.ok(b.alerts.length)});
test('INT-021','positive','Today/Explore','Navigate without writing data; show existing itinerary, relevant reminders and local guidance',()=>{const b=good();noWrite(b,()=>{b.r("go('today')");assert.match(b.html,/Daily agenda/);b.r("go('trip')");assert.match(b.html,/Priorities around this trip/);b.r("go('explore')");assert.match(b.html,/Explore North Goa/);b.r("go('help')");assert.match(b.html,/Ask Companion/)});assert.equal(b.calls.length,0)});
test('INT-022','positive','Priorities','Save recurring priority, complete once, reject duplicate completion',()=>{const b=good();priority(b);assert.equal(b.r('savePriority()'),true);const p=b.saved().priorities.find(x=>x.title==='QA bill');const call=()=>b.r('priorityOccurrenceAction('+JSON.stringify(p.id)+',"2027-01-11","complete")');assert.equal(call(),true);assert.equal(b.r('priorityOccurrence(state.priorities.find(p=>p.id==='+JSON.stringify(p.id)+')).dueDate'),'2027-02-11');noWrite(b,()=>assert.equal(call(),false))});
for(const [n,title,extra] of [[23,'Blank priority title',{priorityTitle:' '}],[24,'Impossible deadline',{priorityDate:'2027-02-29'}],[25,'Invalid recurrence',{priorityRecurrence:'every-second'}],[26,'Invalid time',{priorityTime:'24:00'}],[27,'Private note exceeds length',{priorityNotes:'a'.repeat(301)}]])test('INT-'+String(n).padStart(3,'0'),'negative','Priorities',title,()=>{const b=good();priority(b,extra);noWrite(b,()=>assert.equal(b.r('savePriority()'),false));assert.equal(b.r('state.priorities.length'),1)});
test('INT-028','negative','Priorities','Snooze in the past is rejected',()=>{const b=good();b.r("go('priorities')");b.put({'prioritySnoozeDate-priority-qa':'2027-01-11','prioritySnoozeTime-priority-qa':'08:00'});noWrite(b,()=>assert.equal(b.r("priorityOccurrenceAction('priority-qa','2027-01-11','snooze')"),false))});
test('INT-029','positive','Budget','Deposit, refund, forecast, reserve and unknown tracking',()=>{const b=good();budget(b);cost(b);const m=b.j('budgetModel(state.trip,state.activities)');assert.deepEqual([m.spent,m.remaining,m.projected,m.balance,m.available,m.unknown],[300000,1100000,1400000,2600000,2400000,1]);assert.equal((b.html.match(/>Total budget</g)||[]).length,1)});
for(const [n,title,extra] of [[30,'Zero total',{budgetTotal:'0'}],[31,'Reserve above total',{budgetReserve:'40001'}],[32,'Negative amount',{budgetTotal:'-10'}],[33,'Unsupported currency',{budgetCurrency:'XXX'}],[34,'Decimals in JPY',{budgetCurrency:'JPY',budgetTotal:'10.50'}]])test('INT-'+String(n).padStart(3,'0'),'negative','Budget',title,()=>{const b=good();b.r("go('budget');budgetEdit('setup')");b.put({...budgetFields,...extra});noWrite(b,()=>assert.equal(b.r('budgetSave()'),false));assert.equal(b.r('state.trip.budgetPlan'),undefined)});
for(const [n,title,extra] of [[35,'Refund greater than payment',{budgetRefund:'4001'}],[36,'Settlement without recorded payment',{budgetPaid:'',budgetRefund:'0',budgetStatus:'settled'}],[37,'Invalid currency format',{budgetEstimate:'14,000'}],[38,'Tampered activity link',{budgetLink:'activity:does-not-exist'}],[39,'Impossible expense date',{budgetDate:'2027-02-30'}]])test('INT-'+String(n).padStart(3,'0'),'negative','Budget',title,()=>{const b=good();budget(b);assert.equal(b.act('budgetAdd'),true);b.put({...costFields,...extra});noWrite(b,()=>assert.equal(b.r('budgetSave()'),false));assert.equal(b.r('state.trip.budgetPlan.entries.length'),0)});
test('INT-040','positive','Budget','Deterministic 250-ledger independent integer arithmetic comparisons',()=>{const b=good();let seed=728391;const next=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n};for(let i=0;i<250;i++){const entries=Array.from({length:1+next(12)},(_,j)=>{const paid=next(3)===0?null:next(500000),refund=paid===null?0:next(paid+1),status=paid!==null&&next(3)===0?'settled':'open',estimate=next(3)===0?null:next(600000);return {id:'qa'+j,label:'Synthetic',category:['stay','transport','food','experiences','shopping','misc'][next(6)],date:'',link:'',anchor:'',paid,refund,status,estimate,basis:null}});const total=10000+next(2000000),reserve=next(total+1),p={version:1,currency:'INR',total,originalTotal:total,reserve,entries,options:[],baseline:null,reference:false};assert.equal(b.r('validBudgetPlan('+JSON.stringify(p)+')'),true);const t={budgetPlan:p},m=b.j('budgetModel('+JSON.stringify(t)+',[])');let spent=0,projected=0,unknown=0,actualUnknown=0;for(const e of entries){const net=(e.paid??0)-e.refund;spent+=net;if(e.status==='settled'){projected+=net;}else if(e.estimate===null){projected+=net;unknown++;}else projected+=Math.max(e.estimate,net);if(e.paid===null)actualUnknown++}assert.deepEqual([m.spent,m.projected,m.remaining,m.available,m.unknown,m.actualUnknown],[spent,projected,projected-spent,total-reserve-projected,unknown,actualUnknown],'seed iteration '+i);assert.equal(Object.values(m.categories).reduce((s,x)=>s+x.forecast,0),projected)}});
test('INT-041','positive','Readiness','Templates, completed tasks, roles, assignments and arrangements',()=>{const b=good();ready(b);assert.equal(b.act('readyTemplates'),true);const id=b.j('state.trip.readinessPlan.tasks[0].id');assert.equal(b.act('readyToggle',id),true);assert.equal(b.act('readyTab','group'),true);assert.equal(b.act('readyAddRole'),true);b.put({readyRoleLabel:'Navigator'});assert.equal(b.r('readySave()'),true);const role=b.j('state.trip.readinessPlan.roles[0].id');readyTask(b,'QA return','after',role);assert.equal(b.act('readyCoordination'),true);b.put({readyMeeting:'QA public entrance',readyMeetingDate:'2027-01-11',readyMeetingTime:'16:30',readyFallback:'QA public alternate','readyNeed-rest':true});assert.equal(b.r('readySave()'),true);const after=b.saved();assert.equal(after.trip.readinessPlan.tasks.length,8);assert.equal(after.trip.readinessPlan.tasks.at(-1).roleId,role);assert.deepEqual(after.trip.readinessPlan.coordination.needs,['rest'])});
test('INT-042','negative','Readiness','Repeating templates cannot duplicate checks',()=>{const b=good();ready(b);assert.equal(b.act('readyTemplates'),true);noWrite(b,()=>assert.equal(b.act('readyTemplates'),false))});
test('INT-043','negative','Readiness','Unknown role ID rejected',()=>{const b=good();ready(b);assert.equal(b.act('readyAddTask'),true);b.put({readyTaskLabel:'QA check',readyPhase:'before',readyRole:'not-existing'});noWrite(b,()=>assert.equal(b.r('readySave()'),false))});
test('INT-044','negative','Readiness','Future independent verification date rejected',()=>{const b=good();ready(b);assert.equal(b.act('readyAddPlace'),true);b.put({readyPlaceKind:'pharmacy',readyPlaceLabel:'QA pharmacy',readyPlaceArea:'QA market',readyPlaceChecked:'2027-01-12'});noWrite(b,()=>assert.equal(b.r('readySave()'),false))});
test('INT-045','negative','Readiness','Wrong-date group meeting rejected',()=>{const b=good();ready(b);b.act('readyTab','group');assert.equal(b.act('readyCoordination'),true);b.put({readyMeeting:'QA landmark',readyMeetingDate:'2027-01-13',readyMeetingTime:'16:30'});noWrite(b,()=>assert.equal(b.r('readySave()'),false))});
test('INT-046','negative','Readiness','Destination change invalidates old completion and requires recheck',()=>{const b=good();ready(b);readyTask(b);const id=b.j('state.trip.readinessPlan.tasks[0].id');assert.equal(b.act('readyToggle',id),true);setup(b,{tripDestination:'Jaipur'});assert.equal(b.r('savePlannerProfile()'),true);ready(b);assert.equal(b.r('readyModel(state.trip).done'),0);noWrite(b,()=>assert.equal(b.act('readyToggle',id),false));assert.equal(b.act('readyRecheck',id),true);assert.equal(b.r('state.trip.readinessPlan.tasks[0].destination'),'Jaipur')});
test('INT-047','positive','Cross-module lifecycle','Budget, priorities and readiness survive archive/reopen and refresh',()=>{const b=good();budget(b);cost(b);ready(b);readyTask(b);const before=b.saved();b.r("go('trip');startNewTrip()");assert.equal(b.r('state.trip.readinessPlan'),undefined);assert.deepEqual(b.saved().tripArchive[0].trip,before.trip);assert.deepEqual(b.saved().priorities,before.priorities);b.r('viewJourney(0);resumeJourney(0)');const c=boot(b.raw());c.recover();assert.deepEqual(c.saved().trip.budgetPlan,before.trip.budgetPlan);assert.deepEqual(c.saved().trip.readinessPlan,before.trip.readinessPlan);assert.deepEqual(c.saved().priorities,before.priorities)});
test('INT-048','negative','Storage','Failed quota commit rolls back state and bytes',()=>{const b=good();const prior=b.j('state');setup(b,{tripName:'QA failed change'});b.fail(true);noWrite(b,()=>assert.equal(b.r('savePlannerProfile()'),false));assert.deepEqual(b.j('state'),prior)});
test('INT-049','negative','Storage','Concurrent tab write blocks stale editor',()=>{const b=good();setup(b,{tripName:'QA stale change'});const other=copy(fixture());other.trip.name='Other tab';b.storage[K]=JSON.stringify(other);noWrite(b,()=>assert.equal(b.r('savePlannerProfile()'),false));assert.equal(b.saved().trip.name,'Other tab')});
test('INT-050','negative','Storage','Sample and temporary changes never leak into existing storage',()=>{const b=boot(),raw=b.raw();b.r('entryGuest()');setup(b,{tripName:'QA scratch'});assert.equal(b.r('savePlannerProfile()'),true);b.r("go('home');enterSample();go('trip')");ready(b);readyTask(b);b.r('exitSample();exitTemporary()');assert.equal(b.raw(),raw);assert.equal(b.r('entryPending'),true)});
for(const [n,title,mutate] of [[51,'Invalid JSON',()=>'{broken'],[52,'Unknown schema',o=>JSON.stringify({...o,schemaVersion:99})],[53,'Prototype-key injection',o=>JSON.stringify(o).replace(/^\{/,'{"__proto__":{"polluted":true},')],[54,'Malformed budget ledger',o=>JSON.stringify({...o,trip:{...o.trip,budgetPlan:{version:1,total:-5}}})],[55,'Dangling readiness assignment',o=>JSON.stringify({...o,trip:{...o.trip,readinessPlan:{version:1,places:[],roles:[],coordination:null,tasks:[{id:'x',kind:'group',label:'QA',phase:'before',roleId:'not-existing',done:false,template:'',destination:''}]}}})],[56,'Invalid priority due date',o=>JSON.stringify({...o,priorities:[{...o.priorities[0],dueDate:'2027-02-30'}]})],[57,'Oversized raw storage',()=> ' '.repeat(2000001)]])test('INT-'+String(n).padStart(3,'0'),'negative','Storage/security',title+' is quarantined and preserved',()=>{const raw=mutate(fixture()),b=boot(raw);b.recover();assert.equal(b.r('storageReadFailed'),true);noWrite(b,()=>{setup(b,{tripName:'QA forbidden overwrite'});assert.equal(b.r('savePlannerProfile()'),false)});assert.equal(b.raw(),raw)});
test('INT-058','positive','Privacy','Targeted readiness deletion leaves budget, priorities and other records',()=>{const b=good();budget(b);cost(b);ready(b);readyTask(b);const before=b.saved();delete before.trip.readinessPlan;b.r("go('privacy');eraseCategory('readiness')");assert.deepEqual(b.saved(),before)});
test('INT-059','negative','Privacy','Cancelled category deletion preserves data',()=>{const b=good();budget(b);ready(b);readyTask(b);b.r("go('privacy')");b.allow(false);noWrite(b,()=>b.r("eraseCategory('readiness');eraseCategory('budgets');eraseCategory('priorities')"))});
test('INT-060','negative','Security','Synthetic HTML in title, note and trip name is escaped; private note not shown on Home',()=>{const f=fixture();f.trip.name='<img src=x onerror=alert(1)>';f.priorities[0].title='<svg onload=alert(1)>';f.activities[0].title='<script>QA</script>';const b=boot(JSON.stringify(f));b.recover();assert.doesNotMatch(b.html,/<img src=x|QA private note/);b.r("go('priorities')");assert.match(b.html,/&lt;svg onload=alert\(1\)&gt;/);assert.doesNotMatch(b.html,/<svg onload=/);b.r("go('trip');jumpToDay(0)");assert.match(b.html,/&lt;script&gt;QA&lt;\/script&gt;/);assert.doesNotMatch(b.html,/<script>QA/);assert.equal(b.calls.length,0)});
test('INT-061','negative','Security','Unconfigured discovery is blocked without network calls',async()=>{const b=good();b.r("go('explore')");const result=await b.r("discoveryRequest({op:'regions',query:'Goa'},'regions')");assert.equal(result,false);assert.equal(b.calls.length,0)});
function inZone(zone,fn){const prev=process.env.TZ;try{process.env.TZ=zone;return fn()}finally{if(prev===undefined)delete process.env.TZ;else process.env.TZ=prev}}
test('INT-062','negative','Journey','Reject 15-day automatic itinerary generation across spring DST without changing storage',()=>inZone('America/New_York',()=>{const b=good();setup(b,{tripStartDate:'2027-03-08',tripEndDate:'2027-03-22'});assert.equal(b.r("dateRangeCount('2027-03-08','2027-03-22')"),15);noWrite(b,()=>b.r('generateItinerary()'));assert.ok(b.alerts.some(x=>/up to 14 days/.test(x)));}));
test('INT-063','positive','Journey','14-day generation across spring DST keeps all 14 dates and existing activity',()=>inZone('America/New_York',()=>{const b=good();setup(b,{tripStartDate:'2027-03-08',tripEndDate:'2027-03-21'});assert.equal(b.r("dateRangeCount('2027-03-08','2027-03-21')"),14);b.r('generateItinerary()');assert.ok(!b.alerts.some(x=>/up to 14 days/.test(x)));assert.equal(b.saved().trip.startDate,'2027-03-08');assert.equal(b.saved().trip.endDate,'2027-03-21');assert.equal(b.r('dateRange().length'),14);assert.ok(b.saved().activities.some(a=>a.id==='qa-hotel'));assert.ok(b.saved().activities.length>1);}));
test('INT-064','positive','Journey','Inclusive calendar counts invariant across timezones, leap day, spring/fall DST and year boundary',()=>{for(const z of ['Asia/Kolkata','America/New_York','Europe/London','Australia/Sydney','Pacific/Auckland','UTC'])inZone(z,()=>{const b=good();for(const [a,e,n] of [['2027-03-01','2027-04-01',32],['2027-10-25','2027-11-08',15],['2028-02-28','2028-03-01',3],['2027-12-31','2028-01-01',2],['2027-01-11','2027-01-11',1],['2027-10-01','2027-10-31',31]])assert.equal(b.r('dateRangeCount('+JSON.stringify(a)+','+JSON.stringify(e)+')'),n,z+' '+a+' '+e);});});
test('INT-065','negative','Storage','Old 32-day trip bytes remain exactly unchanged at recovery and viewing',()=>inZone('America/New_York',()=>{const f=fixture();f.trip.startDate='2027-03-01';f.trip.endDate='2027-04-01';const raw=JSON.stringify(f),b=boot(raw);b.recover();assert.equal(b.raw(),raw);assert.equal(b.r('state.trip.endDate'),'2027-04-01');b.r("go('trip')");assert.equal(b.raw(),raw);setup(b,{tripStartDate:'2027-03-01',tripEndDate:'2027-04-01'});noWrite(b,()=>assert.equal(b.r('savePlannerProfile()'),false));}));
/* PR-019: foreground cues are a projection, not changes to the travel record. */
const UI='travelCompanion.ui.v1';
function enableCues(b){b.r("go('privacy')");assert.equal(b.r("proactiveSet('enabled',true)"),true);}
function cueTypes(b,expr="proactiveRows()"){return b.j(expr).map(x=>x.category)}
test('INT-066','negative','Proactive / default and trust','Legacy and malformed consent default off; no cue before recovery',()=>{
 const b=boot();assert.deepEqual(cueTypes(b),[]);b.recover();assert.deepEqual(cueTypes(b),[]);
 for(const bad of [null,{}, {enabled:true},{enabled:'true',priorities:true,trip:true,readiness:true,budget:true},{enabled:true,priorities:true,trip:true,readiness:true,budget:true,extra:true}]){
  b.storage[UI]=JSON.stringify({proactive:bad});assert.deepEqual(cueTypes(b),[]);
 }
 assert.equal(b.r("proactiveSet('enabled',true)"),false);assert.equal(b.raw(),JSON.stringify(fixture()));
});
test('INT-067','positive','Proactive / preferences','Explicit opt-in and category changes persist only UI settings; ordinary stale UI saves preserve revocation',()=>{
 const b=good(),raw=b.raw();b.storage[UI]=JSON.stringify({theme:'dark',personalisationConsent:true,untouched:'legacy'});
 enableCues(b);assert.equal(JSON.parse(b.storage[UI]).untouched,'legacy');assert.equal(JSON.parse(b.storage[UI]).personalisationConsent,true);
 assert.ok(cueTypes(b).includes('priorities'));assert.equal(b.r("proactiveSet('priorities',false)"),true);assert.ok(!cueTypes(b).includes('priorities'));assert.equal(b.raw(),raw);
 const changed=JSON.parse(b.storage[UI]);changed.proactive.enabled=false;b.storage[UI]=JSON.stringify(changed);b.r('ui.proactive={...proactiveDefaults(),enabled:true};saveUi()');assert.equal(JSON.parse(b.storage[UI]).proactive.enabled,false);assert.equal(b.raw(),raw);
});
test('INT-068','positive','Proactive / commitments','Due and overdue counts respect dismissal, snooze, completion and archive; no private content',()=>{
 const b=good();enableCues(b);const raw=b.raw(),row=b.j("proactiveRows().find(r=>r.category==='priorities')");assert.match(row.detail,/1 visible reminder\(s\) · 1 overdue/);assert.doesNotMatch(JSON.stringify(row),/QA family call|QA private note/);
 b.r("priorityTodayContext().dismissed.set(state.priorities[0].id,priorityTodayKey(state.priorities[0],priorityOccurrence(state.priorities[0])))");assert.ok(!cueTypes(b).includes('priorities'));b.r('priorityTodayContext().dismissed.clear()');
 b.r("state.priorities[0].occurrences={completed:[],snooze:{dueDate:'2027-01-11',date:'2027-01-12',time:'09:00'}}");assert.ok(!cueTypes(b).includes('priorities'));
 b.r("state.priorities[0].recurrence='once';state.priorities[0].occurrences={completed:[{dueDate:'2027-01-11',dueTime:'09:00',completedAt:'2027-01-11T10:00:00.000Z'}],snooze:null}");assert.ok(!cueTypes(b).includes('priorities'));b.r("delete state.priorities[0].occurrences;state.priorities[0].archived=true");assert.ok(!cueTypes(b).includes('priorities'));assert.equal(b.raw(),raw);
});
test('INT-069','mixed','Proactive / trip dates','Seven-day boundaries, invalid ranges and explicit lifecycle prevent misleading trip cues',()=>{
 const b=good();enableCues(b);const raw=b.raw();
 assert.equal(b.r("proactivePhase(state.trip,'2027-01-03')"),'before');assert.equal(b.r("proactivePhase(state.trip,'2027-01-02')"),'');assert.equal(b.r("proactivePhase(state.trip,'2027-01-12')"),'during');assert.equal(b.r("proactivePhase(state.trip,'2027-01-19')"),'after');assert.equal(b.r("proactivePhase(state.trip,'2027-01-20')"),'');
 assert.equal(b.r("proactivePhase({...state.trip,endDate:'2027-02-30'},'2027-01-11')"),'');assert.equal(b.r("proactivePhase({...state.trip,lifecycle:'cancelled'},'2027-01-11')"),'');
 b.clock('2027-01-13T10:15:00');assert.match(b.j("proactiveRows().find(r=>r.category==='trip')").title,/Review your trip/);
 b.r("state.retrospectives.push({tripId:state.trip.id})");assert.ok(!cueTypes(b).includes('trip'));assert.equal(b.raw(),raw);
});
test('INT-070','positive','Proactive / budget','Recorded overspend, estimate overrun, reserve and unknown costs remain distinct',()=>{
 const b=good();budget(b);cost(b,{budgetEstimate:'45000',budgetPaid:'1000',budgetRefund:'0'});enableCues(b);const raw=b.raw(),title=()=>b.j("proactiveRows().find(r=>r.category==='budget')").title;
 assert.equal(title(),'Review projected budget overrun');
 b.r('state.trip.budgetPlan.entries[0].paid=4500000');assert.equal(title(),'Recorded spend exceeds budget');
 b.r('state.trip.budgetPlan.entries[0].paid=100000;state.trip.budgetPlan.entries[0].estimate=3900000');assert.equal(title(),'Review your reserve');
 b.r('state.trip.budgetPlan.entries[0].estimate=null');assert.equal(title(),'Review incomplete budget');assert.equal(b.raw(),raw);
});
test('INT-071','positive','Proactive / readiness','Only applicable phases and stale destination checks are counted; no preparation task marked done',()=>{
 const b=good();ready(b);readyTask(b,'QA before','before');readyTask(b,'QA during','during');readyTask(b,'QA after','after');enableCues(b);const raw=b.raw(),detail=()=>b.j("proactiveRows().find(r=>r.category==='readiness')").detail;
 assert.match(detail(),/^2 applicable/);b.clock('2027-01-08T10:15:00');assert.match(detail(),/^1 applicable/);b.clock('2027-01-13T10:15:00');assert.match(detail(),/^1 applicable/);
 b.clock('2027-01-20T10:15:00');assert.ok(!cueTypes(b).includes('readiness'));assert.equal(b.raw(),raw);
});
test('INT-072','positive','Proactive / governance','Hide cues for today, restore, refresh at date rollover; Today filters respected',()=>{
 const b=good();enableCues(b);b.r("go('today')");const raw=b.raw(),meta=b.storage[UI];assert.ok(cueTypes(b,"proactiveRows(new Date(),'today')").includes('priorities'));
 b.r("uxAgendaFilter='travel'");assert.ok(!cueTypes(b,"proactiveRows(new Date(),'today')").includes('priorities'));
 b.r("uxAgendaFilter='personal'");assert.deepEqual(cueTypes(b,"proactiveRows(new Date(),'today')"),['priorities']);assert.equal(b.act('proactivePause'),true);assert.deepEqual(cueTypes(b),[]);assert.equal(b.act('proactiveResume'),true);
 assert.equal(b.act('proactivePause'),true);b.clock('2027-01-12T10:15:00');assert.ok(cueTypes(b).includes('priorities'));assert.equal(b.raw(),raw);assert.equal(b.storage[UI],meta);
});
test('INT-073','negative','Proactive / isolation','Sample and temporary opt-ins never modify real data or real cue preferences',()=>{
 const b=good();enableCues(b);const raw=b.raw(),meta=b.storage[UI];b.r("go('home');enterSample()");assert.equal(b.r('proactiveOptions().enabled'),false);b.r("go('privacy')");assert.equal(b.r("proactiveSet('enabled',true)"),true);b.r('exitSample()');assert.equal(b.r('proactiveOptions().enabled'),true);assert.equal(b.raw(),raw);assert.equal(JSON.parse(b.storage[UI]).proactive.enabled,true);
 b.r("go('privacy');enterTemporary()");assert.equal(b.r('proactiveOptions().enabled'),false);b.r("go('privacy')");assert.equal(b.r("proactiveSet('enabled',true)"),true);b.r('exitTemporary()');assert.equal(b.raw(),raw);assert.deepEqual(JSON.parse(b.storage[UI]).proactive,JSON.parse(meta).proactive);
});
test('INT-074','negative','Proactive / failure protection','Quota, malformed preference metadata, stale records and forged edits fail closed',()=>{
 const b=good();b.r("go('privacy')");const raw=b.raw();b.storage[UI]='{invalid';assert.equal(b.r("proactiveSet('enabled',true)"),false);assert.equal(b.storage[UI],'{invalid');assert.deepEqual(cueTypes(b),[]);
 delete b.storage[UI];b.fail(true);assert.equal(b.r("proactiveSet('enabled',true)"),false);assert.deepEqual(cueTypes(b),[]);b.fail(false);assert.equal(b.r("proactiveSet('enabled',true)"),true);assert.equal(b.r("proactiveSet('__proto__',true)"),false);assert.equal(b.r("proactiveSet('enabled','true')"),false);
 b.storage[K]=JSON.stringify({...fixture(),trip:{...fixture().trip,name:'Other tab'}});const changed=b.raw();assert.notEqual(changed,raw);assert.deepEqual(cueTypes(b),[]);assert.equal(b.r("proactiveSet('enabled',false)"),false);assert.equal(b.raw(),changed);
});
test('INT-075','negative','Proactive / workspace boundaries','Account, corrupt data, and unavailable workspace do not produce cues',()=>{
 const b=good();enableCues(b);b.r('globalThis.tcAccount={active:()=>true,busy:()=>false}');assert.deepEqual(cueTypes(b),[]);assert.equal(b.r("proactiveSet('enabled',false)"),false);
 const c=boot('{corrupt-record');c.recover();assert.deepEqual(cueTypes(c),[]);assert.equal(c.raw(),'{corrupt-record');
});

test('INT-076','positive','Proactive / overlap','Future opted-in entered-time overlap is surfaced; non-opted-in, snoozed and dismissed occurrences are not',()=>{
 const b=good();enableCues(b);const raw=b.raw();b.r("state.priorities[0].dueDate='2027-01-12';state.priorities[0].recurrence='once';state.priorities[0].dueTime='10:30';state.activities[0].dayDate='2027-01-12'");
 assert.match(b.j("proactiveRows().find(r=>r.category==='priorities')").title,/possible priority overlap/);
 b.r("state.priorities[0].travelRelevant=false");assert.ok(!cueTypes(b).includes('priorities'));b.r("state.priorities[0].travelRelevant=true;state.priorities[0].occurrences={completed:[],snooze:{dueDate:'2027-01-12',date:'2027-01-13',time:'09:00'}}");assert.ok(!cueTypes(b).includes('priorities'));
 b.r("delete state.priorities[0].occurrences");b.clock('2027-01-12T10:45:00');assert.ok(cueTypes(b).includes('priorities'));b.r("priorityTodayContext().dismissed.set(state.priorities[0].id,priorityTodayKey(state.priorities[0],priorityOccurrence(state.priorities[0])))");assert.ok(!cueTypes(b).includes('priorities'));assert.equal(b.raw(),raw);
});
test('INT-077','negative','Proactive / dispatch','Forged or unavailable cue actions cannot navigate to an unselected category or modify records',()=>{
 const b=good(),raw=b.raw();assert.equal(b.act('proactiveOpen','budget'),false);assert.equal(b.act('proactivePause'),false);enableCues(b);assert.equal(b.act('proactiveOpen','priorities'),false);b.r("go('home')");assert.equal(b.act('proactiveOpen','__proto__'),false);assert.equal(b.act('proactiveOpen','budget'),false);assert.equal(b.act('proactiveOpen','priorities','extra'),false);assert.equal(b.act('proactiveOpen','priorities'),true);assert.equal(b.r('current'),'priorities');assert.equal(b.raw(),raw);
});

/* PR-021B: shared decision context and accurate entered-cost/chronology answers. */
test('INT-078','positive','Companion / budget','Ask uses allocation, net payments, forecast, reserve and unknowns; no writes',()=>{
 const b=good();budget(b);cost(b,{budgetEstimate:'42000',budgetPaid:'5000',budgetRefund:'0'});
 const raw=b.raw(),writes=b.writes.length,a=b.r("assistantResponse('How much budget do I have left?')");
 for(const term of [/Saved allocation: INR\s*40,000\.00/,/Recorded net spend: INR\s*5,000\.00/,/Recorded balance: INR\s*35,000\.00 remaining/,/Known estimated forecast.*INR\s*42,000\.00/,/Projected balance: INR\s*2,000\.00 over allocation/,/Reserve-adjusted projected balance: INR\s*4,000\.00 over reserve-adjusted allowance/,/1 unknown forecast cost/,/Alternative prices and savings are unknown/])assert.match(a,term);
 assert.equal(b.raw(),raw);assert.equal(b.writes.length,writes);assert.equal(b.calls.length,0);
});
test('INT-079','positive','Companion / Plan B','Cost concern uses same ledger; generated options are not priced and preview is read-only',()=>{
 const b=good();budget(b);cost(b,{budgetEstimate:'42000',budgetPaid:'5000',budgetRefund:'0'});
 const raw=b.raw();b.r("go('help');openPlanB();setPlanBField('reason','budget')");
 assert.match(b.html,/Recorded net spend: INR\s*5,000\.00/);assert.match(b.html,/Alternative prices and savings are unknown/);assert.doesNotMatch(b.html,/No live prices or trip expense totals are available/);assert.equal(b.raw(),raw);
});
test('INT-080','negative','Companion / budget','Missing or stale ledger does not imply zero cost or expose stale numbers',()=>{
 const b=good();assert.match(b.r("assistantResponse('budget left')"),/no budget has been entered/);
 budget(b);const raw=b.raw();b.storage[K]=JSON.stringify({...b.saved(),trip:{...b.saved().trip,name:'Newer trip'}});
 const changed=b.raw();assert.notEqual(changed,raw);assert.match(b.r("assistantResponse('budget left')"),/unavailable/);assert.equal(b.raw(),changed);
});
test('INT-081','positive','Companion / chronology','Future dated items sort by date and time, elapsed or untimed items cannot be upcoming',()=>{
 const b=good(),raw=b.raw();b.r(`state.activities.push(
 {id:'future',title:'Future early',status:'Planned',dayDate:'2027-01-12',startTime:'08:00'},
 {id:'today',title:'Today lunch',status:'Planned',dayDate:'2027-01-11',startTime:'12:00'},
 {id:'elapsed',title:'Earlier today',status:'Planned',dayDate:'2027-01-11',startTime:'09:00'},
 {id:'untimed',title:'No time',status:'Planned',dayDate:'2027-01-12',startTime:''},
 {id:'unassigned',title:'No date',status:'Planned',dayDate:'',startTime:'07:00'},
 {id:'done',title:'Already done',status:'Completed',dayDate:'2027-01-12',startTime:'06:00'})`);
 const m=b.j('companionChronology()');assert.deepEqual(m.upcoming.map(a=>a.id),['today','future']);assert.deepEqual(m.elapsed.map(a=>a.id),['qa-hotel','elapsed']);assert.equal(m.untimed.length,1);assert.equal(m.unassigned.length,1);
 const a=b.r("assistantResponse('Review my itinerary')");assert.match(a,/Today lunch.*2027-01-11 at 12:00/);assert.match(a,/2 elapsed planned item/);assert.doesNotMatch(a,/Hotel check-in/);
 b.clock('2027-01-13T10:15:00');b.r("go('home')");assert.doesNotMatch(b.html,/Coming up in your plan/);assert.equal(b.j('companionChronology().upcoming').length,0);assert.equal(b.raw(),raw);
});
test('INT-082','negative','Companion / chronology','Cancelled, postponed, completed, no-date and invalid date trips do not get upcoming guidance',()=>{
 const b=good(),raw=b.raw();b.clock('2027-01-09T10:15:00');assert.equal(b.j('companionChronology().upcoming').length,1);
 for(const status of ['cancelled','postponed','completed']){b.r('state.trip.lifecycle='+JSON.stringify(status));assert.equal(b.j('companionChronology().upcoming').length,0);assert.doesNotMatch(b.r("assistantResponse('Review my itinerary')"),/One upcoming item/)}
 b.r("delete state.trip.lifecycle;state.trip.startDate='2027-02-30'");assert.equal(b.j('companionChronology().upcoming').length,0);b.r("state.trip.startDate=''");assert.equal(b.j('companionChronology().upcoming').length,0);assert.equal(b.raw(),raw);
});
test('INT-083','positive','Companion / ranked focus','Rank highest relevant action; suppress snoozed and dismissed personal priorities; no personal notes or record changes',()=>{
 const b=good();budget(b);cost(b,{budgetEstimate:'42000',budgetPaid:'5000',budgetRefund:'0'});const raw=b.raw();
 assert.equal(b.r("companionNextAction(new Date(),true,'focus').source"),'priorities');assert.equal(b.r("companionNextAction(new Date(),true,'focus').action"),'go');
 assert.doesNotMatch(b.r('companionFocusAnswer()'),/QA family call|QA private note/);
 b.r("priorityTodayContext().dismissed.set(state.priorities[0].id,priorityTodayKey(state.priorities[0],priorityOccurrence(state.priorities[0])))");
 b.r("state.activities[0].status='Completed'");assert.equal(b.r("companionNextAction(new Date(),true,'focus').source"),'budget');assert.match(b.r('companionFocusAnswer()'),/^Review projected budget overrun/);
 b.r("priorityTodayContext().dismissed.clear();state.priorities[0].occurrences={completed:[],snooze:{dueDate:'2027-01-11',date:'2027-01-12',time:'09:00'}}");assert.equal(b.r("companionNextAction(new Date(),true,'focus').source"),'budget');assert.equal(b.raw(),raw);
});
test('INT-084','negative','Companion / opt-in','Automatic cues default off; direct request respects disabled categories and session pause',()=>{
 const b=good();budget(b);cost(b,{budgetEstimate:'42000',budgetPaid:'5000',budgetRefund:'0'});const raw=b.raw();
 assert.equal(b.r('companionNextAction()'),null);enableCues(b);b.r("proactiveSet('priorities',false);proactiveSet('trip',false)");assert.equal(b.r("companionNextAction(new Date(),true,'focus').source"),'budget');
 b.r("proactiveSet('budget',false)");assert.equal(b.r("companionNextAction(new Date(),true,'focus').source"),'readiness');assert.match(b.r('companionFocusAnswer()'),/No readiness checklist is set up/);
 b.r("proactivePauseDay=dateKey(new Date())");assert.equal(b.r("companionNextAction(new Date(),true,'focus')"),null);assert.equal(b.raw(),raw);
});
test('INT-085','negative','Companion / isolation','Entry and corrupt or stale saved records cannot produce ranked trip cues',()=>{
 const b=boot();assert.equal(b.r("companionNextAction(new Date(),true,'focus')"),null);b.recover();const raw=b.raw();b.storage[K]=JSON.stringify({...b.saved(),trip:{...b.saved().trip,name:'Other tab'}});assert.notEqual(b.raw(),raw);assert.equal(b.r("companionNextAction(new Date(),true,'focus')"),null);
 const c=boot('{corrupt');c.recover();assert.equal(c.r("companionNextAction(new Date(),true,'focus')"),null);assert.equal(c.raw(),'{corrupt');
});
test('INT-086','positive','Companion / comparable quote','Only a valid entered comparable quote is acknowledged; candidate price still unknown',()=>{
 const b=good();budget(b);cost(b,{budgetEstimate:'42000',budgetPaid:'5000',budgetRefund:'0'});const raw=b.raw();
 b.r("state.trip.budgetPlan.entries[0].basis={party:2,rooms:1,nights:2};state.trip.budgetPlan.options=[{id:'quote',entryId:state.trip.budgetPlan.entries[0].id,label:'Entered quote',amount:3000000,basis:{party:2,rooms:1,nights:2},anchor:''}]");
 assert.match(b.r('companionBudgetText()'),/1 comparable user-entered quote/);assert.match(b.r('companionBudgetText()'),/not live prices or quotes for generated Plan B ideas/);
 b.r('state.trip.budgetPlan.options[0].basis.party=3');assert.doesNotMatch(b.r('companionBudgetText()'),/comparable user-entered quote/);assert.equal(b.raw(),raw);
});


/* PR-021C: read-only layout projections and canonical date labels. */
test('INT-087','positive','Simplified Home / Today','Highest opted-in cue is first; other cues remain disclosed; next activity precedes agenda',()=>{
 const b=good();budget(b);cost(b,{budgetEstimate:'42000',budgetPaid:'5000',budgetRefund:'0'});enableCues(b);
 b.r("state.activities.push({id:'qa-next',title:'QA lunch',status:'Planned',dayDate:'2027-01-11',startTime:'12:00',durationMinutes:60,category:'food'})");
 // Simulated view fixture is read-only; record baseline remains unchanged.
 const raw=b.raw(),writes=b.writes.length;
 b.r("go('home')");assert.ok(b.html.indexOf('class="card journey-focus"')<b.html.indexOf('class="journey-context"'));assert.ok(b.html.indexOf('class="today-home-next"')<b.html.indexOf('class="panel trip-hero guided-hero journey-hero"'),'Active day action must precede trip hero');assert.match(b.html,/Resume my trip/);assert.match(b.html,/Review overdue commitments/);assert.match(b.html,/Other reminders/);assert.match(b.html,/QA lunch/);
 b.r("openToday()");assert.ok(b.html.indexOf('class="card today-next"')<b.html.indexOf('Daily agenda</h3>'));assert.match(b.html,/Today at a glance &amp; progress/);assert.doesNotMatch(b.html,/QA private note/);
 assert.equal(b.raw(),raw);assert.equal(b.writes.length,writes);assert.equal(b.calls.length,0);
});
test('INT-088','positive','Simplified trip setup','Essential fields and PDF import precede budget/readiness; optional actions retained and read-only',()=>{
 const b=boot(null);b.r('entryGuest();setupTrip()');
 const html=b.html,h=html.indexOf('Import itinerary (PDF)'),n=html.indexOf('id="tripName"'),budget=html.indexOf('Trip budget'),ready=html.indexOf('Trip readiness');
 assert.ok(h>=0&&n>h&&budget>n&&ready>n);assert.match(html,/data-action="savePlannerProfile"/);assert.match(html,/data-action="budgetOpen"/);assert.match(html,/data-action="readyOpen"/);assert.equal(b.raw(),undefined);assert.equal(b.calls.length,0);
});
test('INT-089','positive','Budget presentation','One consolidated budget summary, expandable category and reconciliation information, same monetary model',()=>{
 const b=good();budget(b);cost(b,{budgetEstimate:'42000',budgetPaid:'5000',budgetRefund:'0'});const raw=b.raw(),writes=b.writes.length,model=b.j('budgetModel(state.trip,state.activities)');
 b.r("go('budget')");assert.equal((b.html.match(/>Total budget</g)||[]).length,1);assert.equal((b.html.match(/>Recorded spend</g)||[]).length,1);
 assert.match(b.html,/Known remaining estimate/);assert.match(b.html,/Provisional projected left after reserve/);assert.match(b.html,/Forecast calculation &amp; unsettled records/);assert.match(b.html,/Cost breakdown by category/);assert.match(b.html,/Budget review &amp; reconciliation/);assert.match(b.html,/Forecast is incomplete/);
 assert.equal(model.spent,500000);assert.equal(model.projected,4200000);assert.equal(model.available,-400000);assert.equal(b.raw(),raw);assert.equal(b.writes.length,writes);assert.equal(b.calls.length,0);
});
test('INT-090','negative','Canonical date labels','Canonical dates override stale display strings; invalid or partial dates are not presented as valid; no migration',()=>{
 const b=good(),raw=b.raw(),writes=b.writes.length;
 assert.match(b.r('tripDisplayDates(state.trip)'),/Jan|January/);b.r("state.trip.dates='Old misleading label';go('home')");assert.doesNotMatch(b.html,/Old misleading label|Dates not set/);
 b.r("go('trip')");assert.doesNotMatch(b.html,/Old misleading label/);assert.equal(b.r("tripDisplayDates({startDate:'2027-02-30',endDate:'2027-03-02',dates:'Stale'})"),'Dates need review');assert.equal(b.r("tripDisplayDates({startDate:'2027-01-10',dates:'Stale'})"),'Dates need review');assert.equal(b.r("tripDisplayDates({dates:'Legacy trip dates'})"),'Legacy trip dates');assert.equal(b.raw(),raw);assert.equal(b.writes.length,writes);
});
test('INT-091','negative','Explicit lifecycle / review','Inactive trip does not offer next activity as current; review details disclosed without deleting existing controls',()=>{
 const b=good(),raw=b.raw();b.r("state.trip.lifecycle='cancelled';go('home')");assert.match(b.html,/Cancelled/);assert.doesNotMatch(b.html,/What’s happening today\?|Travelling now/);
 b.r('openToday()');assert.match(b.html,/This trip is cancelled/);assert.doesNotMatch(b.html,/class="card today-next"/);
 b.r("go('review')");assert.match(b.html,/Trip summary, budget reconciliation &amp; readiness/);assert.match(b.html,/id="retroTrip"/);assert.match(b.html,/Save trip review/);assert.equal(b.raw(),raw);
});

/* PR-021D: amount parsing, category accounting, quote exclusion and atomic import. */
const pdfCost=(label,category,amount,currency='INR',extra={})=>({keep:true,label,sourceLabel:label,category,amount,currency,page:2,...extra});
const pdfBudget=(extra={})=>({enabled:true,mode:'items',currency:'INR',quote:{currency:'INR',amount:'300'},sourceQuote:{currency:'INR',amount:'300'},allocation:'300',ack:false,costs:[pdfCost('Hotel','stay','100.10'),pdfCost('Flight','transport','199.90')],...extra});
const pdfTrip=(extra={})=>({name:'QA PDF trip',destination:'QA Island',start:'2027-03-10',end:'2027-03-12',travellers:'3',type:'family',stay:'QA Hotel',arrival:'QA Airport',arrivalType:'airport',fingerprint:'a'.repeat(64),items:[],budget:pdfBudget(),...extra});
test('INT-092','positive','PDF / budget','Exact minor-unit category sum and no package double counting',()=>{const b=good(),raw=b.raw(),v=pdfBudget();const x=b.j('pdfBudgetCalculation('+JSON.stringify(v)+')');assert.equal(x.sum,30000);assert.equal(x.categories.stay,10010);assert.equal(x.categories.transport,19990);assert.equal(x.entries.length,2);assert.equal(x.mismatch,false);assert.equal(b.raw(),raw)});
test('INT-093','positive','PDF / budget','Package-only estimate is miscellaneous; component entries ignored',()=>{const b=good(),v=pdfBudget({mode:'package'}),x=b.j('pdfBudgetCalculation('+JSON.stringify(v)+')');assert.equal(x.sum,30000);assert.equal(x.categories.misc,30000);assert.equal(x.entries.length,1);assert.equal(x.categories.stay,0)});
test('INT-094','negative','PDF / budget','Reject duplicate labels, original conflicting labels and mixed currency',()=>{const b=good(),raw=b.raw();for(const costs of [[pdfCost('Hotel','stay','100'),pdfCost('hotel','misc','200')],[pdfCost('Hotel','stay','100'),pdfCost('Renamed','stay','200','INR',{sourceLabel:'Hotel'})],[pdfCost('Hotel','stay','100'),pdfCost('Flight','transport','200','USD')]])assert.ok(b.j('pdfBudgetCalculation('+JSON.stringify(pdfBudget({costs}))+')').error);assert.equal(b.raw(),raw)});
test('INT-095','negative','PDF / budget','Reject invalid amounts, labels, categories, source page, overflows and per-currency precision',()=>{const b=good(),raw=b.raw();for(const row of [pdfCost('A','stay','-1'),pdfCost('A','stay','0'),pdfCost('A','stay','12.345'),pdfCost('A','bad','10'),pdfCost('','stay','10'),pdfCost('A','stay','10000000001'),pdfCost('A','stay','10','INR',{page:33})])assert.ok(b.j('pdfBudgetCalculation('+JSON.stringify(pdfBudget({costs:[row]}))+')').error);assert.ok(b.j('pdfBudgetCalculation('+JSON.stringify(pdfBudget({currency:'JPY',costs:[pdfCost('A','stay','1.50','JPY')]}))+')').error);assert.equal(b.raw(),raw)});
test('INT-096','negative','PDF / reconciliation','Mismatch requires acknowledgement; selected sum stays independent of allocation',()=>{const b=good(),raw=b.raw(),v=pdfTrip({budget:pdfBudget({allocation:'400',costs:[pdfCost('A','stay','99.99')]})});assert.match(b.j('pdfImportNormalize('+JSON.stringify(v)+')').error,/Review the difference/);v.budget.ack=true;const next=b.j('pdfImportNormalize('+JSON.stringify(v)+')');assert.equal(next.trip.budgetPlan.total,40000);assert.equal(next.trip.budgetPlan.entries[0].estimate,9999);assert.equal(b.raw(),raw)});
test('INT-097','positive','PDF / validation','Editable category, estimated not paid, optional row excluded, fingerprint and journey anchors validated',()=>{const b=good(),raw=b.raw(),v=pdfTrip({budget:pdfBudget({costs:[pdfCost('Hotel','misc','100.10'),pdfCost('Flight','transport','199.90'),pdfCost('Optional','food','10','INR',{keep:false})]})}),x=b.j('pdfImportNormalize('+JSON.stringify(v)+')');assert.equal(x.trip.budgetPlan.entries.length,2);assert.equal(x.trip.budgetPlan.entries[0].category,'misc');assert.equal(x.trip.budgetPlan.entries[0].paid,null);assert.equal(x.trip.budgetPlan.entries[0].status,'open');assert.equal(x.trip.journeyContext.arrivalName,'QA Airport');assert.equal(x.trip.pdfImportFingerprint,'a'.repeat(64));assert.equal(b.r('validateTripShape('+JSON.stringify(x.trip)+')'),true);assert.equal(b.raw(),raw)});
test('INT-098','negative','PDF / privacy','Budget opt out creates no ledger; invalid fingerprint does not pass validation',()=>{const b=good(),v=pdfTrip({budget:{enabled:false}});const x=b.j('pdfImportNormalize('+JSON.stringify(v)+')');assert.equal(x.trip.budgetPlan,undefined);assert.equal(b.r('validateTripShape('+JSON.stringify({...x.trip,pdfImportFingerprint:'malformed'})+')'),false);assert.ok(b.j('pdfImportNormalize('+JSON.stringify({...v,fingerprint:'malformed'})+')').error)});
test('INT-099','positive','PDF / preview','Selected totals recalculate until allocation is manually edited; previews write nothing',()=>{const b=good(),raw=b.raw();b.r("pdfImportDraft={result:{quote:{currency:'INR',amount:'300'},costs:[{label:'Hotel',category:'stay',currency:'INR',amount:'100',page:2},{label:'Flight',category:'transport',currency:'INR',amount:'200',page:2}]},manualAllocation:false}");b.put({pdfIncludeQuote:true,pdfBudgetMode:'items',pdfCurrency:'INR','pdfCostKeep-0':true,'pdfCostKeep-1':true,'pdfCostLabel-0':'Hotel','pdfCostLabel-1':'Flight','pdfCostCategory-0':'stay','pdfCostCategory-1':'transport','pdfCostAmount-0':'100','pdfCostAmount-1':'200'});b.r('pdfBudgetUpdate()');assert.equal(b.r("document.getElementById('pdfBudgetTotal').value"),'300.00');b.put({'pdfCostAmount-0':'150'});b.r("pdfBudgetUpdate({id:'pdfCostAmount-0'})");assert.equal(b.r("document.getElementById('pdfBudgetTotal').value"),'350.00');b.put({pdfBudgetTotal:'500'});b.r("pdfBudgetUpdate({id:'pdfBudgetTotal'})");b.put({'pdfCostAmount-1':'250'});b.r("pdfBudgetUpdate({id:'pdfCostAmount-1'})");assert.equal(b.r("document.getElementById('pdfBudgetTotal').value"),'500');assert.equal(b.raw(),raw);assert.equal(b.calls.length,0)});
test('INT-100','negative','PDF / duplicates','Same PDF digest blocks re-import with edited dates or destination, without writes',()=>{const f=fixture();f.tripArchive=[{trip:{...f.trip,id:'older',pdfImportFingerprint:'a'.repeat(64)},activities:[],archivedAt:'2027-01-11T10:00:00.000Z'}];const b=boot(JSON.stringify(f));b.recover();const raw=b.raw();b.r("current='trip';tripView='settings';tripSettingsTab='details';pdfImportDraft={snapshot:JSON.stringify(state),result:{fingerprint:'"+'a'.repeat(64)+"',items:[]}}");b.put({pdfTripName:'Different trip',pdfDestination:'Different island',pdfStart:'2027-03-10',pdfEnd:'2027-03-12',pdfTravellerCount:'3',pdfTravellerType:'family'});assert.equal(b.r('pdfImportCreate()'),false);assert.match(b.r("document.getElementById('pdfImportError').textContent"),/already been imported/);assert.equal(b.raw(),raw)});

/* PR-023A.1: application integration with local HTTP mock; no external network. */
async function mockApp(fn){
 const {startMockPreview}=await import('../../tools/run-mappls-mock.mjs');
 const time=Date.parse('2027-01-11T04:45:00Z'),preview=await startMockPreview({clock:()=>time}),requests=[];
 try{
  const b=boot(JSON.stringify(fixture()),{AbortController,AbortSignal,TextDecoder,setTimeout,clearTimeout,location:{origin:preview.origin},fetch:async(url,opts)=>{
   assert.equal(new URL(url).origin,preview.origin);requests.push({path:new URL(url).pathname,body:JSON.parse(opts.body),auth:opts.headers.Authorization});assert.equal(opts.cache,'no-store');assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');assert.equal(opts.referrerPolicy,'no-referrer');
   return fetch(url,{...opts,headers:{...opts.headers,Origin:preview.origin}});
  }});
  b.clock('2027-01-11T04:45:00Z');b.recover();b.r("document.documentElement.dataset.discoveryOrigin='';document.documentElement.dataset.discoveryMock='local';go('explore');exploreRegion='auto'");
  b.put({discoveryInvite:preview.issueInvite()});
  await fn(b,requests,preview);
 }finally{await preview.close();}
}
test('INT-101','negative','Mock / dormant config','Public mode and forged non-loopback marker cannot invoke mock network',()=>{
 const b=good(),raw=b.raw();b.r("go('explore');document.documentElement.dataset.discoveryOrigin='';document.documentElement.dataset.discoveryMock='local';globalThis.location={origin:'https://published.example'}");
 assert.equal(b.r('discoveryOrigin()'),'');assert.equal(b.r('discoveryAllowed()'),false);assert.equal(b.calls.length,0);assert.equal(b.raw(),raw);
});
test('INT-102','positive','Mock / references','Legacy and versioned provider references preserve archive and saved bytes without conversion',()=>{
 const f=fixture(),ref=(provider,id)=>({version:1,provider,id});f.trip.locationContext={provider:'google-maps',destination:'Goa',regionId:'old_region'};
 f.activities[0].discoveryPlaceId='old_id';const newTrip={...f.trip,id:'archived',discoveryLocationRefs:{version:1,destination:'Goa',region:ref('mappls','region_id'),arrival:ref('mappls','arrival_id'),arrivalType:'airport'}};delete newTrip.locationContext;
 f.tripArchive=[{trip:newTrip,activities:[{...f.activities[0],discoveryPlaceId:undefined,discoveryPlaceRef:ref('mappls','old_id')}],archivedAt:'2027-01-11T10:00:00Z'}];
 const raw=JSON.stringify(f),b=boot(raw);b.recover();assert.equal(b.raw(),raw);assert.equal(b.r('storageReadFailed'),false);
 assert.deepEqual(b.j('discoveryPlaceReference(state.activities[0])'),ref('google-maps','old_id'));assert.deepEqual(b.j('discoveryPlaceReference(state.tripArchive[0].activities[0])'),ref('mappls','old_id'));
 assert.deepEqual(b.j('discoveryLocationReferences(state.trip)'),{version:1,destination:'Goa',region:ref('google-maps','old_region')});assert.deepEqual(b.j('discoveryLocationReferences(state.tripArchive[0].trip)'),newTrip.discoveryLocationRefs);
 assert.equal(b.r('validateStateShape(JSON.parse('+JSON.stringify(raw)+'))'),true);assert.equal(b.raw(),raw);
});
test('INT-103','negative','Mock / references','Reject mock IDs, mixed or unknown provider references, extra fields and ambiguous dual representations',()=>{
 const b=good(),raw=b.raw(),ref={version:1,provider:'mappls',id:'real_format_placeholder'};
 for(const v of [{...ref,provider:'mappls-mock'},{...ref,id:'mock_place_goa_food_1'},{...ref,version:2},{...ref,name:'hidden field'},{...ref,id:'https://invalid.example'}])assert.equal(b.r('validProviderReference('+JSON.stringify(v)+')'),false);
 assert.equal(b.r('validDiscoveryLocationRefs('+JSON.stringify({version:1,destination:'Goa',region:ref,accommodation:{...ref,provider:'google-maps'}})+')'),false);
 assert.equal(b.r('validateActivityShape('+JSON.stringify({...fixture().activities[0],discoveryPlaceId:'legacy',discoveryPlaceRef:ref})+')'),false);
 assert.equal(b.raw(),raw);
});
test('INT-104','positive','Mock / search','Explicit opt-in, region, category and details through loopback HTTP; no mock records or external calls',async()=>mockApp(async(b,requests)=>{
 const raw=b.raw();assert.equal(requests.length,0);assert.match(b.r('discoveryContent()'),/LOCAL MOCK PREVIEW/);
 assert.equal(await b.r("discoveryRequest({op:'regions',query:'Goa'},'regions')"),true);assert.equal(b.r("discoverySelectRegion('mock_region_goa')"),true);
 const topic=b.r('discoveryTopic()');assert.equal(await b.r("discoveryRequest({op:'places',regionId:'mock_region_goa',topic:discoveryTopic(),query:''},'places')"),true);
 const id=b.r('discovery.items[0].id');assert.match(b.r('discoveryContent()'),/Synthetic location results/);
 assert.equal(b.r('discoveryCanUse()'),false);assert.equal(b.r('discoverySaveRegion()'),false);assert.equal(b.r('discoverySaveAnchor('+JSON.stringify(id)+')'),false);assert.equal(b.r('discoveryPlanVisit('+JSON.stringify(id)+')'),false);
 assert.equal(await b.r("discoveryRequest({op:'details',id:"+JSON.stringify(id)+"},'details')"),true);assert.equal(b.r('discovery.items.length'),1);assert.equal(b.raw(),raw);
 assert.deepEqual(requests.slice(1).map(x=>x.body),[{op:'regions',query:'Goa'},{op:'places',regionId:'mock_region_goa',topic,query:''},{op:'details',id}]);assert.deepEqual(requests.map(x=>x.path),['/v1/mock/session','/v1/discovery','/v1/discovery','/v1/discovery']);assert.equal(requests[0].auth,undefined);
 assert.ok(requests.slice(1).every(x=>/^Bearer [a-f0-9]{64}$/.test(x.auth)));assert.equal(b.r('discovery.code'),'');assert.doesNotMatch(b.raw()+JSON.stringify(b.storage),/mock_region|mock_place/i);
}));
test('INT-105','negative','Mock / consent','Declining local preview, extra fields, different region and private destination make zero requests',async()=>mockApp(async(b,requests)=>{
 const raw=b.raw();b.allow(false);assert.equal(await b.r("discoveryRequest({op:'regions',query:'Goa'},'regions')"),false);assert.equal(requests.length,0);b.allow(true);
 for(const exp of ["discoveryRequest({op:'regions',query:'Pune'},'regions')","discoveryRequest({op:'regions',query:'Goa',trip:'secret'},'regions')","discoveryRequest({op:'details',id:'old_id'},'details')","discoveryRequest({op:'places',regionId:'mock_region_goa',topic:'food',query:''},'places')"])assert.equal(await b.r(exp),false);assert.equal(requests.length,0);assert.equal(b.raw(),raw);
}));
test('INT-106','negative','Mock / response','Malformed, stale, foreign-provider, wrong-scope and duplicate responses rejected',()=>{
 const b=good(),body={op:'places',regionId:'mock_region_goa',topic:'food',query:''},item={id:'mock_place_goa_food_1',name:'<img src=x onerror=alert(1)>',address:'',status:'UNKNOWN'},res={schemaVersion:1,provider:'mappls-mock',attribution:'Synthetic test data — not Mappls results',checkedAt:b.r('new Date().toISOString()'),items:[item]},expr=x=>'discoveryMockResponse('+JSON.stringify(x)+','+JSON.stringify(body)+')';
 assert.equal(b.j(expr(res)).items.length,1);
 for(const x of [{...res,provider:'Mappls'},{...res,attribution:'Mappls'},{...res,checkedAt:'2026-01-01T00:00:00Z'},{...res,items:[item,item]},{...res,items:[{...item,id:'mock_place_pune_food_1'}]},{...res,items:[{...item,id:'mock_place_goa_stay_1'}]},{...res,items:[{...item,status:'OPERATIONAL'}]},{...res,items:[{...item,price:200}]}])assert.throws(()=>b.r(expr(x)));
 b.r("globalThis.location={origin:'http://127.0.0.1:1234'};document.documentElement.dataset.discoveryOrigin='';document.documentElement.dataset.discoveryMock='local';go('explore');discovery.scope=discoveryScope();discovery.items="+JSON.stringify([item])+";discovery.kind='places'");
 assert.match(b.r('discoveryMockContent()'),/&lt;img src=x onerror=alert\(1\)&gt;/);assert.doesNotMatch(b.r('discoveryMockContent()'),/<img src=x/);
});
test('INT-107','negative','Mock / session isolation','Leaving Explore revokes token, clears transient fixtures and prevents replay',async()=>mockApp(async(b,requests,preview)=>{
 const raw=b.raw();assert.equal(await b.r("discoveryRequest({op:'regions',query:'Goa'},'regions')"),true);const token=b.r('discovery.mockSession');
 b.r("go('privacy')");assert.equal(b.r('discovery.mockSession'),'');assert.equal(b.r('discovery.regions.length'),0);assert.equal(b.r('discovery.items.length'),0);
 // Wait for explicit best-effort revocation request to be processed.
 for(let i=0;i<20;i++){const res=await fetch(preview.origin+'/v1/discovery',{method:'POST',headers:{Origin:preview.origin,'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({op:'regions',query:'Goa'})});if(res.status===401){assert.equal(b.raw(),raw);assert.ok(requests.some(x=>x.path==='/v1/mock/revoke'));return;}await new Promise(r=>setTimeout(r,10));}
 assert.fail('Session not revoked');
}));
test('INT-108','negative','Mock / workspace isolation','Sample and temporary modes cannot use local mock or legacy discovery',async()=>mockApp(async(b,requests)=>{
 const raw=b.raw();b.r("go('home');enterSample();go('explore')");assert.equal(b.r('discoveryAllowed()'),false);assert.equal(await b.r("discoveryRequest({op:'regions',query:'Goa'},'regions')"),false);b.r('exitSample()');
 b.r("go('privacy');enterTemporary();go('explore')");assert.equal(b.r('discoveryAllowed()'),false);assert.equal(await b.r("discoveryRequest({op:'regions',query:'Goa'},'regions')"),false);assert.equal(requests.length,0);assert.equal(b.raw(),raw);
}));

test('INT-109','negative','Mock / stale results','A delayed synthetic response after navigation is discarded without data changes',async()=>mockApp(async(b,requests)=>{
 const raw=b.raw();assert.equal(await b.r("discoveryRequest({op:'regions',query:'Goa'},'regions')"),true);assert.equal(b.r("discoverySelectRegion('mock_region_goa')"),true);
 b.r("globalThis.qaOriginalFetch=fetch;globalThis.qaHeld=null;fetch=async (url,opts)=>{const response=await qaOriginalFetch(url,opts);if(url.endsWith('/v1/discovery'))return new Promise(resolve=>{globalThis.qaHeld=()=>resolve(response);});return response;}");
 const pending=b.r("discoveryRequest({op:'places',regionId:'mock_region_goa',topic:discoveryTopic(),query:''},'places')");
 for(let i=0;i<200&&!b.r('!!globalThis.qaHeld');i++)await new Promise(r=>setTimeout(r,10));
 assert.equal(b.r('!!globalThis.qaHeld'),true);b.r("go('privacy');qaHeld()");assert.equal(await pending,false);assert.equal(b.r('discovery.items.length'),0);assert.equal(b.r('discovery.mockSession'),'');assert.equal(b.raw(),raw);
}));

if(process.argv.includes('--list')){console.log(JSON.stringify(cases.map(({fn,...x})=>x)));process.exit(0)}
(async()=>{let failures=0;for(const {fn,...meta} of cases){const start=Date.now();let status='passed',detail='';try{await fn()}catch(e){status='failed';detail=String(e?.stack||e).slice(0,2500);failures++}console.log('QA_CASE '+JSON.stringify({...meta,status,durationMs:Date.now()-start,detail}));}console.log('Integration scenarios: '+(cases.length-failures)+'/'+cases.length+' passed');process.exitCode=failures?1:0})().catch(e=>{console.error(e);process.exitCode=1});
