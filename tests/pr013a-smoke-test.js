/* PR-013A: explicit recommendation learning regression, synthetic local state. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const app=fs.readFileSync(__dirname+'/../js/app.js','utf8'),K='travelCompanion.pr004.v1';
function boot(storage={}){
 let html='',allow=true,fail=false,writes=0,clock='2027-01-11T10:15:00';
 class Clock extends Date{constructor(...args){super(...(args.length?args:[clock]));}static now(){return new Date(clock).getTime();}}const fields={},alerts=[];
 const node=()=>({value:'',hidden:true,checked:false,classList:{toggle(){},add(){},remove(){}},setAttribute(){},focus(){},addEventListener(){}});
 const content={get innerHTML(){return html},set innerHTML(v){html=v},addEventListener(){}};
 const doc={getElementById:k=>k==='content'?content:(fields[k]??=node()),querySelectorAll:()=>[],querySelector:()=>null,documentElement:{dataset:{},style:{setProperty(){}}},addEventListener(){}};
 const ctx={Date:Clock,document:doc,window:{scrollTo(){},scrollY:0,addEventListener(){}},localStorage:{getItem:k=>storage[k]??null,setItem(k,v){if(fail)throw Error('quota');storage[k]=v;writes++},removeItem:k=>delete storage[k]},console:{...console,warn(){}},alert:v=>alerts.push(v),confirm:()=>allow,prompt:()=>null,URL};
 vm.createContext(ctx);vm.runInContext(app,ctx);
 return {r:s=>vm.runInContext(s,ctx),get html(){return html},get writes(){return writes},storage,clock:s=>clock=s,allow:b=>allow=b,fail:b=>fail=b,field:doc.getElementById,alerts};
}
const b=boot(),r=b.r,j=s=>JSON.parse(r('JSON.stringify('+s+')'));
assert.equal(r("dispatchAction('learningChoice','category:food','trip:more')"),false);
r('entryGuest()');assert.equal(r('state.memories.length'),0);assert.equal(r("learningChoice('category:food','trip:more')"),false);
r("state.trip.destination='Goa';state.trip.name='Synthetic learning';state.trip.startDate='2027-01-11';state.trip.endDate='2027-01-13';state.trip.interests=['leisure','food','sightseeing'];state.memories=[{id:'legacy',text:'I enjoyed history',source:'Earlier review',approved:true}];state.activities=[{id:'done',title:'Completed food',status:'Completed',category:'food',dayDate:'2027-01-11',startTime:'09:00',durationMinutes:30},{id:'skip',title:'Skipped leisure',status:'Skipped',category:'leisure',dayDate:'2027-01-11',startTime:'16:30',durationMinutes:60},{id:'planned',title:'Planned culture',status:'Planned',category:'culture',dayDate:'2027-01-12',startTime:'13:00',durationMinutes:60},{id:'nature',title:'Completed nature',status:'Completed',category:'nature',dayDate:'2027-01-11',startTime:'12:00',durationMinutes:30}];state.tripArchive=[{trip:{id:'archive',name:'Archived trip'},activities:[{id:'adventure',title:'Archived completed activity',category:'adventure',status:'Completed'}]}];persist();go('explore')");
const initial=b.storage[K],original=JSON.parse(initial);
assert.match(b.html,/Why this\? · Personalise/);assert.match(b.html,/More this trip/);assert.equal(r('learningActive().length'),0);
assert.equal(b.storage[K],initial,'view is read-only');
assert.equal(r("dispatchAction('learningChoice','category:__proto__','trip:more')"),false);
assert.equal(r("dispatchAction('learningChoice','place:made-up','trip:more')"),false);
assert.equal(r("dispatchAction('learningChoice','category:food','global:more')"),false);
b.allow(false);assert.equal(r("dispatchAction('learningChoice','category:leisure','trip:less')"),false);assert.equal(b.storage[K],initial);b.allow(true);
assert.equal(r("dispatchAction('learningChoice','category:leisure','trip:less')"),true);
assert.equal(r('state.memories.length'),2);assert.equal(r('state.memories[1].approved'),true);assert.equal(r('personalisationEnabled()'),false);
assert.equal(j("learningFit({interest:'leisure'})").direction,'less');assert.equal(r('learningActive().length'),1);
assert.ok(j('recommendPlaces()').some(p=>p.interest==='leisure'),'manual browsing retained');
assert.equal(j('recommendPlaces()').at(-1).interest,'leisure');r("selectExploreFilter('leisure')");assert.match(b.html,/You asked for less/);r("selectExploreFilter('all')");
assert.ok(j('buildDnaPlan(dateRange().map(dateKey),recommendPlaces(),effectiveDna()).activities').every(a=>a.category!=='leisure'));
assert.ok(j('planIdeaCandidates()').every(a=>a.interest!=='leisure'));
assert.deepEqual({...JSON.parse(b.storage[K]),memories:original.memories},original,'only the memory list changes');
const once=b.storage[K];assert.equal(r("learningChoice('category:leisure','trip:less')"),true);assert.equal(b.storage[K],once,'same choice does not duplicate');
assert.equal(r("learningChoice('place:candolim','trip:more')"),true);assert.equal(r("learningFit({interest:'leisure'},'candolim').direction"),'more');assert.equal(r("learningFit({interest:'leisure'},'sinquerim').direction"),'less');
assert.ok(j('planIdeaCandidates()').some(p=>p.name==='Candolim Beach'));
assert.ok(j('planIdeaCandidates()').every(p=>p.interest!=='leisure'||p.name==='Candolim Beach'));
r("state.trip.dna={visit:'60'}");assert.ok(j('buildDnaPlan(dateRange().map(dateKey),recommendPlaces(),effectiveDna()).activities').every(a=>a.durationMinutes<=60));assert.ok(j('recommendPlaces()').some(p=>p.name==='Candolim Beach'&&p.dnaFit.limits.length>0));r('delete state.trip.dna');
// Conflicting duplicates cannot activate or silently override a scoped preference.
r("state.memories.push({...clone(state.memories.find(m=>m.learning?.target==='place:candolim')),id:'duplicate'})");assert.equal(r("learningFit({interest:'leisure'},'candolim').direction"),'less');assert.equal(r("learningChoice('place:candolim','trip:more')"),false);r("state.memories=state.memories.filter(m=>m.id!=='duplicate')");

assert.equal(r("learningChoice('category:food','future:less')"),true);
assert.equal(r("learningFit({interest:'food'})"),null,'future preference inactive without consent');
assert.match(b.html,/Inactive until history personalisation is enabled/);
r("go('privacy');setPersonalisation(true);go('explore')");
assert.equal(r("learningFit({interest:'food'}).direction"),'less');
assert.equal(r("learningChoice('category:food','trip:more')"),true);assert.equal(r("learningFit({interest:'food'}).direction"),'more','current trip overrides future preference');
assert.equal(r('memoryTags().has("food")'),false,'structured records never enter legacy text parser');
r("go('memory')");assert.match(b.html,/Recommendation preferences \(4\)/);assert.match(b.html,/Completion does not tell us if you enjoyed/);
assert.ok(j('learningReviewCandidates()').some(x=>x.target==='category:adventure'));
assert.ok(j('learningReviewCandidates()').some(x=>x.target==='category:nature'));
assert.ok(j('learningReviewCandidates()').every(x=>!['category:leisure','category:culture','category:food'].includes(x.target)));
const beforeReview=b.storage[K];assert.equal(r("learningChoice('category:culture','future:more')"),false,'unfinished is not a review suggestion');assert.equal(b.storage[K],beforeReview);
r("go('privacy');setPersonalisation(false);go('memory')");assert.ok(j('learningReviewCandidates()').every(x=>x.target!=='category:adventure'));assert.equal(b.storage[K],beforeReview);
assert.equal(r("learningChoice('category:nature','future:more')"),true);assert.equal(r("learningFit({interest:'nature'})"),null);
const futureId=r("state.memories.find(m=>m.learning?.target==='category:nature').id");
assert.equal(r("dispatchAction('learningManage',"+JSON.stringify(futureId)+",'toggle')"),true);assert.equal(r("state.memories.find(m=>m.id==="+JSON.stringify(futureId)+").approved"),false);
assert.equal(r("dispatchAction('learningManage',"+JSON.stringify(futureId)+",'less')"),true);assert.equal(r("state.memories.find(m=>m.id==="+JSON.stringify(futureId)+").learning.direction"),'less');assert.equal(r("state.memories.find(m=>m.id==="+JSON.stringify(futureId)+").approved"),false);
assert.equal(r("dispatchAction('learningManage',"+JSON.stringify(futureId)+",'toggle')"),true);
assert.equal(r("dispatchAction('learningManage','legacy','delete')"),false,'ordinary lesson not affected by structured controls');
r("go('privacy');setPersonalisation(true);go('explore')");assert.equal(r("learningFit({interest:'nature'}).direction"),'less');
const beforeFail=b.storage[K];b.fail(true);assert.equal(r("learningChoice('category:nature','trip:more')"),false);assert.equal(b.storage[K],beforeFail);assert.equal(r("learningFit({interest:'nature'}).direction"),'less');b.fail(false);
// A Plan B preview must not silently apply an alternative after a learned preference changes.
r("go('trip');openPlanBSlot();setPlanBField('day','2027-01-13')");
const opt=j('planBPreview.options').find(o=>o.type==='add'&&!['food','leisure'].includes(o.category))||j('planBPreview.options').find(o=>o.type==='add');assert.ok(opt);
const serial=r('planBPreview.serial'),idx=j('planBPreview.options').findIndex(o=>o.title===opt.title);
const missingCategory=['sightseeing','food','leisure','nature','culture','shopping','adventure','relaxation'].find(c=>!j('planBPreview.options').some(o=>o.category===c));assert.ok(missingCategory);assert.equal(r("learningChoice('category:"+missingCategory+"','trip:more')"),false,'choice guarded to options displayed');
const visibleTarget='category:'+opt.category;
if(j('planBPreview.options').some(o=>o.category===opt.category)){
 assert.equal(r("learningChoice("+JSON.stringify(visibleTarget)+",'trip:less')"),true);
 assert.notEqual(r('planBPreview.serial'),serial);assert.equal(r('applyPlanB('+idx+','+JSON.stringify(serial)+')'),false);
 assert.ok(j('planBPreview.options').every(o=>!['add','replace'].includes(o.type)||o.category!==opt.category||o.guideKey==='candolim'));
}
r("go('memory')");const beforeNewTrip=b.storage[K],oldTrip=r('state.trip.id');
r("go('trip');startNewTrip()");
assert.notEqual(r('state.trip.id'),oldTrip);assert.ok(r('state.tripArchive.some(x=>x.trip.id==='+JSON.stringify(oldTrip)+')'));
assert.equal(r("learningFit({interest:'food'}).direction"),'less','future choice applies on new trip');
assert.equal(r("learningFit({interest:'leisure'},'candolim')"),null,'trip choice does not leak to new trip');
assert.ok(j('learningActive()').every(x=>x.learning.scope==='future'));
const archived=b.storage[K];const f=boot({[K]:archived});f.r('entryGuest()');assert.equal(f.r('state.memories.length'),0);f.r("go('explore')");assert.equal(f.r("learningChoice('category:food','future:more')"),false);
assert.equal(f.r("learningChoice('category:food','trip:more')"),true);assert.equal(f.storage[K],archived);
f.r('recoverGuest()');assert.equal(f.storage[K],archived);assert.equal(f.r('state.memories.some(m=>m.learning)'),true);
const real=f.storage[K];f.r("enterSample();go('explore');learningChoice('category:shopping','trip:more');exitSample()");assert.equal(f.storage[K],real);
// Malformed or out-of-catalogue structured records remain untrusted and never overwrite original bytes.
const corrupted=JSON.parse(real);corrupted.memories[1].learning.target='category:__proto__';const bad=JSON.stringify(corrupted);
assert.equal(r('validateStateShape('+JSON.stringify(corrupted)+')'),false);
const corrupt=boot({[K]:bad});corrupt.r('recoverGuest()');assert.equal(corrupt.r('storageReadFailed'),true);assert.equal(corrupt.storage[K],bad);
// An external tab change blocks persistence and leaves old in-memory state intact.
f.r("go('explore')");const other=JSON.stringify({...JSON.parse(real),feedback:[{id:'other',missing:'Other tab'}]});f.storage[K]=other;assert.equal(f.r("learningChoice('category:culture','trip:more')"),false);assert.equal(f.storage[K],other);
r("go('memory')");const savedBeforeReset=JSON.parse(b.storage[K]);b.allow(false);assert.equal(r('resetLearning()'),false);b.allow(true);assert.equal(r('resetLearning()'),true);assert.deepEqual(JSON.parse(b.storage[K]),{...savedBeforeReset,memories:savedBeforeReset.memories.filter(m=>!m.learning)});assert.equal(r('state.memories[0].id'),'legacy');
const code=app.slice(app.indexOf('/* PR-013A: explicit recommendation preferences'),app.indexOf('function relatedGuides'));
assert.doesNotMatch(code,/\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|localStorage|sessionStorage|setInterval|setTimeout)\b\s*[.(]/);
assert.doesNotMatch(code,/\bon(?:click|change|submit)\s*=/i);
console.log('PR-013A passed: opt-in scoped learning, positive and negative ranking, explainability, manual access, automatic exclusions, archive/consent gates, explicit review, rollback, recovery, stale previews, malformed data and selective reset.');
