/* PR-014A.2: exercise actual runtime via the previous release's storage harness. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const app=fs.readFileSync(__dirname+'/../js/app.js','utf8'),source=fs.readFileSync(__dirname+'/pr014-smoke-test.js','utf8');
const K='travelCompanion.pr004.v1';
const boot=new Function('vm','app',source.slice(source.indexOf('function boot('),source.indexOf('const b=boot()'))+';return boot;')(vm,app);
const b=boot(),{r,j}=b;
r('entryGuest()');assert.match(b.html,/Try a sample trip/);assert.match(b.html,/Hide sample journeys/);
for(const [region,label] of [['goa','Goa'],['jaipur','Jaipur'],['lonavala','Lonavala region']]){
 r('enterSample('+JSON.stringify(region)+')');
 assert.equal(r('demoMode'),true);assert.equal(r('state.trip.destination'),label);
 assert.equal(r('validateStateShape(JSON.parse(JSON.stringify(state)))'),true);
 assert.ok(r('state.activities.some(a=>a.status==="Completed")'));
 r('state.trip.name="Practice edits";persist();exitSample()');assert.equal(b.storage[K],undefined);
}
r('dismissSamples()');assert.equal(r('state.onboardingComplete'),true);assert.doesNotMatch(b.html,/Try a sample trip/);
const dismissed=b.storage[K],reloaded=boot({[K]:dismissed});reloaded.r('recoverGuest()');assert.doesNotMatch(reloaded.html,/Try a sample trip/);assert.match(reloaded.html,/Welcome back/);
r("state.trip={...state.trip,id:'test-trip',name:'Personal trip',destination:'Udaipur',startDate:'2027-01-01',endDate:'2027-01-03'};state.activities=[{id:'a',title:'Genuinely visited',status:'Completed',category:'culture'},{id:'b',title:'Only planned',status:'Planned',category:'food'}];state.issues=[{id:'i',tripId:'test-trip',category:'Transport delay'},{id:'other',tripId:'another'}];state.retrospectives=[{id:'review',tripId:'test-trip',rating:'5'}];state.memories=[{id:'linked',retrospectiveId:'review',text:'Liked history',approved:true},{id:'tripPref',text:'',approved:true,learning:{target:'category:food',direction:'more',scope:'trip',tripId:'test-trip'}},{id:'global',text:'',approved:true,learning:{target:'category:food',direction:'more',scope:'future',tripId:''}}];state.savedPlaces=[{id:'saved',name:'Saved place'}];persist();go('home')");
assert.doesNotMatch(b.html,/Try a sample trip/);assert.equal(r('historyActivities().length'),1);
const raw=b.storage[K];r("go('explore')");assert.doesNotMatch(b.html,/data-arg="goa"/);
for(const [name,heading,region] of [['Pune','Explore Pune',''],['Jaipur, Rajasthan','Explore Jaipur, Rajasthan','jaipur'],['South Goa','Explore South Goa',''],['Goa and Pune','Explore Goa and Pune',''],['<img src=x onerror=alert(1)>','Explore &lt;img','']]){
 b.field('exploreDestination').value=name;assert.equal(r('searchExploreDestination()'),true);assert.ok(b.html.includes(heading));assert.equal(r('exploredRegion()'),region);if(region==='jaipur')assert.match(b.html,/class="recommend-card guide-card"/);if(!region)assert.doesNotMatch(b.html,/class="recommend-card guide-card"/);
 assert.equal(b.storage[K],raw);assert.equal(r('state.trip.destination'),'Udaipur');assert.doesNotMatch(b.html,/<img src=x/);
}
assert.equal(r("dispatchAction('selectExploreRegion','__proto__')"),false);
r("selectExploreRegion('auto');go('trip')");assert.match(b.html,/Manage journey/);
const original=b.storage[K];
b.allow(false);assert.equal(r("journeyLifecycle('test-trip','cancelled')"),false);assert.equal(b.storage[K],original);
b.allow(true);b.fail(true);assert.equal(r("journeyLifecycle('test-trip','cancelled')"),false);assert.equal(b.storage[K],original);assert.equal(r('state.trip.id'),'test-trip');b.fail(false);
assert.equal(r("journeyLifecycle('test-trip','cancelled')"),true);assert.equal(r("state.tripArchive[0].trip.lifecycle"),'cancelled');
assert.equal(r('state.activities.length'),0);assert.equal(r('historyActivities().length'),1);assert.equal(r('state.tripArchive[0].activities[1].status'),'Planned');
assert.equal(r('journeyCounts().cancelled'),1);assert.equal(r('state.retrospectives.length'),1);assert.equal(r('state.issues.length'),2);
r('viewJourney(0);resumeJourney(0)');assert.equal(r('state.trip.id'),'test-trip');assert.equal(r("Object.hasOwn(state.trip,'lifecycle')"),false);assert.equal(r('state.activities.length'),2);
for(const action of ['postponed','completed','archive']){
 r("go('trip')");assert.equal(r("journeyLifecycle('test-trip',"+JSON.stringify(action)+")"),true);assert.equal(r('state.tripArchive[0].activities.length'),2);assert.equal(r('historyActivities().length'),1);
 if(action!=='archive')assert.equal(r('state.tripArchive[0].trip.lifecycle'),action);
 if(action!=='archive')r('viewJourney(0);resumeJourney(0)');
}
r('viewJourney(0)');r("state.trip.id='test-trip'");assert.equal(r("journeyLifecycle('test-trip','delete')"),false,'duplicate ID in empty current trip blocks deletion');r("state.trip.id='empty-trip'");assert.equal(r("journeyLifecycle('test-trip','delete')"),false,'missing typed confirmation blocks deletion');
assert.equal(r("journeyLifecycle('__proto__','completed')"),false);assert.equal(r("journeyLifecycle('test-trip','invalid')"),false);
r("prompt=()=> 'DELETE'");b.fail(true);const archived=b.storage[K];assert.equal(r("journeyLifecycle('test-trip','delete')"),false);assert.equal(b.storage[K],archived);b.fail(false);
assert.equal(r("journeyLifecycle('test-trip','delete')"),true);assert.equal(r('state.tripArchive.length'),0);assert.deepEqual(j('state.memories.map(m=>m.id)'),['global']);assert.deepEqual(j('state.issues.map(i=>i.id)'),['other']);assert.equal(r('state.savedPlaces.length'),1);assert.equal(r('state.retrospectives.length'),0);assert.equal(r('historyActivities().length'),0);
r("go('home')");assert.match(b.html,/Welcome back/);assert.doesNotMatch(b.html,/Try a sample trip/);
for(const invalid of ['unknown', ['completed'], null, true])assert.equal(r('validateTripShape({lifecycle:'+JSON.stringify(invalid)+'})'),false);
assert.equal(r('validateStateShape({...state,onboardingComplete:"true"})'),false);
assert.equal(r('validateStateShape({...state,onboardingComplete:null})'),false);
assert.equal(r("journeyStatus({startDate:'2020-01-01',endDate:'2020-01-02'})"),'past');
const old=boot({[K]:original});old.r('recoverGuest()');assert.equal(old.storage[K],original);assert.equal(old.r('state.trip.id'),'test-trip');
const ambiguous=boot({[K]:original});ambiguous.r('recoverGuest()');ambiguous.r("state.retrospectives.push({id:'review',tripId:'another'});persist();go('trip');prompt=()=> 'DELETE'");assert.equal(ambiguous.r("journeyLifecycle('test-trip','delete')"),true);assert.equal(ambiguous.r("state.memories.some(m=>m.id==='linked')"),true);assert.equal(ambiguous.r("state.retrospectives.some(m=>m.tripId==='another')"),true);
console.log('PR-014A.2: onboarding, all sample regions, custom browsing, escaped input, lifecycle, cancellation, rollback, linked deletion, legacy recovery and schema validation passed.');
