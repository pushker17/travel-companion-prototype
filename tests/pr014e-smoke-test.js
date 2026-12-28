/* PR-014E: offline flexible-only itinerary optimisation. Synthetic records only. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const app=fs.readFileSync(__dirname+'/../js/app.js','utf8'),source=fs.readFileSync(__dirname+'/pr014-smoke-test.js','utf8'),K='travelCompanion.pr004.v1';
const harness=source.slice(source.indexOf('function boot('),source.indexOf('const b=boot()'));
const boot=new Function('vm','app',harness+';return boot;')(vm,app);
const b=boot(),{r,j}=b;
const options=ids=>{assert.equal(r("dispatchAction('openItineraryOptimizer')"),true);b.field('itineraryOptions').querySelectorAll=()=>ids.map(value=>({value}));b.field('itineraryStart').value='09:00';b.field('itineraryEnd').value='19:00';};
const preview=()=>r("dispatchAction('previewItinerary')"),apply=()=>r("dispatchAction('applyItinerary',itineraryPreview.serial)"),cancel=()=>r("dispatchAction('cancelItinerary')");
assert.equal(r('itineraryTripReady()'),false);
r("entryGuest();state.trip.name='Synthetic trip';state.trip.destination='Pune';state.trip.dna={buffer:'30',daily:'480',visit:'120',diet:'vegan'}");
const day=n=>r("(()=>{const t=new Date();t.setDate(t.getDate()+"+n+");return dateKey(t)})()");
const d0=day(0),d1=day(1),d2=day(2),d3=day(3),d4=day(4);
const make=(id,date,time,area,extra={})=>({id,title:id==='a1'?'<img src=x onerror=alert(1)>':id,dayDate:date,startTime:time,timing:time+' · Suggested',durationMinutes:60,category:'food',status:'Planned',...(area?{experience:{destination:'Pune',placeName:'Synthetic '+id,area}}:{}),...extra});
const rows=[
 make('a1',d1,'10:00','Viman Nagar'),make('b1',d1,'14:00','Baner'),
 make('a2',d2,'10:00',' viman nagar '.trim()),make('b2',d2,'14:00','Baner'),
 make('fixed',d1,'12:00','',{title:'Fixed appointment'}),
 make('done',d2,'18:00','',{status:'Completed',completionConfirmed:true,experienceReview:{rating:4,revisit:'yes',notes:'Preserve'}}),
 make('skip',d1,'10:00','',{status:'Skipped'}),
 make('postpone',d2,'10:00','',{status:'Postponed'}),
 make('today',d0,'09:00','Baner'),make('unassigned','','09:00','Baner'),
 make('reviewed',d3,'10:00','Baner',{experienceReview:{rating:4,revisit:'unsure',notes:'Preserve on reopen'}}),
 make('stale',d3,'13:00','',{experience:{destination:'Goa',placeName:'Old venue',area:'Baner'}}),
 make('wrongGuide',d3,'16:00','',{guideKey:'candolim'}),
 make('unselected',d4,'10:30',''),
];
r("state.trip.startDate="+JSON.stringify(d0)+";state.trip.endDate="+JSON.stringify(d4)+";state.activities="+JSON.stringify(rows)+";state.memories=[{id:'m1',text:'Keep memory',approved:true}];state.retrospectives=[{id:'rr',tripId:state.trip.id,tripName:'Keep retrospective',rating:'4'}];state.tripArchive=[{trip:{id:'archive',name:'Prior trip'},activities:[{id:'historic',title:'Keep archive',status:'Completed'}]}];persist();go('trip');setTripView('overview')");
assert.match(b.html,/Optimise itinerary/);assert.doesNotMatch(b.html,/Fixed appointment/,'All days stays summary-only until explicit open');assert.equal(r("dispatchAction('openItineraryOptimizer')"),true);
const optionMarkup=b.field('itineraryPanel').innerHTML;assert.match(optionMarkup,/Keep appointments, booked visits/);assert.match(optionMarkup,/&lt;img src=x onerror=alert\(1\)&gt;/);assert.doesNotMatch(optionMarkup,/<img src=x/);
assert.deepEqual(j('itineraryEligible().map(a=>a.id)'),['a1','fixed','b1','a2','b2','unselected']);
assert.equal(r("itineraryArea(state.activities.find(a=>a.id==='stale'))"),null);
assert.equal(r("itineraryArea({title:'Candolim Beach'})"),null);
assert.equal(r("itineraryArea({guideKey:'candolim'})"),null);
assert.equal(r("itineraryArea(state.activities[0]).key"),'viman nagar');
const ids=['a1','b1','a2','b2'];options(ids);const raw=b.storage[K],beforeWrites=b.writes,old=j('state');
assert.equal(preview(),true);const proposal=j('itineraryPreview.plan');
assert.equal(proposal.before.spread,4);assert.equal(proposal.after.spread,2);assert.equal(proposal.after.moved,proposal.changes.length);
assert.equal(proposal.gap,30);assert.ok(proposal.days.every(d=>d.after<=480));
assert.equal(b.storage[K],raw);assert.equal(b.writes,beforeWrites);assert.deepEqual(j('state'),old);
assert.match(b.field('itineraryResult').innerHTML,/Distinct known locality groups/);
assert.match(b.field('itineraryResult').innerHTML,/Locality matches do not prove proximity/);
assert.equal(r("dispatchAction('applyItinerary','999')"),false);assert.equal(b.storage[K],raw);
b.allow(false);assert.equal(apply(),false);assert.equal(b.storage[K],raw);b.allow(true);
assert.equal(cancel(),true);assert.equal(b.storage[K],raw);assert.equal(r('itineraryPreview'),null);
assert.equal(preview(),true);b.field('itineraryEnd').value='18:30';assert.equal(apply(),false);assert.equal(b.storage[K],raw);
options(ids);assert.equal(preview(),true);r("state.trip.dna.buffer='45'");assert.equal(apply(),false);assert.equal(b.storage[K],raw);r("state.trip.dna.buffer='30'");
assert.equal(preview(),true);b.fail(true);assert.equal(apply(),false);b.fail(false);assert.equal(b.storage[K],raw);assert.deepEqual(j('state'),old);
assert.equal(preview(),true);assert.equal(apply(),true);
const actual=j('state');assert.equal(actual.activities.length,old.activities.length);
for(const key of Object.keys(old).filter(k=>k!=='activities'))assert.deepEqual(actual[key],old[key],key);
for(const a of actual.activities){
 const prev=old.activities.find(x=>x.id===a.id),change=proposal.changes.find(x=>x.id===a.id);
 if(change){
  assert.equal(a.dayDate,change.day);assert.equal(a.startTime,change.time);
  const preserved=x=>Object.fromEntries(Object.entries(x).filter(([k])=>!['dayDate','startTime','timing'].includes(k)));
  assert.deepEqual(preserved(a),preserved(prev),'Only schedule fields change');
 }else assert.deepEqual(a,prev,'All fixed activity fields preserved');
}
assert.match(b.html,/Suggested itinerary applied/);
assert.equal(r('itineraryPreview'),null);
assert.equal(r("dispatchAction('applyItinerary','1')"),false);
options(ids);assert.equal(preview(),false,'Already optimised; no churn');
assert.match(b.field('itineraryResult').innerHTML,/No better locality grouping/);
const saved=b.storage[K],reloaded=boot({[K]:saved});reloaded.r('recoverGuest()');assert.equal(reloaded.storage[K],saved);assert.deepEqual(reloaded.j('state.activities'),actual.activities);
// Different input, invalid times/selection and stale trip, never mutate on preview.
const expr=o=>'itineraryPlan('+JSON.stringify(o)+')';
const plan=(ids,start='09:00',end='19:00')=>j(expr({ids,start,end}));
assert.equal(plan([]).ok,false);assert.equal(plan(['a1','a1']).ok,false);
assert.equal(plan(Array.from({length:13},(_,i)=>'id'+i)).ok,false);
assert.equal(plan(['done']).ok,false);assert.equal(plan(['today']).ok,false);
assert.equal(plan(['reviewed']).ok,false);assert.equal(plan(['stale']).ok,false);
assert.equal(plan(['a1'],'19:00','09:00').ok,false);
assert.equal(plan(['a1'],'invalid','19:00').ok,false);
r("state.activities.push({...state.activities.find(a=>a.id==='a1')})");assert.equal(plan(['a1']).ok,false);r('state.activities.pop()');
r("state.trip.lifecycle='completed'");assert.equal(plan(ids).ok,false);r('delete state.trip.lifecycle');
r("state.activities.find(a=>a.id==='fixed').startTime=''");assert.equal(plan(ids).ok,false);r("state.activities.find(a=>a.id==='fixed').startTime='12:00'");
r("state.trip.dna.daily='120'");assert.equal(plan(ids).ok,false);r("state.trip.dna.daily='480'");
assert.equal(b.storage[K],saved);
// Time-only repair honours the window, does not invent a locality or a route.
r("state.activities.find(a=>a.id==='unselected').startTime='07:00';persist();go('trip');setTripView('overview')");
const change=plan(['unselected']);assert.equal(change.ok,true);assert.equal(change.changes.length,1);assert.equal(change.changes[0].time,'09:00');assert.equal(change.changes[0].area,null);assert.equal(change.originalFits,false);
assert.equal(plan(['unselected'],'10:00','10:30').ok,false);
options(['unselected']);assert.equal(preview(),true);
r("go('home');go('trip');setTripView('overview')");assert.equal(r('itineraryPreview'),null);assert.equal(r("dispatchAction('applyItinerary','1')"),false);
// Conflicting guest browser write is not overwritten.
options(['unselected']);assert.equal(preview(),true);const newer=JSON.parse(b.storage[K]);newer.trip.name='Other tab';const newerRaw=JSON.stringify(newer);b.storage[K]=newerRaw;assert.equal(apply(),false);assert.equal(b.storage[K],newerRaw);assert.equal(r("state.activities.find(a=>a.id==='unselected').startTime"),'07:00');
// Sample/temporary isolation: apply in a disposable workspace, preserve guest records.
const temp=boot({[K]:saved});temp.r("recoverGuest();enterTemporary();state.trip.destination='Pune';state.trip.startDate="+JSON.stringify(d1)+";state.trip.endDate="+JSON.stringify(d1)+";state.activities="+JSON.stringify([make('temp',d1,'07:00','')])+";persist();go('trip');setTripView('overview')");
assert.equal(temp.r("dispatchAction('openItineraryOptimizer')"),true);temp.field('itineraryOptions').querySelectorAll=()=>[{value:'temp'}];temp.field('itineraryStart').value='09:00';temp.field('itineraryEnd').value='19:00';
assert.equal(temp.r("dispatchAction('previewItinerary')"),true);assert.equal(temp.r("dispatchAction('applyItinerary',itineraryPreview.serial)"),true);assert.equal(temp.r("state.activities[0].startTime"),'09:00');
temp.r('exitTemporary()');assert.equal(temp.storage[K],saved);
// Explicit curated keys only, trip region and documented walking comfort respected.
const area=boot();area.r("entryGuest();state.trip.destination='Goa';state.trip.startDate="+JSON.stringify(d1)+";state.trip.endDate="+JSON.stringify(d1)+";state.activities=[{id:'guide',title:'Beach',guideKey:'candolim',status:'Planned',dayDate:"+JSON.stringify(d1)+",startTime:'09:00',durationMinutes:60}]");
assert.equal(area.r("itineraryArea(state.activities[0]).source"),'Catalogue locality');
area.r("state.trip.destination='Lonavala';state.trip.dna={walking:'low'};state.activities[0].guideKey='lonavala-lohagad'");assert.equal(area.r('itineraryEligible().length'),0);
const html=fs.readFileSync(__dirname+'/../index.html','utf8');assert.match(html,/connect-src 'none'/);assert.match(html,/data-discovery-origin=""/);
console.log('PR-014E passed: locality grouping, explicit flexible selection, time windows and DNA limits, fixed rows and historic data, preview/cancel/confirm, stale and concurrent writes, rollback, escaped names, temporary isolation, recovery and offline security.');
