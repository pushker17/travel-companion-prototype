// Node-only contract and rendered-markup tests; browser layout is a separate acceptance gate.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync(__dirname+'/../js/app.js','utf8'),dataKey='travelCompanion.pr004.v1',uiKey='travelCompanion.ui.v1';
const date=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const now=new Date(),start=new Date(now);start.setDate(now.getDate()-3);const end=new Date(start);end.setDate(start.getDate()+11);
const storage={[dataKey]:JSON.stringify({schemaVersion:1,trip:{id:'stable-trip',name:'Goa trip',destination:'Goa',travellerType:'family',startDate:date(start),endDate:date(end)},activities:[{id:'a1',title:'Visit Fort Aguada',status:'Planned',dayDate:date(now),startTime:'10:00',durationMinutes:120},{id:'a2',title:'Beach break',status:'Postponed',dayDate:date(now),startTime:'14:00',durationMinutes:90}],tripArchive:[],savedPlaces:[{id:'p1',name:'Candolim Beach'}],issues:[{id:'i',tripId:'stable-trip',category:'Transport',status:'Resolved'}],retrospectives:[{id:'r',tripId:'stable-trip',rating:'5',wentWell:'Enjoyed Goa',createdAt:'2026-12-25'}],feedback:[{id:'f',rating:'4',category:'User experience',missing:'Good trip planner',createdAt:'2026-12-25'}],memories:[{id:'m1',approved:true,text:'Allow breaks',source:'Goa'},{id:'m2',approved:false,text:'Try museums',source:'Goa'}]})};
const original=storage[dataKey];
function boot(){
 let html='',fields={},details=[],buttons=[],fail=false;
 const node=()=>({value:'',hidden:false,open:false,checked:false,dataset:{},classList:{toggle(){}},setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]},focus(){},querySelector(){return {focus(){}}},scrollIntoView(){this.scrolled=true;}});
 const content={get innerHTML(){return html},set innerHTML(v){html=v;fields={};details=[];buttons=[];
  for(const match of v.matchAll(/<details\b([^>]*)>/g)){const attrs=match[1],el=node();el.tagName='DETAILS';el.open=/\bopen\s*$/.test(attrs.trim());el.dataset.sectionKey=attrs.match(/data-section-key="([^"]+)"/)?.[1];const id=attrs.match(/id="([^"]+)"/)?.[1];if(id)fields[id]=el;if(/itinerary-day/.test(attrs))details.push(el);}
  for(const match of v.matchAll(/data-day-jump="(\d+)"/g)){const b=node();b.dataset.dayJump=match[1];buttons.push(b);}
 }};
 const fixed={content};const root={dataset:{},style:{setProperty(){}}};
 const doc={documentElement:root,getElementById:id=>fields[id]||(fixed[id]||=node()),querySelectorAll:selector=>selector==='[data-day-jump]'?buttons:selector==='.itinerary-day[data-section-key]'?details:[],addEventListener(){}};
 const win={scrollY:0,scrollTo({top}){this.scrollY=top},matchMedia(){return {matches:true,addEventListener(){}}}};
 const context={document:doc,window:win,localStorage:{getItem:k=>storage[k],setItem(k,v){if(fail&&k===uiKey)throw Error('quota');storage[k]=v}},console,alert(){},confirm(){return true},prompt(){return null}};
 context.URL=URL;vm.createContext(context);vm.runInContext(code,context);vm.runInContext("if(localTripAvailable()==='absent')entryGuest();else recoverGuest()",context);
 return {run:s=>vm.runInContext(s,context),get html(){return html},root,win,doc,getDetails:()=>details,fail:v=>fail=v};
}
let t=boot();let run=s=>t.run(s);
assert.equal(t.root.dataset.mode,'classic');assert.equal(t.root.dataset.theme,'light');
run("go('trip')");assert.equal(run('dayGroups().length'),12);
assert.equal(run('focusedDay()'),date(now),'current day initially selected');assert.match(t.html,/Today/);assert.match(t.html,/1 postponed/);assert.equal((t.html.match(/id="focusedDay"/g)||[]).length,1);
run('jumpToDay(5)');assert.equal(run('focusedDay()'),date(new Date(start.getFullYear(),start.getMonth(),start.getDate()+5)));assert.doesNotMatch(t.html,/Beach break/);
run("setTripView('overview')");assert.equal((t.html.match(/class="day-summary"/g)||[]).length,12);assert.doesNotMatch(t.html,/id="focusedDay"/);
run('jumpToDay(4)');assert.equal((t.html.match(/id="focusedDay"/g)||[]).length,1);
t.win.scrollY=490;run("openGuide('aguada')");assert.equal(t.win.scrollY,0);assert.match(t.html,/← My Trip/);assert.match(t.html,/Visit at a glance/);assert.match(t.html,/Documented does not mean open now/);
t.win.scrollY=160;run("openGuide('candolim')");assert.match(t.html,/Previous guide/);run('closeGuide()');assert.equal(t.win.scrollY,160);assert.match(t.html,/Fort Aguada/);run('closeGuide()');assert.equal(run('current'),'trip');assert.equal(t.win.scrollY,490);assert.equal(run('focusedDay()'),date(new Date(start.getFullYear(),start.getMonth(),start.getDate()+4)));
run("go('explore');openGuide('candolim')");assert.match(t.html,/Know before you go/);assert.match(t.html,/Not verified|Documented/);
run("setGuideView('facilities')");assert.match(t.html,/Travel essentials/);run("setGuideView('nearby')");assert.match(t.html,/Explore nearby/);run("openGuide('aguada');closeGuide()");assert.equal(run('guideView'),'nearby');
run("rememberSection('memory:approved',true)");
run("go('feedback')");const draft=t.doc.getElementById('fbMissing');draft.value='Unsaved text';const before=t.html;
run("setRecordTab('feedback','history')");assert.equal(t.doc.getElementById('feedbackFormPanel').hidden,true);assert.equal(t.doc.getElementById('feedbackHistoryPanel').hidden,false);run("setRecordTab('feedback','form')");assert.equal(draft.value,'Unsaved text');
run("changeUiSetting('mode','comfort');changeUiSetting('theme','dark');changeUiSetting('motion',true)");
assert.equal(t.root.dataset.mode,'comfort');assert.equal(t.root.dataset.theme,'dark');assert.equal(t.root.dataset.text,'large');assert.equal(t.root.dataset.density,'comfortable');assert.equal(t.root.dataset.motion,'reduced');assert.equal(t.html,before);assert.equal(draft.value,'Unsaved text');
run("changeUiSetting('text','standard');changeUiSetting('density','compact');changeUiSetting('mode','INVALID')");
assert.equal(run('ui.mode'),'comfort');assert.equal(t.root.dataset.text,'standard');assert.equal(t.root.dataset.density,'compact');assert.equal(storage[dataKey],original,'appearance and navigation never write trip store');
t=boot();assert.equal(t.root.dataset.mode,'comfort');assert.equal(t.root.dataset.theme,'dark');run("go('trip')");assert.equal(run('focusedDay()'),date(new Date(start.getFullYear(),start.getMonth(),start.getDate()+4)));assert.equal((t.html.match(/id="focusedDay"/g)||[]).length,1);
run("changeUiSetting('mode','auto');changeUiSetting('theme','system')");assert.equal(t.root.dataset.mode,'family');assert.equal(t.root.dataset.theme,'dark');run("state.trip.travellerType='solo';applyUi()");assert.equal(t.root.dataset.mode,'solo');assert.equal(storage[dataKey],original);
run('resetUiSettings()');assert.equal(t.root.dataset.mode,'classic');assert.equal(t.root.dataset.theme,'light');assert.equal(run("sectionOpen('memory:approved')"),true);
t.fail(true);run("changeUiSetting('theme','dark')");assert.equal(t.root.dataset.theme,'dark');assert.equal(run('uiStorageFailed'),true);assert.equal(storage[dataKey],original);t.fail(false);
run("go('review')");assert.match(t.html,/Past retrospectives \(1\)/);assert.match(t.html,/Enjoyed Goa/);assert.match(t.html,/data-section-key="review-record:r"/);run("go('memory')");assert.match(t.html,/Approved memories \(1\)/);assert.match(t.html,/Awaiting approval \(1\)/);assert.match(t.html,/Try museums/);assert.match(t.html,/Revoke approval/);
storage[uiKey]='broken';t=boot();assert.equal(t.root.dataset.mode,'classic');assert.equal(run('state.feedback.length'),1);assert.equal(run('state.retrospectives.length'),1);assert.equal(storage[dataKey],original);
console.log('PR-009A smoke tests passed: 12-day focused navigation/current-day default, overview/jump/reload, scroll restoration and guide back-stack, always-visible availability, clean history tabs and unsaved drafts, mode presets and overrides, auto/system modes, storage isolation, failed/malformed preference storage and memory groups.');
