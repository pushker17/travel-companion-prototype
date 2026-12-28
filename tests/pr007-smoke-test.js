const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(__dirname+'/../js/app.js','utf8');
const storage={'travelCompanion.pr004.v1':JSON.stringify({schemaVersion:1,trip:{id:'existing-trip',name:'Saved Goa trip',destination:'Goa',type:'Family trip',dates:'10–12 January',startDate:'2027-01-10',endDate:'2027-01-12',travellerType:'family',interests:['food','leisure'],pace:'balanced',travellerCount:4},activities:[{id:'old-activity',title:'A saved activity',status:'Planned',dayDate:'2027-01-10',startTime:'10:00',durationMinutes:90}],savedPlaces:[],issues:[],retrospectives:[],memories:[{id:'old-memory',text:'Allow time for lunch',approved:true}],feedback:[]})};
function boot(){
 const content={innerHTML:''},menu={hidden:true},button={classList:{toggle(){}},setAttribute(k,v){this[k]=v},addEventListener(k,v){this[k]=v}};
 const nav=['home','trip','explore','help','review','memory','feedback'].map(page=>({dataset:{page},classList:{toggle(){}},setAttribute(){},addEventListener(k,v){this[k]=v}}));
 const values={content,mobileMore:menu,moreButton:button,issueResult:{innerHTML:''},assistantMessages:{scrollTop:0,scrollHeight:100},assistantInput:{value:''},issueNotes:{value:'Train delayed'},lesson:{value:'Leave extra time'},wentWell:{value:'Good food'},improve:{value:'More rest'},retroRating:{value:'3'},retroTrip:{value:'existing-trip'},fbRating:{value:'4'},fbCategory:{value:'Trip planning'},feedbackThanks:{style:{}},fbTraveller:{value:'Family traveller'},fbFeature:{value:'Trip planning and itinerary'},fbMissing:{value:'More activities'},fbUse:{value:'Definitely'},fbOther:{value:''}};
 const doc={getElementById:id=>values[id]||{value:'',style:{},textContent:''},querySelectorAll:s=>s==='[data-page]'?nav:s.includes('tripInterest')?[{value:'food',checked:true}]:[],addEventListener(){}};
 const c={document:doc,localStorage:{getItem:k=>storage[k],setItem:(k,v)=>storage[k]=v},window:{scrollTo(){}},console,alert(){},confirm(){return true;},prompt(){return null}};
 c.URL=URL;vm.createContext(c);vm.runInContext(source,c);vm.runInContext("if(localTripAvailable()==='absent')entryGuest();else recoverGuest()",c);
 return {c,run:s=>vm.runInContext(s,c),content,values,menu,button,nav};
}
let x=boot();assert.match(x.content.innerHTML,/Saved Goa trip/);assert.match(x.content.innerHTML,/A saved activity/);
for(const page of x.nav){page.click();assert.ok(x.content.innerHTML.length>800,page.dataset.page);}
x.button.click();assert.equal(x.menu.hidden,false);x.nav.find(n=>n.dataset.page==='memory').click();assert.equal(x.menu.hidden,true);
x.run("go('explore');selectExploreFilter('food')");assert.match(x.content.innerHTML,/1 idea<\/span>/);assert.match(x.content.innerHTML,/Local food experience/);assert.doesNotMatch(x.content.innerHTML.split('<h3>Recommended activity ideas</h3>')[1],/Candolim Beach/); // directory is a separate, collapsed manual browse area
x.run('savePlace(2)');assert.equal(x.run('state.savedPlaces.length'),1);x.run('addRecommendation(2)');assert.equal(x.run('state.activities.length'),2);
x.run("go('help');quickAssistant('Review my itinerary')");assert.match(x.content.innerHTML,/2 activities/);
x.run("setPersonalisation(true);quickAssistant('Use my approved travel memories.')");assert.match(x.content.innerHTML,/Allow time for lunch/);
x.values.assistantInput.value='What if rain changes the plans?';x.run('sendAssistantMessage({preventDefault(){}})');assert.match(x.content.innerHTML,/live weather/);
x.run("showIssue('Transport delay');recordIssue('Resolved')");assert.equal(x.run('state.issues.length'),1);
x.run("go('review'); saveRetrospective()");assert.equal(x.run('state.retrospectives.length'),1);assert.equal(x.run('state.memories.length'),2);assert.equal(x.run('state.memories[1].approved'),false);
x.run('toggleMemory(state.memories[1].id)');assert.equal(x.run('state.memories[1].approved'),true);
x.run("go('feedback');submitFeedback({preventDefault(){},currentTarget:{reset(){}}})");assert.equal(x.run('state.feedback.length'),1);
x=boot();assert.equal(x.run('state.trip.name'),'Saved Goa trip');assert.equal(x.run('state.activities.length'),2);assert.equal(x.run('state.savedPlaces.length'),1);assert.equal(x.run('state.issues.length'),1);assert.equal(x.run('state.feedback.length'),1);assert.equal(x.run('state.memories[1].approved'),true);
console.log('PR-007 smoke tests passed: legacy state retained, all seven route renderers, More navigation, Explore filter/save/add, assistant prompts/custom question, issue recording, retrospective, memory approval, feedback, persistence across reload.');
