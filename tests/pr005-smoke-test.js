const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const nav = Array.from({length:7},(_,i)=>({dataset:{page:['home','trip','explore','help','review','memory','feedback'][i]},classList:{toggle(){}},addEventListener(){}}));
const values = {};
const content = {innerHTML:''};
const storage = {};
const document = {
  getElementById(id){ if(id==='content') return content; return values[id] || {value:'',textContent:'',style:{},reset(){}}; },
  querySelectorAll(selector){ if(selector==='[data-page]') return nav; if(selector.includes('tripInterest')) return [{value:'sightseeing',checked:true},{value:'food',checked:true},{value:'leisure',checked:true}]; return []; }
};
const context = {document, localStorage:{getItem:k=>storage[k]||null,setItem:(k,v)=>storage[k]=v}, window:{scrollTo(){}}, console, alert(){}, confirm(){return true;}, prompt(){return null}, Date, Math, JSON, Number, String, Array, Object, RegExp};
context.URL=URL;vm.createContext(context);
vm.runInContext(fs.readFileSync(__dirname+'/../js/app.js','utf8'),context);
vm.runInContext("if(localTripAvailable()==='absent')entryGuest();else recoverGuest()",context);
vm.runInContext("state=clone(seed);persist();saveWelcome();go('home')",context); // explicit legacy fixture
assert(content.innerHTML.includes('Goa getaway'),'home renders existing trip');
vm.runInContext("go('trip')",context);
assert(content.innerHTML.includes('Trip settings'),'trip planner screen renders');
Object.assign(values,{tripName:{value:'Goa family break'},tripDestination:{value:'Goa'},tripStartDate:{value:'2027-01-10'},tripEndDate:{value:'2027-01-12'},travellerCount:{value:'4'},tripType:{value:'family'},tripPace:{value:'balanced'},tripBudget:{value:'moderate'}});
vm.runInContext('generateItinerary()',context);
assert.strictEqual(vm.runInContext('state.activities.length',context),8,'PR-012 leaves the blocked slot open while adding five distinct suggestions to the three existing activities');
assert.strictEqual(vm.runInContext("state.activities.filter(a=>a.generated).length",context),5);
assert.strictEqual(vm.runInContext("new Set(state.activities.map(planIdentityActivity)).size",context),8);
assert.strictEqual(vm.runInContext("state.activities.filter(a=>['act-1','act-2','act-3'].includes(a.id)).length",context),3);
assert(storage['travelCompanion.pr004.v1'],'uses existing PR-004 storage key');
vm.runInContext("go('explore')",context);
assert(content.innerHTML.includes('Recommended activity ideas'),'recommendations render');
vm.runInContext("go('trip')",context);
assert(content.innerHTML.includes('Day 1'),'day-wise itinerary renders');
vm.runInContext("go('help'); showIssue('Transport delay')",context);
assert(content.innerHTML.includes('Ask Companion'),'PR-004 assistant screen remains available');
vm.runInContext("go('memory')",context);
assert(content.innerHTML.includes('My travel preferences'),'PR-004 memory flow remains available');
console.log('PR-005 smoke tests passed: initial home, planner, itinerary generation, persistence key, recommendations, day grouping, assistant and memory screens.');
