/* PR-009B: Self-explanatory guided journeys, built on consolidated PR-009A.
   Keeps the existing HTML shell, navigation, storage key and PR-004 feature flows. */
const content = document.getElementById('content');
const STORAGE_KEY = 'travelCompanion.pr004.v1';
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
let storageReadFailed=false,hadSavedData=false,demoMode=false,realSession=null;
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return blankState();
    hadSavedData=true;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.schemaVersion !== 1) throw new Error('Unsupported saved data version');
    return { ...clone(seed), ...parsed,
      trip: { ...clone(seed.trip), ...(parsed.trip || {}) },
      activities: Array.isArray(parsed.activities) ? parsed.activities : clone(seed.activities),
      savedPlaces: Array.isArray(parsed.savedPlaces) ? parsed.savedPlaces : [],
      issues: Array.isArray(parsed.issues) ? parsed.issues : [],
      retrospectives: Array.isArray(parsed.retrospectives) ? parsed.retrospectives : [],
      memories: Array.isArray(parsed.memories) ? parsed.memories : clone(seed.memories),
      feedback: Array.isArray(parsed.feedback) ? parsed.feedback : [],
      tripArchive: Array.isArray(parsed.tripArchive) ? parsed.tripArchive : []
    };
  } catch (err) {
    storageReadFailed=true;
    console.warn('Travel Companion: saved data could not be read; showing an empty protected view.', err);
    return blankState();
  }
}
let state = loadState();
let current = 'home';
let issue = '';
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
  { name: 'Reis Magos Fort', category: 'Historic attraction', icon: '🏛️', interest: 'sightseeing', duration: 90, family: true, solo: true }
];
const interestOptions = [
  ['sightseeing','Sightseeing'],['nature','Nature'],['adventure','Adventure'],['culture','Culture'],
  ['food','Food'],['shopping','Shopping'],['leisure','Beaches and leisure'],['relaxation','Relaxation']
];
function persist() {
  if(demoMode)return true; // Practice changes are never written to real travel storage.
  if(storageReadFailed){alert('Existing browser data could not be read. Changes are not saved to avoid overwriting it. Back up the existing site storage before recovery.');return false;}
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); return true; }
  catch (err) { console.error('Unable to save Travel Companion data.', err); alert('Your browser could not save this change. Check available site storage.'); return false; }
}
function id(prefix) { return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7); }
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
  transport:{name:'Goa Tourism · Getting around',url:'https://goa-tourism.com/getting-around/'}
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
 visit:'Suggested: 60–90 min. Check opening details, entry charges and physical access.'}
];
/* Catalogue links and inference are separate from factual fields. */
function guideByKey(key){return guideCatalog.find(g=>g.key===key);}
function guideForIndex(index){return guideCatalog.find(g=>g.index===index);}
function isGoaContext(){return /\b(goa|candolim|calangute|sinquerim|baga|panaji|panjim|bardez|aguada|verem|anjuna|vagator|arambol|mapusa|porvorim|margao|vasco|colva|palolem|reis magos)\b/i.test(String(state.trip.destination||''));}
function sourceLink(key,label){const s=guideSources[key];return s?`<a class="source-link" target="_blank" rel="noopener noreferrer" href="${esc(s.url)}">${esc(label||s.name)} ↗</a>`:'';}
function mapSearch(g,query=''){const q=[query,g.name,g.area,'Goa, India'].filter(Boolean).join(', ');return 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q);}
function mapLink(g,query,label){return `<a class="source-link" target="_blank" rel="noopener noreferrer" href="${esc(mapSearch(g,query))}">${esc(label)} ↗</a>`;}
function activityGuide(a){if(a.guideKey&&guideByKey(a.guideKey))return guideByKey(a.guideKey);return guideCatalog.find(g=>String(a.title||'').toLowerCase().includes(g.name.toLowerCase()));}
function historyActivities(){
  const collect=(trip,activities)=>activities.filter(a=>a&&a.status==='Completed'&&!(trip?.id==='demo-goa-001'&&['act-1','act-2','act-3'].includes(a.id)&&a.completionConfirmed!==true));
  return [...collect(state.trip,state.activities),...state.tripArchive.flatMap(x=>x&&Array.isArray(x.activities)?collect(x.trip,x.activities):[])];
}
function visitedGuideKeys(){return new Set(historyActivities().map(a=>activityGuide(a)?.key).filter(Boolean));}
function historyTags(){const result=new Set();historyActivities().forEach(a=>{const g=activityGuide(a);if(g)g.tags.forEach(t=>result.add(t));else if(interestOptions.some(pair=>pair[0]===a.category))result.add(a.category);});return result;}
function memoryTags(){
 const map={sightseeing:/\b(history|historical|heritage|fort|monument|museum|sightseeing|architecture)\b/i,culture:/\b(culture|heritage|museum|art|architecture)\b/i,nature:/\b(nature|wildlife|scenic|garden|hiking)\b/i,adventure:/\b(adventure|trekking|water sports|snorkelling|diving)\b/i,food:/\b(food|cuisine|dining|restaurant|seafood|lunch|meal)\b/i,shopping:/\b(shopping|market|souvenir)\b/i,leisure:/\b(beach|beaches|coast|sunset)\b/i,relaxation:/\b(relaxed|quiet|peaceful|slow|rest|downtime)\b/i};
 const result=new Set();
 for(const m of state.memories.filter(m=>m.approved===true)){const t=String(m.text||'');if(!/\b(love|loved|like|liked|enjoy|enjoyed|prefer|preferred|favourite|favorite|want|enjoyable)\b/i.test(t)||/\b(avoid|dislike|hate|not|never|too crowded|unsafe|bad)\b/i.test(t))continue;Object.entries(map).forEach(([key,regex])=>{if(regex.test(t))result.add(key)});}
 return result;
}
function labelInterest(tag){return interestOptions.find(x=>x[0]===tag)?.[1]||tag;}
function relatedGuides(anchor,mode){
 const visited=visitedGuideKeys(), completed=historyTags(), learned=memoryTags(), preferences=new Set(chosenInterests());
 const saved=new Set(state.savedPlaces.map(s=>String(s.name||'').toLowerCase()));
 const candidates=anchor.nearby.map(guideByKey).filter(Boolean).filter(g=>g.key!==anchor.key);
 if(mode==='new')return candidates.filter(g=>!visited.has(g.key)).map(g=>({...g,reason:g.theme!==anchor.theme?'A different type of experience from '+anchor.name:'Another place to discover in the North Goa area',visited:false}));
 return candidates.map(g=>{
  const fromHistory=g.tags.filter(t=>completed.has(t));
  const fromMemories=g.tags.filter(t=>learned.has(t));
  const fromPrefs=g.tags.filter(t=>preferences.has(t));
  const isSaved=saved.has(g.name.toLowerCase());
  const score=fromHistory.length*4+fromMemories.length*3+fromPrefs.length*2+(isSaved?3:0);
  let reason=fromHistory.length?'Matches activities you completed: '+fromHistory.map(labelInterest).join(', '):fromMemories.length?'Matches approved preferences in your travel memories: '+fromMemories.map(labelInterest).join(', '):isSaved?'You saved this place earlier':fromPrefs.length?'Matches your current trip interests: '+fromPrefs.map(labelInterest).join(', '):'No recorded preference match';
  return {...g,score,reason,visited:visited.has(g.key)};
 }).filter(g=>g.score>0).sort((a,b)=>b.score-a.score || Number(a.visited)-Number(b.visited));
}

function recommendPlaces() {
  const interests = chosenInterests();
  return placeSeed.map((p,index)=>{
    let score = interests.includes(p.interest) ? 3 : 0;
    if (state.trip.travellerType === 'family' && p.family) score += 1;
    if (state.trip.travellerType === 'solo' && p.solo) score += 1;
    if (state.trip.pace === 'relaxed' && p.duration <= 120) score += 1;
    return {...p, score, reason: interests.includes(p.interest) ? 'Matches your selected interests' : 'An additional idea to consider', key:index};
  }).filter(p=>p.score>0 && (!guideForIndex(p.key)||isGoaContext()||!state.trip.destination)).sort((a,b)=>b.score-a.score);
}
function feasibilityForDay(dayDate) {
  const dayActivities = state.activities.filter(a => (a.dayDate || '') === dayDate && !['Skipped','Postponed'].includes(a.status));
  const timed = dayActivities.filter(a=>/^([01]\d|2[0-3]):[0-5]\d$/.test(a.startTime||''))
    .map(a=>({...a,startMins:Number(a.startTime.slice(0,2))*60+Number(a.startTime.slice(3,5)),duration:Number(a.durationMinutes)||60}))
    .sort((a,b)=>a.startMins-b.startMins);
  const warnings=[];
  let latestEnd=-1, latestTitle='';
  timed.forEach(item=>{if(item.startMins<latestEnd)warnings.push('Possible time overlap: '+latestTitle+' and '+item.title+'.');if(item.startMins+item.duration>latestEnd){latestEnd=item.startMins+item.duration;latestTitle=item.title;}});
  const activityMinutes=dayActivities.reduce((sum,a)=>sum+(Number(a.durationMinutes)||60),0);
  const bufferMinutes=Math.max(0,dayActivities.length-1)*30;
  if(activityMinutes+bufferMinutes>600) warnings.push('This day may be too packed: activities plus 30-minute planning buffers exceed 10 hours.');
  if(dayActivities.length>=5) warnings.push('This day has '+dayActivities.length+' activities. Consider a slower pace or moving one activity.');
  return {warnings,activityMinutes,bufferMinutes,total:activityMinutes+bufferMinutes,count:dayActivities.length};
}
/* PR-009A: preferences and navigation metadata are separate from travel records. */
const UI_KEY='travelCompanion.ui.v1';
const UI_DEFAULTS={mode:'classic',theme:'light',text:'standard',density:'standard',motion:false};
const UI_CHOICES={mode:['classic','auto','family','solo','comfort','adventure'],theme:['light','dark','system'],text:['standard','large'],density:['standard','comfortable','compact']};
const MODE_NAMES={classic:'Classic teal',family:'Family experience',solo:'Solo experience',comfort:'Comfort experience',adventure:'Adventure experience'};
function readUi(){
 const result={...UI_DEFAULTS,sections:{},focusedDays:{},welcomeDone:hadSavedData,tourStep:0,tourStatus:'new'};
 try{
  const data=JSON.parse(localStorage.getItem(UI_KEY)||'null');
  if(data&&typeof data==='object'){
   for(const [key,list] of Object.entries(UI_CHOICES))if(list.includes(data[key]))result[key]=data[key];
   if(typeof data.motion==='boolean')result.motion=data.motion;
   if(typeof data.welcomeDone==='boolean')result.welcomeDone=data.welcomeDone;
   if(['new','paused','completed','skipped'].includes(data.tourStatus))result.tourStatus=data.tourStatus;
   if(Number.isInteger(data.tourStep)&&data.tourStep>=0&&data.tourStep<6)result.tourStep=data.tourStep;
   if(data.focusedDays&&typeof data.focusedDays==='object')for(const [key,value] of Object.entries(data.focusedDays).slice(-100))if(key.length<=240&&typeof value==='string'&&/^(?:\d{4}-\d{2}-\d{2}|__unassigned__|)$/.test(value))result.focusedDays[key]=value;
   if(data.sections&&typeof data.sections==='object')for(const [key,value] of Object.entries(data.sections).slice(-300))if(typeof value==='boolean'&&key.length<=240)result.sections[key]=value;
  }
 }catch(e){/* Bad preference metadata does not affect travel records. */}
 return result;
}
let ui=readUi(),uiStorageFailed=false;
function saveUi(){
 try{localStorage.setItem(UI_KEY,JSON.stringify(ui));uiStorageFailed=false;}
 catch(e){uiStorageFailed=true;}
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
 ui[key]=value;if(key==='mode'&&value!=='auto'){ui.text=value==='comfort'?'large':'standard';ui.density=['comfort','family'].includes(value)?'comfortable':value==='solo'?'compact':'standard';syncUiInputs();}saveUi();applyUi();
}
function resetUiSettings(){Object.assign(ui,UI_DEFAULTS);saveUi();syncUiInputs();applyUi();}
function openUiSettings(){syncUiInputs();applyUi();const dialog=document.getElementById('uiSettings');if(dialog?.showModal&&!dialog.open)dialog.showModal();}
function closeUiSettings(){const dialog=document.getElementById('uiSettings');if(dialog?.close&&dialog.open)dialog.close();}
function sectionKey(scope,key){return scope+':'+encodeURIComponent(String(key??'')).slice(0,190);}
function sectionOpen(key,defaultOpen=false){return Object.prototype.hasOwnProperty.call(ui.sections,key)?ui.sections[key]:defaultOpen;}
function rememberSection(key,open){
 if(demoMode)return;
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
let tripView='day',tripSettingsTab='details',tripNotice='',sampleDay='',tripDirty=false;
function dayGroups(){
 const dates=dateRange(),keys=dates.map(dateKey),unassigned=state.activities.some(a=>!keys.includes(a.dayDate||''));
 return dates.length?[...dates.map(d=>({key:dateKey(d),label:displayDate(dateKey(d))})),...(unassigned?[{key:'__unassigned__',label:'Unassigned activities'}]:[])]:[{key:'',label:'Current plan (no dates yet)'}];
}
function focusKey(){return tripSectionKey('selectedDay');}
function focusedDay(groups=dayGroups()){
 const saved=demoMode?sampleDay:ui.focusedDays[focusKey()];
 return groups.some(d=>d.key===saved)?saved:currentDayKey(dateRange())||groups[0].key;
}
function rememberDay(key){
 if(demoMode){sampleDay=key;return;}
 const k=focusKey();delete ui.focusedDays[k];ui.focusedDays[k]=key;
 const keys=Object.keys(ui.focusedDays);if(keys.length>100)delete ui.focusedDays[keys[0]];saveUi();
}
function tripCanLeave(){return !tripDirty||confirm('Discard unsaved trip settings or activity details?');}
function setTripView(view){
 if(!['day','overview','settings'].includes(view))return;
 if(current==='trip'&&!tripCanLeave())return;
 tripDirty=false;tripNotice='';tripView=view;go('trip',false,false,true);
}
function jumpToDay(index){
 const groups=dayGroups();if(!Number.isInteger(index)||!groups[index]||!tripCanLeave())return;
 tripDirty=false;tripNotice='';rememberDay(groups[index].key);tripView='day';go('trip',false,false,true);
 document.getElementById('daySelect')?.focus?.({preventScroll:true});
}
function goToday(){const i=dayGroups().findIndex(d=>d.key===dateKey(new Date()));if(i>=0)jumpToDay(i);}
function updateDayButtons(){} // older disclosure listener is harmless on the focused view
function setAllDays(open){setTripView(open?'overview':'day');}
function setupTrip(){tripSettingsTab='details';setTripView('settings');}
function setSettingsTab(tab){if(!['details','build','manual'].includes(tab)||!tripCanLeave())return;tripDirty=false;tripSettingsTab=tab;tripView='settings';go('trip',false,false,true);}
function openManualForDay(){tripSettingsTab='manual';setTripView('settings');}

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
 {page:'memory',title:'Control what the app remembers',text:'Approve useful lessons, edit or remove them. You can also customise appearance using the header gear.',target:'memory-start'}
];
let tourActive=false,tourIndex=ui.tourStep;
function saveWelcome(){ui.welcomeDone=true;saveUi();}
function tourCoach(){
 if(!tourActive)return '';
 const step=guideSteps[tourIndex];
 return `<section class="coach" aria-label="Application tour"><div class="row"><span class="tag">Guided tour · ${tourIndex+1} of ${guideSteps.length}</span><button class="text-control" onclick="pauseTour('skipped')">Skip tour</button></div><div class="coach-progress" aria-hidden="true">${guideSteps.map((_,i)=>`<span class="${i<=tourIndex?'filled':''}"></span>`).join('')}</div><h2 id="coachTitle" tabindex="-1">${esc(step.title)}</h2><p>${esc(step.text)}</p>${current!==step.page?'<button class="btn" onclick="visitTourStep()">Show me this screen</button>':''}<div class="row"><button class="btn" onclick="moveTour(-1)" ${tourIndex===0?'disabled':''}>Back</button><button class="btn" onclick="pauseTour('paused')">Pause</button><button class="btn primary" onclick="moveTour(1)">${tourIndex===guideSteps.length-1?'Finish':'Next →'}</button></div></section>`;
}
function replaceCoach(){const el=document.getElementById('tourRegion');if(el)el.innerHTML=tourCoach();const b=document.getElementById('homeTourButton');if(b){b.textContent=ui.tourStatus==='paused'?'Resume guided tour':'Take a quick tour';b.setAttribute?.('onclick','beginTour('+(ui.tourStatus==='paused')+')');}highlightTour();}
function highlightTour(){
 document.querySelectorAll?.('.tour-highlight').forEach(el=>el.classList?.remove?.('tour-highlight'));
 if(tourActive&&current===guideSteps[tourIndex].page)document.querySelector?.('[data-tour="'+guideSteps[tourIndex].target+'"]')?.classList?.add?.('tour-highlight');
}
function beginTour(resume=false){
 if(activeRecordForm()&&!canDiscard(activeRecordForm()))return;
 if(current==='trip'&&!tripCanLeave())return;
 closeHelpCenter();saveWelcome();tourActive=true;tourIndex=resume?ui.tourStep:0;
 ui.tourStatus='paused';ui.tourStep=tourIndex;saveUi();visitTourStep(true);
}
function visitTourStep(force=false){if(force){tripDirty=false;const active=activeRecordForm();if(active){forms[active]={edit:null,notice:''};recordTabs[active]='form';}go(guideSteps[tourIndex].page,false,true,true);}else go(guideSteps[tourIndex].page,false,false,true);document.getElementById('coachTitle')?.focus?.();}
function pauseTour(status='paused'){tourActive=false;ui.tourStatus=status;ui.tourStep=tourIndex;saveUi();replaceCoach();}
function moveTour(delta){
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
 if(d.showModal&&!d.open)d.showModal();
}
function closeHelpCenter(){const d=document.getElementById('helpCenter');if(d?.open)d.close?.();}
function helpGo(p){closeHelpCenter();if(p==='trip')setupTrip();else go(p);}
function tourButton(){return `<button class="btn" id="homeTourButton" onclick="beginTour(${ui.tourStatus==='paused'})">${ui.tourStatus==='paused'?'Resume guided tour':'Take a quick tour'}</button>`;}
function chooseIntent(intent){
 saveWelcome();
 if(intent==='sample'){enterSample();return;}
 if(intent==='plan'){setupTrip();return;}
 if(intent==='travel'){if(current==='trip'&&!tripCanLeave())return;tripDirty=false;tripView='settings';tripSettingsTab='details';tripNotice='Already travelling? Enter your current destination and dates to open today’s plan. You can also Ask Companion for help now.';go('trip',false,false,true);return;}
 if(intent==='explore'){go('explore',false,false,true);return;}
 go('home',false,false,true);
}
function sampleState(){
 const sample=clone(seed),today=new Date(),base=new Date(today);base.setDate(today.getDate()-1);
 const dates=Array.from({length:4},(_,i)=>{const d=new Date(base);d.setDate(base.getDate()+i);return dateKey(d);});
 sample.trip={...sample.trip,id:'practice-goa',name:'Sample Goa getaway',startDate:dates[0],endDate:dates[3],dates:displayDate(dates[0])+' – '+displayDate(dates[3])};
 sample.activities=[['Hotel check-in','Completed',0,'10:00','leisure'],['Candolim Beach','Completed',0,'16:00','leisure','candolim'],['Fort Aguada','Planned',1,'09:00','sightseeing','aguada'],['Sinquerim Beach','Planned',1,'14:00','leisure','sinquerim'],['Local food experience','Planned',2,'12:00','food'],['Hotel checkout','Planned',3,'10:00','leisure']].map(([title,status,d,startTime,category,guideKey],i)=>({id:'practice-act-'+i,title,status,dayDate:dates[d],startTime,category,guideKey,durationMinutes:90}));
 sample.tripArchive=[{trip:{id:'practice-archived',name:'Earlier sample coastal trip',destination:'Goa'},activities:[{id:'practice-old-act',title:'Calangute Beach',guideKey:'calangute',status:'Completed',category:'leisure'}],archivedAt:'Example'}];
 sample.retrospectives=[{id:'practice-review',tripId:'practice-archived',tripName:'Earlier sample coastal trip',rating:'5',wentWell:'Enjoyed the coastal scenery.',improve:'Allow time for rest.',lesson:'I enjoyed beaches and relaxed mornings.',createdAt:'Example'}];
 sample.memories=[{id:'practice-memory',text:'I enjoyed beaches and relaxed mornings.',approved:true,source:'Sample completed trip',retrospectiveId:'practice-review',demo:true}];
 sample.savedPlaces=[{id:'practice-place',name:'Reis Magos Fort',category:'Historic attraction',guideKey:'reis'}];
 sample.issues=[{id:'practice-issue',tripId:sample.trip.id,category:'Transport delay',status:'Resolved',notes:'Sample: adjusted itinerary.',createdAt:'Example'}];
 return sample;
}
function resetJourneySession(){
 selectedGuideKey='';guideBackStack=[];nearbyMode='new';guideView='overview';exploreFilter='all';exploreMode='all';exploreList='ideas';assistantMessages=[];issue='';tripView='day';tripSettingsTab='details';tripNotice='';tripDirty=false;sampleDay='';routeScroll={};
 for(const k of ['review','feedback']){forms[k]={edit:null,notice:''};recordTabs[k]='form';}reviewStep=0;feedbackStep=0;
}
function enterSample(){
 if(demoMode){closeHelpCenter();go('home');return;}
 if(activeRecordForm()&&!canDiscard(activeRecordForm()))return;
 if(current==='trip'&&!tripCanLeave())return;
 closeHelpCenter();saveWelcome();realSession={state,assistantMessages,issue};demoMode=true;state=sampleState();resetJourneySession();go('home',false,true,true);
}
function exitSample(){
 if(!demoMode||!confirm('Exit the sample trip? All practice changes will be discarded. Your actual travel data is unchanged.'))return;
 const previous=realSession;demoMode=false;realSession=null;state=previous.state;resetJourneySession();assistantMessages=previous.assistantMessages;issue=previous.issue;go('home',false,true,true);
}
function tripStage(){
 const t=state.trip,now=dateKey(new Date());
 if(!t.destination||t.destination==='Destination to be confirmed'||!t.startDate||!t.endDate)return 'setup';
 if(now<t.startDate)return 'before';
 if(now>t.endDate)return 'after';
 return 'during';
}
function nextAction(){
 const stage=tripStage(),today=dateKey(new Date()),dates=dateRange(),valid=dates.map(dateKey);
 if(stage==='setup')return {title:'Set up your trip',text:'Add your destination, travel dates and interests so Companion can make useful suggestions.',action:'setupTrip()',label:'Set trip details'};
 if(stage==='after')return {title:'How was your trip?',text:state.retrospectives.some(r=>r.tripId===state.trip.id)?'Review your saved experience or start a new trip.':'Capture what you enjoyed and what you would do differently.',action:state.retrospectives.some(r=>r.tripId===state.trip.id)?"setTripView('settings')":"go('review')",label:state.retrospectives.some(r=>r.tripId===state.trip.id)?'Plan another trip':'Review my trip'};
 if(stage==='during')return {title:'What’s happening today?',text:'See your plan for today, track activities and get help if something changes.',action:'openToday()',label:'View today'};
 const empty=valid.find(k=>!state.activities.some(a=>a.dayDate===k&&a.status!=='Skipped'));
 if(empty)return {title:'Your plan needs a little more detail',text:'Day '+(valid.indexOf(empty)+1)+' has no planned activities. Explore ideas or generate suggestions.',action:'openDayIndex('+valid.indexOf(empty)+')',label:'Plan that day'};
 return {title:'Your itinerary is ready to review',text:'Check activity timings and planning warnings before you travel.',action:"setTripView('day')",label:'Review itinerary'};
}
function openDayIndex(i){jumpToDay(i);}
function openToday(){const i=dayGroups().findIndex(d=>d.key===dateKey(new Date()));if(i>=0)jumpToDay(i);else setTripView('day');}
function pageHome(){
 if(!ui.welcomeDone&&!hadSavedData&&!demoMode&&!tourActive){
  const choices=[['plan','▣','Plan a new trip','Choose dates and get a day-by-day plan'],['travel','⌖','I’m already travelling','Set your current trip and find practical help'],['explore','✦','Explore destinations','Get ideas and learn about places'],['sample','▷','Try a sample trip','Practise without touching your own data']];
  return `<section class="panel welcome-panel" data-tour="home-start"><div class="welcome-hero"><span class="welcome-compass" aria-hidden="true">✦</span><h2>Your journey, made easier.</h2><p>Plan, discover and get help at every stage of your trip.</p></div><h3>What would you like to do?</h3><div class="intent-grid">${choices.map(([key,icon,name,description])=>`<button class="intent-card" onclick="chooseIntent('${key}')"><span class="quick-icon" aria-hidden="true">${icon}</span><span><b>${name}</b><small>${description}</small></span><span aria-hidden="true">›</span></button>`).join('')}</div><div class="row welcome-actions">${tourButton()}<button class="text-control" onclick="chooseIntent('skip')">Skip for now</button></div><p class="footer">No account needed. Your records stay in this browser. Guides and assistance are not live travel services.</p></section>`;
 }
 const count=completedCount(),total=state.activities.length,percent=total?Math.round(count/total*100):0,stage=tripStage(),suggestion=nextAction();
 const next=state.activities.filter(a=>a.status==='Planned'&&(stage!=='during'||a.dayDate===dateKey(new Date()))).sort((a,b)=>(a.dayDate||'9999').localeCompare(b.dayDate||'9999')||(a.startTime||'99:99').localeCompare(b.startTime||'99:99')).slice(0,2);
 return `<div class="home-heading row" data-tour="home-start"><div><h2>${stage==='during'?'Enjoy your journey':stage==='after'?'Welcome back':'Where to next?'}</h2><p class="muted">${demoMode?'You are exploring a practice trip.':stage==='setup'?'Start with one simple step.':'Your Companion adapts to your trip stage.'}</p></div><button class="btn" onclick="openUiSettings()">⚙ Appearance</button></div>
 <section class="panel trip-hero guided-hero"><div><span class="tag">${stage==='setup'?'Getting started':stage==='before'?'Before your trip':stage==='during'?'Travelling now':'After your trip'}</span><h2>${esc(state.trip.name||'Your next trip')}</h2><p class="muted">${esc(state.trip.destination||'No destination yet')} · ${esc(state.trip.dates||'Dates not set')}</p><div class="hero-progress"><div class="row"><b>Trip progress</b><span id="progressLabel">${count} of ${total} activities</span></div><div class="progress"><span id="progressBar" style="width:${percent}%"></span></div></div><button class="btn primary" onclick="setTripView('day')">My trip →</button></div><div class="trip-art" aria-hidden="true"><div class="orb"><span>🧭</span></div></div></section>
 <section class="card next-best"><h3>${esc(suggestion.title)}</h3><p>${esc(suggestion.text)}</p><button class="btn primary" onclick="${suggestion.action}">${esc(suggestion.label)} →</button></section>
 ${next.length?`<section class="card compact-upcoming"><div class="row"><h3>${stage==='during'?'Today’s upcoming activities':'Coming up in your plan'}</h3><button class="btn" onclick="setTripView('day')">View plan</button></div>${next.map(a=>`<div class="next-item"><div class="time-chip">${esc(a.startTime||'TBD')}</div><div><b>${esc(a.title)}</b><div class="muted">${esc(a.dayDate?displayDate(a.dayDate):a.timing||'Not scheduled')}</div></div></div>`).join('')}</section>`:''}
 <div class="quick-grid"><button class="quick-card" onclick="go('explore')"><span class="quick-icon peach">⌖</span><strong>Explore places</strong><small>Stories and ideas</small></button><button class="quick-card" onclick="go('help')"><span class="quick-icon lilac">✦</span><strong>Ask Companion</strong><small>Help with your plans</small></button><button class="quick-card" onclick="openHelpCenter()"><span class="quick-icon">?</span><strong>How to use the app</strong><small>Help and guided tour</small></button></div>
 <div class="row welcome-actions">${demoMode?'':`<button class="btn" onclick="enterSample()">Try a sample trip</button>`}${tourButton()}</div><p class="footer">Your data stays in this browser. No live travel information is fetched.</p>`;
}
function pageTrip(){
 const dates=dateRange(),validDayKeys=dates.map(dateKey),grouped=dayGroups(),key=focusedDay(grouped),selected=grouped.findIndex(d=>d.key===key);
 const summaries=grouped.map((day,idx)=>{
  const items=day.key==='__unassigned__'?state.activities.filter(a=>!validDayKeys.includes(a.dayDate||'')):day.key?state.activities.filter(a=>a.dayDate===day.key):state.activities;
  const check=day.key&&day.key!=='__unassigned__'?feasibilityForDay(day.key):{warnings:[]};
  const complete=items.filter(a=>a.status==='Completed').length,skip=items.filter(a=>a.status==='Skipped').length,postpone=items.filter(a=>a.status==='Postponed').length;
  const name=day.key==='__unassigned__'?day.label:day.key?'Day '+(idx+1)+' · '+day.label:day.label;
  const today=day.key===dateKey(new Date())?' · Today':'';
  const summary=`${items.length} activities · ${complete} done${skip?' · '+skip+' skipped':''}${postpone?' · '+postpone+' postponed':''}${check.warnings.length?' · ⚠ '+check.warnings.length+' planning warning(s)':''}`;
  return {day,items,check,name:name+today,summary};
 });
 const active=summaries[selected],totalWarnings=summaries.reduce((n,x)=>n+x.check.warnings.length,0);
 const overview=summaries.map((d,i)=>`<button class="day-summary" onclick="jumpToDay(${i})"><span><b>${esc(d.name)}</b><small>${esc(d.summary)}</small></span><span aria-hidden="true">›</span></button>`).join('');
 const dayNav=`<div class="focused-day-nav"><button class="btn" aria-label="Previous day" onclick="jumpToDay(${selected-1})" ${selected<=0?'disabled':''}>‹</button><label class="day-selector" for="daySelect"><span class="sr-only">Select itinerary day</span><select class="field" id="daySelect" onchange="jumpToDay(Number(this.value))">${summaries.map((d,i)=>`<option value="${i}" ${i===selected?'selected':''}>${esc(d.name)}</option>`).join('')}</select></label><button class="btn" aria-label="Next day" onclick="jumpToDay(${selected+1})" ${selected>=grouped.length-1?'disabled':''}>›</button></div>`;
 const activeBody=`<div class="focused-day" id="focusedDay"><div class="row"><div><h3>${esc(active.name)}</h3><p class="muted">${esc(active.summary)}</p></div><button class="btn" onclick="openManualForDay()">+ Add activity</button></div>${active.check.warnings.map(w=>`<div class="callout">⚠ ${esc(w)}</div>`).join('')}${active.items.length?active.items.slice().sort((a,b)=>(a.startTime||'').localeCompare(b.startTime||'')).map(activityMarkup).join(''):'<div class="empty-state"><h3>Nothing planned yet</h3><p>Discover ideas or add an activity for this day.</p><button class="btn primary" onclick="go(&quot;explore&quot;)">Explore activities</button></div>'}</div>`;
  const interestChecks=interestOptions.map(([value,label])=>`<label style="display:inline-flex;align-items:center;gap:5px;margin:4px 10px 4px 0;font-size:13px"><input type="checkbox" name="tripInterest" value="${value}" ${chosenInterests().includes(value)?'checked':''}> ${label}</label>`).join('');

 const profile=`<div class="row"><button class="btn" type="button" onclick="startNewTrip()">+ New trip</button></div><label><b>Trip name</b><input class="field" id="tripName" value="${esc(state.trip.name)}"></label><label><b>Destination</b><input class="field" id="tripDestination" value="${esc(state.trip.destination||'')}" placeholder="e.g. Goa"></label><div class="grid"><label><b>Start date</b><input class="field" id="tripStartDate" type="date" value="${esc(state.trip.startDate||'')}"></label><label><b>End date</b><input class="field" id="tripEndDate" type="date" value="${esc(state.trip.endDate||'')}"></label></div><div class="grid"><label><b>Traveller type</b><select class="field" id="tripType"><option value="family" ${(state.trip.travellerType||'family')==='family'?'selected':''}>Family</option><option value="solo" ${state.trip.travellerType==='solo'?'selected':''}>Solo</option></select></label><label><b>Number of travellers</b><input class="field" id="travellerCount" type="number" min="1" max="20" value="${Number(state.trip.travellerCount)||1}"></label></div><div class="grid"><label><b>Travel pace</b><select class="field" id="tripPace"><option value="relaxed" ${state.trip.pace==='relaxed'?'selected':''}>Relaxed</option><option value="balanced" ${(state.trip.pace||'balanced')==='balanced'?'selected':''}>Balanced</option><option value="packed" ${state.trip.pace==='packed'?'selected':''}>Packed</option></select></label><label><b>Budget preference</b><select class="field" id="tripBudget"><option value="budget" ${state.trip.budgetRange==='budget'?'selected':''}>Budget-conscious</option><option value="moderate" ${(state.trip.budgetRange||'moderate')==='moderate'?'selected':''}>Moderate</option><option value="premium" ${state.trip.budgetRange==='premium'?'selected':''}>Premium</option></select></label></div><label><b>What do you enjoy?</b><div style="margin:5px 0 12px">${interestChecks}</div></label><div class="row"><button class="btn primary" onclick="savePlannerProfile()">Save trip preferences →</button><button class="btn" onclick="go('help')">Ask Companion</button></div>`;
 const builder=`<p class="muted">Generate a suggested itinerary from your saved dates and interests (up to 14 days). You can change every activity before travelling.</p><button class="btn primary" onclick="generateItinerary()">Generate day-wise itinerary</button> <button class="btn" onclick="go('explore')">Browse recommendations</button>`;
 const manual=`<label><span class="muted" style="font-size:12px">Activity name</span><input class="field" id="newActivity" placeholder="e.g. Visit a local market"></label><div class="grid"><label><span class="muted" style="font-size:12px">Start time</span><input class="field" id="newStartTime" type="time" value="10:00"></label><label><span class="muted" style="font-size:12px">Duration (minutes)</span><input class="field" id="newDuration" type="number" min="15" max="600" value="90"></label></div><label><span class="muted" style="font-size:12px">Day</span><select class="field" id="newDayDate">${dates.map((d,i)=>`<option value="${dateKey(d)}" ${key===dateKey(d)?'selected':''}>Day ${i+1} · ${displayDate(dateKey(d))}</option>`).join('')+(key==='__unassigned__'||!dates.length?'<option value="" selected>Unscheduled</option>':'')}</select></label><label><span class="muted" style="font-size:12px">Category</span><select class="field" id="newCategory">${interestOptions.map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select></label><button class="btn primary" onclick="addPlannedActivity()">Add activity</button>`;
 const nav=`<div class="view-tabs" data-tour="trip-nav" aria-label="Trip views">${[['day','Day view'],['overview','All days'],['settings','Trip settings']].map(([v,l])=>`<button class="filter-btn ${tripView===v?'active':''}" aria-pressed="${tripView===v}" onclick="setTripView('${v}')">${l}</button>`).join('')}</div>`;
 return `<section class="panel trip-panel"><div class="row"><div><h2>${esc(state.trip.name||'My Trip')}</h2><p class="muted">${esc(state.trip.destination||'Destination not set')} · ${esc(state.trip.dates||'Dates not set')}</p></div><button class="btn" onclick="openHelpCenter()">?</button></div><div class="trip-compact-progress"><b>${completedCount()} of ${state.activities.length} done</b><div class="progress"><span style="width:${state.activities.length?Math.round(completedCount()/state.activities.length*100):0}%"></span></div>${totalWarnings?`<button class="warning-link" onclick="setTripView('overview')">⚠ ${totalWarnings} planning warning(s) across your trip</button>`:''}</div>
 ${nav}
 ${tripNotice?`<div class="record-message" role="status">${esc(tripNotice)}</div>`:''}
 ${tripView==='day'?`<div class="day-nav">${dayNav}${grouped.some(d=>d.key===dateKey(new Date()))?'<button class="text-control" onclick="goToday()">Today</button>':''}</div>${!dates.length?'<div class="callout">Set travel dates in Trip settings to organise your plan by day. Your activities are preserved. <button class="btn" onclick="setupTrip()">Set dates</button></div>':''}${activeBody}`:tripView==='overview'?'<p class="muted">Choose any day to view its activities and warnings.</p><div class="day-overview">'+overview+'</div>':''}
 <div id="tripSettingsView" ${tripView==='settings'?'':'hidden'}><div class="view-tabs" aria-label="Trip settings">${[['details','Trip details'],['build','Build plan'],['manual','Add activity']].map(([v,l])=>`<button class="filter-btn ${tripSettingsTab===v?'active':''}" aria-pressed="${tripSettingsTab===v}" onclick="setSettingsTab('${v}')">${l}</button>`).join('')}</div><div class="card" ${tripSettingsTab==='details'?'':'hidden'}><h3>Trip details</h3><p class="muted">Choose where, when and how you want to travel.</p>${profile}</div><div class="card" ${tripSettingsTab==='build'?'':'hidden'}><h3>Build your itinerary</h3>${builder}<button class="btn" onclick="setSettingsTab('details')">Edit trip details</button></div><div class="card" ${tripSettingsTab==='manual'?'':'hidden'}><h3>Add your own activity</h3>${manual}</div></div>
 ${tripView!=='settings'?'<div class="row trip-secondary"><button class="btn" onclick="go(&quot;explore&quot;)">Explore places</button><button class="btn" onclick="go(&quot;review&quot;)">Review trip</button></div>':''}<p class="footer">Planning warnings use estimated durations and buffers, not live travel times.</p></section>`;
}

function activityMarkup(a) {
  const guide=activityGuide(a),i=state.activities.indexOf(a),outcome=['Skipped','Postponed'].includes(a.status);
  return `<div class="activity"><span style="flex:1;min-width:130px"><b>${esc(a.title)}</b><br><small class="muted">${esc(a.startTime||'Time not set')} · ${Number(a.durationMinutes)||60} min · ${esc(a.category||'activity')}</small>${outcome&&a.statusReason?`<br><small class="muted">${esc(a.statusReason)}</small>`:''}</span><span class="tag">${esc(a.status)}</span>${guide?`<button class="btn" onclick="openGuide('${guide.key}')">View guide</button>`:''}<button class="btn primary" type="button" onclick="setActivityDone(${i})">${a.status==='Planned'?'Done':'Reopen'}</button><details class="activity-options"><summary>More actions</summary><div class="activity-option-buttons">${a.status==='Planned'?`<button class="btn" type="button" onclick="changeActivityOutcome(${i},'Skipped')">Skip</button><button class="btn" type="button" onclick="changeActivityOutcome(${i},'Postponed')">Postpone</button>`:''}${a.status==='Postponed'?`<button class="btn" type="button" onclick="rescheduleActivity(${i})">Reschedule</button>`:''}<button class="btn" type="button" onclick="editActivityByIndex(${i})">Edit</button><button class="btn" type="button" onclick="deleteActivityByIndex(${i})">Delete</button></div></details></div>`;
}
function editActivityByIndex(index){const a=state.activities[index];if(a)editActivity(a.id);}
function deleteActivityByIndex(index){const a=state.activities[index];if(a)deleteActivity(a.id);}
function setActivityDone(index){const a=state.activities[index];if(a)toggleActivity(a.id,a.status==='Planned');}
function changeActivityOutcome(index,status){
 const a=state.activities[index];if(!a||a.status!=='Planned'||!['Skipped','Postponed'].includes(status))return;
 const reason=prompt(status==='Skipped'?'Why are you skipping this activity?':'Why are you postponing this activity?');
 if(reason===null)return;
 if(!reason.trim()||reason.trim().length>500){alert('Enter a reason between 1 and 500 characters.');return;}
 if(commitRecordChange(()=>{a.status=status;a.statusReason=reason.trim();a.completionConfirmed=false;a.statusChangedAt=new Date().toISOString();}))go('trip');
}
function rescheduleActivity(index){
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
let exploreFilter='all';
let exploreMode='all',exploreList='ideas',exploreLimit=6;
function setExploreList(view){if(!['ideas','saved'].includes(view))return;exploreList=view;selectedGuideKey='';go('explore',false,false,true);}
function moreExplore(){exploreLimit+=6;go('explore');}
function selectExploreFilter(key){exploreLimit=6;exploreFilter=key;selectedGuideKey='';guideBackStack=[];go('explore',false,false,true);}
function setExploreMode(mode){exploreLimit=6;exploreMode=mode;selectedGuideKey='';guideBackStack=[];go('explore',false,false,true);}
function openGuide(key){
 if(!guideByKey(key))return;
 if(current==='explore'&&selectedGuideKey===key)return;
 captureRouteScroll();guideBackStack.push({page:current,key:current==='explore'?selectedGuideKey:'',mode:nearbyMode,view:guideView});
 selectedGuideKey=key;nearbyMode='new';guideView='overview';go('explore',true,false,true);
}
function closeGuide(){
 captureRouteScroll();const previous=guideBackStack.pop();selectedGuideKey=previous?.key||'';nearbyMode=previous?.mode||'new';guideView=previous?.view||'overview';
 go(previous?.page||'explore',!!selectedGuideKey);
}
function selectNearby(mode){if(!['new','personal'].includes(mode))return;nearbyMode=mode;const target=document.getElementById('nearbyResults');if(target&&selectedGuideKey){target.innerHTML=nearbyMarkup(guideByKey(selectedGuideKey));const a=document.getElementById('nearbyNew'),b=document.getElementById('nearbyPersonal');[a,b].forEach((el,i)=>{if(el?.classList)el.classList.toggle('active',mode===(i?'personal':'new'));if(el?.setAttribute)el.setAttribute('aria-pressed',String(mode===(i?'personal':'new')));});}else go('explore');}
const guideStatus=(g)=>visitedGuideKeys().has(g.key)?'Visited':'Not recorded as visited';
function guideSaveText(g){return state.savedPlaces.some(x=>x.name===g.name)?'Saved ✓':'♡ Save place';}
function guideCard(g, compact=false){
 const p=placeSeed[g.index],reason=g.reason||'Read the story and practical visit information.';
 const saved=state.savedPlaces.some(x=>x.name===g.name);
 return `<article class="recommend-card guide-card"><button type="button" class="guide-visual ${g.theme}" onclick="openGuide('${g.key}')" aria-label="Read guide for ${esc(g.name)}"><span aria-hidden="true">${p.icon}</span><span class="visual-label">${g.theme==='heritage'?'Historic place':'Coastal escape'}</span></button><div class="recommend-body"><span class="muted">${esc(g.area)}</span><button class="guide-title" onclick="openGuide('${g.key}')">${esc(g.name)} <span aria-hidden="true">↗</span></button><p class="guide-reason">${esc(reason)}</p>${compact?`<span class="tag">${esc(g.visited?'Previously visited':'Not recorded as visited')}</span>`:''}<div class="recommend-actions"><button class="btn primary" onclick="openGuide('${g.key}')">View guide</button><button class="btn" onclick="savePlace(${g.index})" ${saved?'disabled':''}>${saved?'Saved ✓':'♡ Save'}</button></div></div></article>`;
}
function nearbyMarkup(g){
 const matches=relatedGuides(g,nearbyMode);
 const hasHistory=historyActivities().length>0||memoryTags().size>0||state.savedPlaces.length>0;
 return `<p class="muted guide-hint">${nearbyMode==='new'?'Explore places not recorded as completed in your travel history.':'Ranked by completed activities, approved positive travel memories, saved places and current trip preferences. '+(!hasHistory?'No confirmed visit history yet; current preferences are used.':'Complete your own activities and approve preferences to improve future suggestions.')}</p><div class="recommend-grid nearby-grid">${matches.length?matches.map(g=>guideCard(g,true)).join(''):`<div class="card"><b>${nearbyMode==='new'?'You have explored our available nearby catalogue.':'No matching preferences yet.'}</b><p class="muted">${nearbyMode==='new'?'Switch to Recommended for you to revisit a favourite.':'Add interests in My Trip or approve a preference in Travel Memory.'}</p><button class="btn" onclick="selectNearby('${nearbyMode==='new'?'personal':'new'}')">${nearbyMode==='new'?'Recommended for you':'Discover something new'}</button></div>`}</div>`;
}
function amenityCard(g,icon,title,item,query){
 const entry=item||['Not verified','No reliable place-specific information is available in our catalogue. Confirm locally before your visit.',null];
 return `<article class="essential-card"><div class="essential-head"><span aria-hidden="true">${icon}</span><b>${esc(title)}</b></div><span class="status-pill ${entry[0]==='Documented'?'documented':'unverified'}">${esc(entry[0])}</span><p>${esc(entry[1])}</p><div class="essential-links">${entry[2]?sourceLink(entry[2],'Source'):''}${query?mapLink(g,query,'Check nearby'):''}</div></article>`;
}
function pageDestinationGuide(g){
 const p=placeSeed[g.index],days=dateRange(),saved=state.savedPlaces.some(s=>s.name===g.name);
 const isCurrentGoa=isGoaContext();
 const arrivalOptions=days.map((d,i)=>`<option value="${dateKey(d)}" ${dateKey(d)===focusedDay()?'selected':''}>Day ${i+1} · ${esc(displayDate(dateKey(d)))}</option>`).join('');
 const availableSources=[...new Set([...g.sources,g.accessSource||'transport',...['parking','toilet','food','accessibility','essentials'].map(key=>g[key]?.[2]).filter(Boolean)])];
 const history=`<div class="insight-grid"><article class="card insight-history"><h4>History &amp; significance</h4><p>${esc(g.history)}</p></article><article class="card"><h4>Why it is famous</h4><p>${esc(g.famous)}</p><h4>Did you know?</h4><p>${esc(g.fact)}</p></article></div><p class="source-trail">${g.sources.map(k=>sourceLink(k)).join(' · ')}</p>`;
 const essentials=`<p class="muted guide-hint">Documented = reported in a source, not a live guarantee. A place-specific availability check is still needed.</p><div class="essentials-grid">
   ${amenityCard(g,'🚕','Transport',['Regional guidance',g.access,g.accessSource||'transport'],'transport bus stop taxi')}
   ${amenityCard(g,'🅿️','Parking',g.parking,'parking')}
   ${amenityCard(g,'🍽️','Eateries',g.food,'restaurants')}
   ${amenityCard(g,'🚻','Toilets',g.toilet,'public toilets')}
   ${amenityCard(g,'♿','Accessibility',g.accessibility,'accessible entrance')}
   ${amenityCard(g,'ℹ️','Other essentials',g.essentials,'pharmacy ATM medical services')}
  </div><div class="card visit-tip"><b>Planning your visit</b><p>${esc(g.visit)}</p><p class="muted">Opening hours, fees, lifeguard coverage, traffic and real-time conditions are not verified.</p></div>`;
 const nearby=`<p class="muted guide-hint">Curated nearby area suggestions, not measured route distances or live availability.</p><div class="guide-tabs" aria-label="Nearby recommendation category"><button id="nearbyNew" class="filter-btn ${nearbyMode==='new'?'active':''}" aria-pressed="${nearbyMode==='new'}" onclick="selectNearby('new')">Discover something new</button><button id="nearbyPersonal" class="filter-btn ${nearbyMode==='personal'?'active':''}" aria-pressed="${nearbyMode==='personal'}" onclick="selectNearby('personal')">Recommended for you</button></div><div id="nearbyResults">${nearbyMarkup(g)}</div>`;
 const statusList=[['Transport','Regional guidance'],['Parking',g.parking?.[0]||'Not verified'],['Eateries',g.food?.[0]||'Not verified'],['Toilets',g.toilet?.[0]||'Not verified'],['Accessibility',g.accessibility?.[0]||'Not verified'],['Other essentials',g.essentials?.[0]||'Not verified']];
 return `<section class="panel guide-panel">
  <div class="guide-breadcrumb"><button class="btn" onclick="closeGuide()">← ${guideBackStack.at(-1)?.page==='trip'?'My Trip':guideBackStack.at(-1)?.key?'Previous guide':'Explore'}</button><span class="muted">Destination guide</span></div>
  <div class="destination-hero ${g.theme}"><div class="destination-hero-content"><span class="guide-hero-kicker">${esc(g.area)}, India</span><h2>${esc(g.name)}</h2><p>${esc(g.famous)}</p><div class="guide-tags">${g.tags.slice(0,3).map(t=>`<span class="tag">${esc(labelInterest(t))}</span>`).join('')}<span class="tag">${esc(guideStatus(g))}</span></div></div><span class="guide-hero-icon" aria-hidden="true">${p.icon}</span></div>
  <div class="guide-actions"><button class="btn primary" onclick="openGuidePlanner()">+ Add to itinerary</button><button class="btn" onclick="savePlace(${g.index})" ${saved?'disabled':''}>${guideSaveText(g)}</button><a class="btn" href="${esc(mapSearch(g))}" target="_blank" rel="noopener noreferrer">Open map ↗</a></div>
  <section id="guidePlanner" class="card guide-planner" hidden><h3>Add ${esc(g.name)} to My Trip</h3>${isCurrentGoa?'':'<div class="callout">This guide is for Goa, outside your current trip destination. Change the trip destination or explicitly confirm if you still want to add it.</div>'}<div class="grid"><label>Day<select class="field" id="guideDay"><option value="">Unscheduled</option>${arrivalOptions}</select></label><label>Start time (optional)<input type="time" class="field" id="guideTime"></label></div><label>Visit duration (minutes · estimate)<input class="field" type="number" id="guideDuration" min="15" max="600" value="${p.duration||90}"></label><button class="btn primary" onclick="addGuideToTrip('${g.key}')">Add activity</button><button class="btn" onclick="closeGuidePlanner()">Cancel</button></section>

  <div class="guide-status-overview"><h3>Visit at a glance</h3><div class="status-summary">${statusList.map(([name,status])=>`<div><b>${esc(name)}</b><span class="status-pill ${status==='Documented'?'documented':'unverified'}">${esc(status)}</span></div>`).join('')}</div><p class="muted">Documented does not mean open now. Opening hours, charges and current conditions are not verified. ${esc(g.visit)}</p></div>
  <div class="view-tabs" aria-label="Destination information">${[['overview','Overview'],['nearby','Nearby'],['facilities','Facilities & transport'],['sources','Sources']].map(([v,l])=>`<button class="filter-btn ${guideView===v?'active':''}" aria-pressed="${guideView===v}" onclick="setGuideView('${v}')">${l}</button>`).join('')}</div>
  <section class="guide-tab-content">${guideView==='overview'?`<h3>Know before you go</h3>${history}`:guideView==='nearby'?`<h3>Explore nearby</h3>${nearby}`:guideView==='facilities'?`<h3>Travel essentials</h3>${essentials}`:`<h3>Information sources and limitations</h3><ul>${availableSources.map(k=>`<li>${sourceLink(k)}</li>`).join('')}</ul><p class="muted">Curated source review: 25 December 2026. Publication dates vary. The app does not fetch current availability or transport data. Suggested visit durations are editable estimates. Maps open externally.</p>`}</section>
 </section>`;
}
function openGuidePlanner(){const el=document.getElementById('guidePlanner');if(el){el.hidden=false;if(el.scrollIntoView)el.scrollIntoView({block:'nearest',behavior:'smooth'});}}
function closeGuidePlanner(){const el=document.getElementById('guidePlanner');if(el)el.hidden=true;}
function addGuideToTrip(key){
 const g=guideByKey(key);if(!g)return;
 if(!isGoaContext()&&!confirm('This place is in Goa, but your current trip does not name Goa. Add anyway?'))return;
 const day=String(document.getElementById('guideDay')?.value||'');
 const time=String(document.getElementById('guideTime')?.value||'');
 const duration=Number(document.getElementById('guideDuration')?.value||placeSeed[g.index].duration);
 if(day&&!dateRange().some(d=>dateKey(d)===day)){alert('Choose a valid trip day.');return;}
 if(time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)){alert('Enter a valid time.');return;}
 if(!Number.isFinite(duration)||duration<15||duration>600){alert('Enter a visit duration from 15 to 600 minutes.');return;}
 if(state.activities.some(a=>activityGuide(a)?.key===key && (a.dayDate||'')===day)&&!confirm('This place is already on that day. Add another visit?'))return;
 const activity={id:id('act'),guideKey:key,title:g.name,dayDate:day,startTime:time,durationMinutes:Math.round(duration),category:placeSeed[g.index].interest,timing:(time||'Flexible time')+' · Destination guide',status:'Planned',recommendationReason:'Added from PR-008 destination guide'};
 state.activities.push(activity);
 if(!persist()){state.activities.pop();return;}
 selectedGuideKey='';rememberDay(day||'__unassigned__');tripView='day';go('trip',false,false,true);
}
function pageExplore(){
 if(selectedGuideKey&&guideByKey(selectedGuideKey))return pageDestinationGuide(guideByKey(selectedGuideKey));
 const recs=recommendPlaces(),filtered=exploreFilter==='all'?recs:recs.filter(p=>p.interest===exploreFilter);
 const filters=[['all','All ideas'],...interestOptions];
 const choices=filtered.filter(p=>exploreMode==='all'||(exploreMode==='guides'?!!guideForIndex(p.key):!guideForIndex(p.key)));
 return `<section class="panel"><h2>Explore ${esc(state.trip.destination||'your destination')}</h2><p class="muted">Discover worthwhile places, read their stories and plan your visit. ${isGoaContext()?'Curated North Goa destination guides are available.':'Detailed guides currently cover North Goa only. Other ideas are general activities, not verified venues.'}</p><div class="view-tabs" data-tour="explore-nav"><button class="filter-btn ${exploreList==='ideas'?'active':''}" aria-pressed="${exploreList==='ideas'}" onclick="setExploreList('ideas')">Discover</button><button class="filter-btn ${exploreList==='saved'?'active':''}" aria-pressed="${exploreList==='saved'}" onclick="setExploreList('saved')">Saved places (${state.savedPlaces.length})</button></div><div ${exploreList==='ideas'?'':'hidden'}><div class="card hero"><div class="row"><div><h3>Your travel style</h3><div class="muted">${esc(state.trip.travellerType||'family')} · ${esc(state.trip.pace||'balanced')} pace · ${chosenInterests().length} interests</div></div><button class="btn" onclick="setupTrip()">Edit preferences</button></div></div>
 <div class="guide-tabs"><button class="filter-btn ${exploreMode==='all'?'active':''}" onclick="setExploreMode('all')" aria-pressed="${exploreMode==='all'}">All ideas</button><button class="filter-btn ${exploreMode==='guides'?'active':''}" onclick="setExploreMode('guides')" aria-pressed="${exploreMode==='guides'}">Destination guides</button><button class="filter-btn ${exploreMode==='activities'?'active':''}" onclick="setExploreMode('activities')" aria-pressed="${exploreMode==='activities'}">Activity ideas</button></div>
 <div class="filter-row category-chips" aria-label="Filter activity ideas">${filters.map(([key,label])=>`<button class="filter-btn ${exploreFilter===key?'active':''}" aria-pressed="${exploreFilter===key}" onclick="selectExploreFilter('${key}')">${esc(label)}</button>`).join('')}</div><div class="row"><h3>Recommended activity ideas</h3><span class="tag">${choices.length} ideas</span></div>
 <div class="recommend-grid">${choices.slice(0,exploreLimit).map(p=>guideForIndex(p.key)?guideCard({...guideForIndex(p.key),reason:p.reason}):`<article class="recommend-card"><div class="recommend-visual ${esc(p.interest)}" aria-hidden="true">${p.icon}</div><div class="recommend-body"><span class="muted">${esc(p.category)} · approx. ${p.duration} min</span><h3>${esc(p.name)}</h3><p class="muted">${esc(p.reason)} · General activity, not a specific venue.</p><div class="recommend-actions"><button class="btn primary" onclick="addRecommendation(${p.key})">Add to trip</button><button class="btn" onclick="savePlace(${p.key})" ${state.savedPlaces.some(x=>x.name===p.name)?'disabled':''}>${state.savedPlaces.some(x=>x.name===p.name)?'Saved ✓':'♡ Save'}</button></div></div></article>`).join('')||'<p class="muted">No matching ideas. Try another category.</p>'}</div>${choices.length>exploreLimit?'<button class="btn" onclick="moreExplore()">Show more ideas</button>':''}</div>
 <section ${exploreList==='saved'?'':'hidden'} class="saved-list"><h3>Your saved places (${state.savedPlaces.length})</h3>${state.savedPlaces.length?state.savedPlaces.map(p=>{const g=guideCatalog.find(g=>g.name===p.name);return `<div class="place"><span>${esc(p.name)}</span><div class="row">${g?`<button class="btn" onclick="openGuide('${g.key}')">View guide</button>`:''}<button class="btn" onclick="removePlace('${esc(p.id)}')">Remove</button></div></div>`;}).join(''):'<p class="muted">Save a place to find it again later.</p>'}</section><p class="footer">Curated facts and regional suggestions; no live routes, opening hours or amenities checked.</p></section>`;
}
function assistantResponse(question) {
  const q=String(question||'').toLowerCase();
  const trip=state.trip;
  const activities=state.activities||[];
  const pending=activities.filter(a=>a.status==='Planned');
  const approved=(state.memories||[]).filter(m=>m.approved);
  if(/itinerary|schedule|plan|day/.test(q) && !/alternative|rain|weather|cancel|closed|change|delay|late|memory|memories|remember|learn/.test(q)) {
    const days=dateRange();
    const next=pending.slice().sort((a,b)=>(a.startTime||'').localeCompare(b.startTime||''))[0];
    return `I can help review your ${trip.destination||'trip'} plan. You currently have ${activities.length} activities, with ${pending.length} still planned across ${days.length||'your configured'} travel days. ${next?'One upcoming item is “'+next.title+'”'+(next.startTime?' at '+next.startTime:'')+'. ':''}Open My Trip to review timings and use the feasibility notes before confirming the schedule.`;
  }
  if(/alternative|rain|weather|cancel|closed|change|delay|late/.test(q)) {
    return `If a plan changes, first protect any fixed commitments and move flexible activities around them. For your ${trip.pace||'balanced'} pace, consider keeping a buffer between activities. I don't have live weather, traffic, venue availability or opening-hour data in this prototype, so please verify conditions before changing plans.`;
  }
  if(/family|child|kids|senior|slow|rest/.test(q)) {
    const memory=approved.length?` One approved travel memory to consider: “${approved[0].text}”`:' You can approve useful lessons in Travel Memory so they can inform future suggestions.';
    return `For a ${trip.travellerType==='solo'?'solo':'family'} trip, avoid stacking too many activities and leave time for meals, rest and unexpected delays. Your current pace is ${trip.pace||'balanced'}.${memory}`;
  }
  if(/recommend|explore|food|activity|place|visit/.test(q) && !/memory|memories|remember|learn/.test(q)) {
    return `Your current interests are ${(trip.interests||[]).join(', ')||'not yet selected'}. I can show sample ideas matched to these preferences. Choose Explore to review them and add suitable activities to your itinerary. The North Goa catalogue includes source-backed destination guides; generic activities and live availability remain unverified.`;
  }
  if(/memory|memories|remember|previous|last trip|learn/.test(q)) {
    return approved.length?`You have ${approved.length} approved travel ${approved.length===1?'memory':'memories'}. The first is: “${approved[0].text}” You can review or revoke approvals in Travel Memory.`:'There are no approved travel memories yet. After a trip, add a lesson in Trip Retrospective and approve it in Travel Memory when you want it used in future suggestions.';
  }
  return `I’m looking at your ${trip.destination||'current'} trip context. I can help you review the itinerary, think through alternatives, explore activity ideas or use approved travel memories. Tell me what you would like to change. Remember, this prototype uses local sample logic and does not connect to live travel services.`;
}
function pageHelp() {
  const history = state.issues.slice().reverse().map(x=>`<div class="step"><b>${esc(x.category)}</b> · ${esc(x.status)}<div class="muted" style="font-size:12px">${esc(x.createdAt)}${x.notes ? ' · '+esc(x.notes) : ''}</div></div>`).join('');
  const messages = assistantMessages.map(m=>`<div class="step message-bubble ${m.role==='user'?'user-message':'assistant-message'}" style="border:0;padding:10px 12px;margin:8px 0;border-radius:13px;max-width:92%;${m.role==='user'?'margin-left:auto':'margin-right:auto'}"><div style="font-size:10px;font-weight:800;letter-spacing:.08em;color:#176b87;margin-bottom:4px">${m.role==='user'?'YOU':'TRAVEL COMPANION'}</div><div>${esc(m.text)}</div></div>`).join('');
  return `<section class="panel" data-tour="ask-start"><div class="row" style="align-items:flex-start;flex-wrap:wrap"><div><h2>Ask Companion ✦</h2><p class="muted">A trip-aware place to think through plans, changes and travel questions.</p></div><span class="tag">Prototype assistant</span></div>
  <details class="card assistant-context" style="margin:14px 0"><summary>Trip context and progress</summary><div class="row"><div><div class="eyebrow">ACTIVE TRIP CONTEXT</div><h3 style="margin:4px 0">${esc(state.trip.name||'Your trip')}</h3><div class="muted" style="font-size:13px">${esc(state.trip.destination||'Destination not set')} · ${esc(state.trip.dates||'Dates to be planned')} · ${esc(state.trip.type||'Family trip')}</div></div><div class="big">🧭</div></div><div class="grid" style="margin-top:12px"><div><b>${state.activities.length}</b><div class="muted" style="font-size:11px">Total activities</div></div><div><b>${state.activities.filter(a=>a.status==='Completed').length}</b><div class="muted" style="font-size:11px">Completed</div></div></div></details>
  <div class="row" style="margin:12px 0 8px"><b>What can I help you with?</b><span class="muted" style="font-size:11px">Choose a prompt</span></div>
  <div class="grid" style="gap:8px"><button class="btn" style="text-align:left" onclick="quickAssistant('Review my itinerary and tell me what to watch for.')">🗓️ Review my itinerary</button><button class="btn" style="text-align:left" onclick="quickAssistant('Suggest alternatives if an activity changes.')">🔄 Suggest alternatives</button><button class="btn" style="text-align:left" onclick="quickAssistant('Recommend activities based on my interests.')">✨ Recommend activities</button><button class="btn" style="text-align:left" onclick="quickAssistant('Use my approved travel memories.')">♡ Use my travel memories</button></div>
  <div class="card" style="margin-top:14px;padding:12px"><div id="assistantMessages" style="max-height:360px;overflow:auto"><div class="step message-bubble assistant-message" style="border:0;padding:10px 12px;border-radius:13px"><div style="font-size:10px;font-weight:800;letter-spacing:.08em;color:#176b87;margin-bottom:4px">TRAVEL COMPANION</div>Hello! I can use your current trip details, planned activities and approved travel memories to help you think through your plans. What would you like help with?</div>${messages}</div><form onsubmit="sendAssistantMessage(event)" style="margin-top:10px"><label for="assistantInput" class="muted" style="font-size:12px">Ask about your trip</label><div class="row" style="align-items:stretch"><input class="field" style="margin:5px 0;flex:1;min-width:0" id="assistantInput" placeholder="e.g. Is my itinerary too packed?"><button class="btn primary" type="submit">Send</button></div></form><div class="muted" style="font-size:11px">Prototype responses use local rules and your saved trip context. No live AI, web search, bookings or emergency monitoring.</div></div>
  <details class="card"><summary>Change plans or record a travel problem</summary><div class="row" style="margin:16px 0 8px"><b>Quick actions</b></div><div class="grid"><button class="card" style="text-align:left;cursor:pointer" onclick="go('trip')"><div class="big">🧳</div><b>Modify itinerary</b><div class="muted" style="font-size:12px">Edit activities and timings</div></button><button class="card" style="text-align:left;cursor:pointer" onclick="go('explore')"><div class="big">📍</div><b>Explore ideas</b><div class="muted" style="font-size:12px">Browse sample recommendations</div></button></div>
  <div class="divider" style="margin:18px 0;border-top:1px solid #dce5e2"></div><div class="eyebrow">TRAVEL ISSUE SUPPORT</div><h3 style="margin-top:5px">Need help with a specific problem?</h3><p class="muted" style="font-size:13px">Record a sample issue and its outcome.</p><div class="grid">${[['🚕','Transport delay'],['🏨','Hotel or booking issue'],['🧳','Lost item'],['🗣️','Language barrier']].map(x=>`<button class="card" style="text-align:left;cursor:pointer" onclick="showIssue('${x[1]}')"><div class="big">${x[0]}</div><b>${x[1]}</b></button>`).join('')}</div><div id="issueResult" style="margin-top:14px">${issue?issueMarkup():''}</div>${disclosure('help:issues','Issue history ('+state.issues.length+')',history||'<p class="muted">No issues recorded yet.</p>',false,'issue-history','Previous problems and outcomes')}</details><div class="callout" style="margin-top:14px;font-size:13px">For emergencies or immediate danger, contact local emergency services. This assistant is not an emergency service and does not verify live travel conditions.</div></section>`;
}
function issueMarkup() {
  return `<div class="card"><b>Suggested steps for: ${esc(issue)}</b><div class="step">1. Confirm the latest status with the service provider or an official source.</div><div class="step">2. Keep your booking reference, contact details and trip information ready.</div><div class="step">3. Compare safe alternatives before changing your plan.</div><div class="step">4. Record what happened and whether the issue was resolved.</div><label><b>Notes (optional)</b><textarea class="field" id="issueNotes" placeholder="Add a short note about this issue..."></textarea></label><button class="btn primary" onclick="recordIssue('Resolved')">Resolved</button> <button class="btn" onclick="recordIssue('Partially resolved')">Partially resolved</button> <button class="btn" onclick="recordIssue('Unresolved')">Unresolved</button><p class="muted" style="font-size:12px;margin-top:10px">Sample guidance only. This prototype does not contact providers or verify live information.</p></div>`;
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
function renderRecordPage(kind){if(kind==='review')reviewStep=0;else feedbackStep=0;recordTabs[kind]=forms[kind].notice==='Record deleted.'?'history':'form';go(kind,false,true,true);}
function showRecordMessage(kind,message,error=false){
 const el=document.getElementById(kind+'Message');
 if(el){el.textContent=message;el.hidden=!message;el.classList.toggle('record-error',error);el.setAttribute('role',error?'alert':'status');if(error&&el.focus)el.focus();}
}
function clearFieldErrors(kind){for(const elId of Object.values(recordFields[kind])){const el=document.getElementById(elId);el?.removeAttribute?.('aria-invalid');}}
function fieldError(kind,key,message){if(kind==='review')setReviewStep(['tripId','rating'].includes(key)?0:['wentWell','improve'].includes(key)?1:2);else setFeedbackStep(['rating','category','traveller','feature'].includes(key)?0:1);const el=document.getElementById(recordFields[kind][key]);el?.setAttribute?.('aria-invalid','true');showRecordMessage(kind,message,true);el?.focus?.();return false;}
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
 return '<div class="record-actions"><button class="btn primary" type="submit">'+(edit?'Save changes':kind==='review'?'Save trip review':'Save feedback on this device')+'</button></div>';
}
const recordTabs={review:'form',feedback:'form'};
let reviewStep=0,feedbackStep=0;
function setFeedbackStep(n){if(![0,1].includes(n))return;feedbackStep=n;for(let i=0;i<2;i++){const el=document.getElementById('feedbackStep'+i);if(el)el.hidden=i!==n;}const label=document.getElementById('feedbackStepLabel');if(label)label.textContent='Step '+(n+1)+' of 2';document.getElementById('feedbackStep'+n)?.querySelector?.('input,select,textarea')?.focus?.();}
function nextFeedbackStep(){const v=formValues('feedback');if(!/^[1-5]$/.test(v.rating))return fieldError('feedback','rating','Choose a rating from 1 to 5.');for(const k of ['category','traveller','feature'])if(!feedbackOptions[k].includes(v[k]))return fieldError('feedback',k,'Please select a valid '+({category:'feedback category',traveller:'traveller type',feature:'feature'})[k]+'.');setFeedbackStep(1);}

function setReviewStep(n){if(!Number.isInteger(n)||n<0||n>2)return;reviewStep=n;for(let i=0;i<3;i++){const el=document.getElementById('reviewStep'+i);if(el)el.hidden=i!==n;}const label=document.getElementById('reviewStepLabel');if(label)label.textContent='Step '+(n+1)+' of 3';document.getElementById('reviewStep'+n)?.querySelector?.('input,select,textarea')?.focus?.();}
function nextReviewStep(){if(reviewStep===0){const v=formValues('review');if(!v.tripId)return fieldError('review','tripId','Select a trip.');if(!/^[1-5]$/.test(v.rating))return fieldError('review','rating','Choose a rating from 1 to 5.');}setReviewStep(reviewStep+1);}
function recordTabBar(kind){
 const selected=recordTabs[kind],count=state[listFor(kind)].length;
 return `<div class="record-tabs" aria-label="${kind==='review'?'Retrospective':'Feedback'} views"><button class="filter-btn ${selected==='form'?'active':''}" id="${kind}FormTab" aria-controls="${kind}FormPanel" aria-pressed="${selected==='form'}" type="button" onclick="setRecordTab('${kind}','form')">${forms[kind].edit!==null?'Edit record':kind==='review'?'New trip review':'New feedback'}</button><button class="filter-btn ${selected==='history'?'active':''}" id="${kind}HistoryTab" aria-controls="${kind}HistoryPanel" aria-pressed="${selected==='history'}" type="button" onclick="setRecordTab('${kind}','history')">History (${count})</button></div>`;
}
function setRecordTab(kind,view){
 if(!Object.hasOwn(recordTabs,kind)||!['form','history'].includes(view))return;
 recordTabs[kind]=view;
 for(const [key,name] of [['form','Form'],['history','History']]){
  const panel=document.getElementById(kind+name+'Panel'),button=document.getElementById(kind+name+'Tab');
  if(panel)panel.hidden=key!==view;if(button){button.classList?.toggle('active',key===view);button.setAttribute?.('aria-pressed',String(key===view));}
 }
}
function recordHistory(kind){
 const rows=state[listFor(kind)];
 const cards=rows.map((r,i)=>({r,i})).reverse().map(({r,i})=>{
  const title=kind==='review'?(r.tripName||tripLabel(r.tripId)):(r.category||r.feature||'Earlier feedback');
  const label=kind==='review'?'What went well':'Feedback';
  const detail=kind==='review'?r.wentWell:r.missing;
  const body='<dl><dt>'+label+'</dt><dd>'+esc(detail||'Not entered')+'</dd>'+ (kind==='review'?'<dt>Could improve</dt><dd>'+esc(r.improve||'Not entered')+'</dd><dt>Lesson</dt><dd>'+esc(r.lesson||'Not entered')+'</dd>':'<dt>Traveller / feature</dt><dd>'+esc([r.traveller,r.feature].filter(Boolean).join(' · ')||'Not recorded')+'</dd><dt>Would use again</dt><dd>'+esc(r.use||'Not recorded')+'</dd>'+(r.other?'<dt>Other comments</dt><dd>'+esc(r.other)+'</dd>':''))+'</dl><div class="record-actions"><button type="button" class="btn" onclick="editRecord(\''+kind+'\','+i+')">Edit</button><button type="button" class="btn danger" onclick="deleteRecord(\''+kind+'\','+i+')">Delete</button></div>';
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
function reviewTripChanged(){const x=document.getElementById('retroTrip')?.value;const target=document.getElementById('reviewIssues');if(target)target.innerHTML=reviewIssues(x);}
function pageReview(){
 const v=recordValue('review'),editing=forms.review.edit!==null;
 const trips=tripChoices().map(t=>[t.id,(t.name||'Unnamed trip')+(t.id===state.trip.id?' · Current trip':' · Archived trip')]);
 if(v.tripId&&!trips.some(t=>t[0]===v.tripId))trips.push([v.tripId,'Older trip (not in archive)']);
 return `<section class="panel record-panel" data-tour="review-start"><h2>Review your trip</h2><p class="muted">Reflect on a trip in three small steps. You decide which lessons to use later.</p>${recordTabBar('review')}<div id="reviewMessage" class="record-message" role="status" tabindex="-1" ${forms.review.notice?'':'hidden'}>${esc(forms.review.notice)}</div><div id="reviewFormPanel" ${recordTabs.review==='history'?'hidden':''}><div class="card record-form"><div class="row"><h3>${editing?'Edit trip review':'New trip review'}</h3><button class="btn" type="button" onclick="resetRecordForm('review')">${editing?'Cancel edit':'Clear form'}</button></div><p class="tag" id="reviewStepLabel">Step ${reviewStep+1} of 3</p><form id="reviewForm" novalidate onsubmit="saveRetrospective(event)">
 <div id="reviewStep0" ${reviewStep===0?'':'hidden'}><h3>Which trip are you reviewing?</h3><label for="retroTrip">Trip *</label><select id="retroTrip" class="field" required onchange="reviewTripChanged()">${optionMarkup(trips,v.tripId)}</select>${ratingMarkup('review',v)}<details class="card"><summary>Recorded issue outcomes</summary><div id="reviewIssues">${reviewIssues(v.tripId)}</div></details><button class="btn primary" type="button" onclick="nextReviewStep()">Next →</button></div>
 <div id="reviewStep1" ${reviewStep===1?'':'hidden'}><h3>Tell us about your experience</h3>${textareaMarkup('review','wentWell','What went well?',v.wentWell,2000,'e.g. The beach visit was a highlight...')}${textareaMarkup('review','improve','What could be improved?',v.improve,2000,'e.g. More time between activities...')}<p class="muted">You can skip a question if you have nothing to add.</p><div class="row"><button class="btn" type="button" onclick="setReviewStep(0)">Back</button><button class="btn primary" type="button" onclick="nextReviewStep()">Next →</button></div></div>
 <div id="reviewStep2" ${reviewStep===2?'':'hidden'}><h3>What should Companion remember?</h3>${textareaMarkup('review','lesson','Propose a lesson for next time',v.lesson,2000,'A useful lesson for next time...')}<p class="muted">Enter at least one reflection or lesson across these steps. Proposed lessons remain unapproved until you approve them.</p><button class="btn" type="button" onclick="setReviewStep(1)">Back</button>${recordActions('review')}</div></form></div></div><div id="reviewHistoryPanel" ${recordTabs.review==='form'?'hidden':''}>${recordHistory('review')}</div><p class="footer">Editing or deleting a review does not change approved lessons. Manage them separately in My travel preferences.</p><button class="btn" onclick="go('memory')">My travel preferences →</button></section>`;
}
function pageFeedback(){
 const v=recordValue('feedback'),editing=forms.feedback.edit!==null;
 return `<section class="panel record-panel"><h2>Help improve this app</h2><p class="muted">${demoMode?'Practice feedback is discarded on exit. Exit the sample to save actual feedback.':'Share honest feedback in two short steps. Your entries stay on this device and are not sent to the owner.'}</p>${recordTabBar('feedback')}<div id="feedbackMessage" class="record-message" role="status" tabindex="-1" ${forms.feedback.notice?'':'hidden'}>${esc(forms.feedback.notice)}</div><div id="feedbackFormPanel" ${recordTabs.feedback==='history'?'hidden':''}><div class="card record-form"><div class="row"><h3>${editing?'Edit feedback':'New feedback'}</h3><button class="btn" type="button" onclick="resetRecordForm('feedback')">${editing?'Cancel edit':'Clear form'}</button></div><p class="tag" id="feedbackStepLabel">Step ${feedbackStep+1} of 2</p><form id="feedbackForm" novalidate onsubmit="submitFeedback(event)">
 <div id="feedbackStep0" ${feedbackStep===0?'':'hidden'}><h3>Tell us about your experience</h3>${ratingMarkup('feedback',v)}${feedbackSelect('category','Feedback category',v)}${feedbackSelect('traveller','Which best describes you?',v)}${feedbackSelect('feature','Which feature would you use most?',v)}<button class="btn primary" type="button" onclick="nextFeedbackStep()">Next →</button></div>
 <div id="feedbackStep1" ${feedbackStep===1?'':'hidden'}><h3>What should we improve?</h3>${textareaMarkup('feedback','missing','What is confusing or missing?',v.missing,1000,'Tell us what you would change...',true)}<p class="muted form-hint">10–1,000 characters.</p>${feedbackSelect('use','Would you use this on your next trip?',v)}${textareaMarkup('feedback','other','Any other comments? (optional)',v.other,1000,'Optional')}<button class="btn" type="button" onclick="setFeedbackStep(0)">Back</button>${recordActions('feedback')}</div></form></div></div><div id="feedbackHistoryPanel" ${recordTabs.feedback==='form'?'hidden':''}>${recordHistory('feedback')}</div><details class="card record-history"><summary>Keep a backup of your data</summary><p class="muted">Download a local JSON copy of trips, feedback, memories and other saved records. It may contain private details; store it safely. This is a backup, not an import feature.</p><button type="button" class="btn" onclick="exportLocalData()" ${demoMode?'disabled':''}>Export local data</button></details><p class="footer">Do not enter sensitive personal information. Feedback is not transmitted to the product owner.</p></section>`;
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
 forms[kind]={edit:null,notice:demoMode?(kind==='feedback'?'Practice feedback recorded for this session. It will be discarded on exit.':newLesson?'Practice trip review recorded. Your sample lesson is awaiting approval.':'Practice trip review recorded for this session.'):(kind==='feedback'?'Feedback saved on this device.':newLesson?'Trip review saved. Your proposed lesson is awaiting approval.':'Trip review saved.')};
 renderRecordPage(kind);return true;
}
function saveRetrospective(event){return saveRecord('review',event);}
function submitFeedback(event){return saveRecord('feedback',event);}
function exportLocalData(){
 if(demoMode){alert('Practice data is temporary. Exit the sample trip to export your real travel data.');return;}
 if(!confirm('Download a local backup? It includes private travel records, feedback and memories.'))return;
 if(storageReadFailed){alert('The saved data could not be read. Use your browser developer tools to copy the existing storage value before recovering it.');return;}
 const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download='travel-companion-backup-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function pageMemory(){
 const groups=[{key:'approved',title:'Approved memories',rows:state.memories.filter(m=>m.approved)},{key:'pending',title:'Awaiting approval',rows:state.memories.filter(m=>!m.approved)}];
 const groupMarkup=groups.map(group=>{
  const cards=group.rows.map((m,i)=>{
   const index=state.memories.indexOf(m);
   const body=`<p class="memory-full">${esc(m.text)}</p><p class="muted">Source: ${esc(m.source||'Not recorded')}</p><div class="record-actions"><button class="btn ${m.approved?'':'primary'}" onclick="memoryAction(${index},'toggle')">${m.approved?'Revoke approval':'Approve lesson'}</button><button class="btn" onclick="memoryAction(${index},'edit')">Edit</button><button class="btn danger" onclick="memoryAction(${index},'delete')">Delete</button></div>`;
   const title=String(m.text||'Empty lesson');return disclosure(sectionKey('memory-item',m.id||index),esc(title.length>100?title.slice(0,100)+'…':title),body,false,'memory-item',esc((m.demo?'Example · ':'')+(m.source||'Travel memory')));
  }).join('');
  return disclosure('memory:'+group.key,group.title+' ('+group.rows.length+')',cards||'<p class="muted">No memories in this category.</p>',group.key==='pending'||group.rows.length>0,'memory-group');
 }).join('');
 return `<section class="panel" data-tour="memory-start"><h2>My travel preferences</h2><p class="muted">Only lessons you approve can be used for future suggestions. Expand a category or lesson to manage it.</p>${state.memories.length?groupMarkup:'<div class="empty-state"><h3>Make future trips more personal</h3><p>Review a trip and save a lesson. Choose whether to approve it for future suggestions.</p><button class="btn primary" onclick="go(\'review\')">Review a trip</button></div>'}<div class="callout" style="margin-top:12px;font-size:13px">Memory is stored locally in this browser only. It is not shared across devices or accounts.</div></section>`;
}
function memoryAction(index,action){const m=state.memories[index];if(!m)return;if(action==='toggle'){rememberSection('memory:'+(m.approved?'pending':'approved'),true);toggleMemory(m.id);}else if(action==='edit')editMemory(m.id);else if(action==='delete')deleteMemory(m.id);}
let assistantMessages = [];
function quickAssistant(promptText) {
  assistantMessages.push({role:'user',text:promptText});
  assistantMessages.push({role:'assistant',text:assistantResponse(promptText)});
  go('help');
}
function sendAssistantMessage(event) {
  event.preventDefault();
  const input=document.getElementById('assistantInput');
  const question=(input?.value||'').trim();
  if(!question){alert('Enter a question first.');return;}
  if(question.length>1000){alert('Keep your question within 1,000 characters.');return;}
  assistantMessages.push({role:'user',text:question});
  assistantMessages.push({role:'assistant',text:assistantResponse(question)});
  go('help');
  const box=document.getElementById('assistantMessages');
  if(box)box.scrollTop=box.scrollHeight;
}
const pages = { home: pageHome, trip: pageTrip, explore: pageExplore, help: pageHelp, review: pageReview, memory: pageMemory, feedback: pageFeedback };
function toggleMore(force) {
  const menu=document.getElementById('mobileMore'), button=document.getElementById('moreButton');
  if (!menu || !button) return;
  const show=typeof force==='boolean'?force:menu.hidden;
  menu.hidden=!show;
  if(button.setAttribute)button.setAttribute('aria-expanded',String(show));
}
function go(p,preserveGuide=false,forceRecordRender=false,forceTop=false) {
  if(!pages[p])return false;
  if(current==='trip'&&tripDirty&&!forceRecordRender&&!tripCanLeave())return false;
  tripDirty=false;
  const active=activeRecordForm();
  if(active&&!forceRecordRender){if(!canDiscard(active))return false;forms[active]={edit:null,notice:''};if(active==='review')reviewStep=0;else feedbackStep=0;}
  captureRouteScroll();
  if(p==='explore'&&current!=='explore'&&!preserveGuide)selectedGuideKey='';
  if(p!=='explore')guideBackStack=[];
  if(['review','feedback'].includes(p)&&current!==p){recordTabs[p]='form';if(p==='review')reviewStep=0;else feedbackStep=0;}
  if(p!=='home'&&!ui.welcomeDone)saveWelcome();
  const priorRoute=renderedRoute;current=p;renderedRoute=routeKey(p); content.innerHTML=(storageReadFailed?'<div class="callout" role="alert">Saved data could not be read. Saving is disabled to protect existing browser storage. Do not clear site data until you have backed it up.</div>':'')+(demoMode?'<div class="sample-banner" role="status"><div><b>Sample trip · practice mode</b><small>Changes are temporary and never affect your real trips.</small></div><button class="btn" onclick="exitSample()">Exit sample</button></div>':'')+'<div id="tourRegion">'+tourCoach()+'</div>'+pages[p]();
  document.querySelectorAll('[data-page]').forEach(b=>{
    const active=b.dataset.page===p; b.classList.toggle('active',active);
    if(b.setAttribute)b.setAttribute('aria-current',active?'page':'false');
  });
  const desktopMore=document.getElementById('desktopMore');if(desktopMore&&['review','memory','feedback'].includes(p))desktopMore.open=true;
  const more=document.getElementById('moreButton');
  if(more && more.classList)more.classList.toggle('active',['review','memory','feedback'].includes(p));
  toggleMore(false);
  applyUi();refreshHeaderOffset();restoreRouteScroll(renderedRoute,forceTop);highlightTour();if(forceTop||priorRoute!==renderedRoute){const heading=document.querySelector?.('#content h2');heading?.setAttribute?.('tabindex','-1');heading?.focus?.({preventScroll:true});}return true;
}
function savePlannerProfile() {
  const name=document.getElementById('tripName').value.trim();
  const destination=document.getElementById('tripDestination').value.trim();
  const startDate=document.getElementById('tripStartDate').value;
  const endDate=document.getElementById('tripEndDate').value;
  const travellerCount=Number(document.getElementById('travellerCount').value);
  if(!Number.isInteger(travellerCount)||travellerCount<1||travellerCount>20){alert('Enter a whole number of travellers from 1 to 20.');return false;}
  if(name.length>120||destination.length>120){alert('Trip name and destination must be at most 120 characters.');return false;}
  if((startDate&&!endDate)||(!startDate&&endDate)){alert('Enter both start and end dates.');return false;}
  if(startDate && endDate && endDate<startDate){alert('End date must be on or after the start date.');return false;}
  if(startDate && endDate && dateRangeCount(startDate,endDate)>31){alert('For this prototype, a trip can be up to 31 days.');return false;}
  const interests=Array.from(document.querySelectorAll('input[name="tripInterest"]:checked')).map(x=>x.value);
  if(!commitRecordChange(()=>{state.trip={...state.trip,name:name||'My trip',destination:destination||'Destination to be confirmed',startDate,endDate,dates:startDate&&endDate?displayDate(startDate)+' – '+displayDate(endDate):'',type:document.getElementById('tripType').value==='family'?'Family trip':'Solo trip',travellerType:document.getElementById('tripType').value,travellerCount,pace:document.getElementById('tripPace').value,budgetRange:document.getElementById('tripBudget').value,interests};
  if(startDate && endDate) state.activities.forEach(a=>{if(!a.dayDate)a.dayDate=startDate;});
  }))return false;tripDirty=false;tripView='settings';tripSettingsTab='build';tripNotice='Trip details saved. Build a suggested plan or add your own activities.';go('trip',false,false,true);return true;
}
function dateRangeCount(start,end){return Math.floor((new Date(end+'T12:00:00')-new Date(start+'T12:00:00'))/86400000)+1;}
function startNewTrip(){
 if(!confirm('Start a new trip? Your current saved trip and activities will be archived on this device.'))return;
 if(!commitRecordChange(()=>{if(state.trip.destination||state.activities.length)state.tripArchive.push({trip:clone(state.trip),activities:clone(state.activities),archivedAt:new Date().toISOString()});state.trip=blankState().trip;state.activities=[];}))return;
 tripDirty=false;assistantMessages=[];selectedGuideKey='';exploreFilter='all';tripView='settings';tripSettingsTab='details';tripNotice='';go('trip',false,false,true);
}
function generateItinerary() {
  const start=document.getElementById('tripStartDate').value, end=document.getElementById('tripEndDate').value;
  if(!start||!end){alert('Add both trip dates and save your trip preferences before generating an itinerary.');return;}
  if(end<start){alert('End date must be on or after the start date.');return;}
  const count=dateRangeCount(start,end);if(count>14){alert('The first planner version supports automatic itinerary generation for trips of up to 14 days.');return;}
  if(!savePlannerProfile())return;
  if(!confirm('Generate a new suggested itinerary? Existing activities will be kept and the generated suggestions will be added.'))return;
  const originalCount=state.activities.length;
  const recs=recommendPlaces();
  const perDay=state.trip.pace==='relaxed'?2:state.trip.pace==='packed'?3:2;
  const times=perDay===3?['09:30','13:30','17:00']:['10:00','15:00'];
  const selected=recs.length?recs:[placeSeed[2],placeSeed[3]];
  for(let day=0;day<count;day++){
    const date=new Date(start+'T12:00:00');date.setDate(date.getDate()+day);const key=dateKey(date);
    for(let slot=0;slot<perDay;slot++){
      const p=selected[(day*perDay+slot)%selected.length];
      state.activities.push({id:id('act'),title:p.name,guideKey:guideForIndex(p.key)?.key||undefined,category:p.interest||'sightseeing',dayDate:key,startTime:times[slot],durationMinutes:p.duration||90,timing:(slot===0?'Morning':slot===1?'Afternoon':'Evening')+' · Suggested',status:'Planned',recommendationReason:p.reason||'Suggested from your trip profile',generated:true});
    }
  }
  if(!persist()){state.activities.splice(originalCount);return;}tripView='day';tripDirty=false;tripNotice='Your suggested itinerary is ready. Review each day and adjust activities before travelling.';go('trip',false,false,true);
}
function addPlannedActivity(){const title=document.getElementById('newActivity').value.trim();if(!title){alert('Enter an activity name first.');return;}const dayDate=document.getElementById('newDayDate').value;const startTime=document.getElementById('newStartTime').value;const durationMinutes=Math.max(15,Math.min(600,Number(document.getElementById('newDuration').value)||90));const category=document.getElementById('newCategory').value;if(dayDate&&!dateRange().some(d=>dateKey(d)===dayDate)){alert('Choose a valid trip day.');return;}if(title.length>200){alert('Activity name must be no more than 200 characters.');return;}state.activities.push({id:id('act'),title,dayDate,startTime,durationMinutes,category,timing:(startTime||'Time not set')+' · '+category,status:'Planned'});if(!persist()){state.activities.pop();return;}tripDirty=false;rememberDay(dayDate||(dateRange().length?'__unassigned__':''));tripView='day';tripNotice='Activity added. You can edit or mark it done from your day view.';go('trip',false,false,true);}
function addActivityForDay(dayDate){const title=prompt('Activity name:');if(!title||!title.trim())return;const time=prompt('Start time (24-hour HH:MM):','10:00')||'';const duration=Number(prompt('Estimated duration in minutes:','90'))||90;if(time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)){alert('Please use HH:MM format.');return;}state.activities.push({id:id('act'),title:title.trim(),dayDate,startTime:time,durationMinutes:Math.max(15,Math.min(600,duration)),category:'activity',timing:time+' · activity',status:'Planned'});persist();go('trip');}
function addRecommendation(index){const p=placeSeed[index];if(!p)return;const dates=dateRange();const selected=focusedDay();const dayDate=selected==='__unassigned__'?'':selected;state.activities.push({id:id('act'),title:p.name,guideKey:guideForIndex(index)?.key||undefined,dayDate,startTime:'10:00',durationMinutes:p.duration||90,category:p.interest,timing:'10:00 · Suggested',status:'Planned',recommendationReason:p.reason||'Added from Explore'});if(!persist()){state.activities.pop();return;}tripView='day';alert('Added to your trip itinerary.');go('trip');}
function toggleActivity(activityId, checked) { const a=state.activities.find(x=>x.id===activityId); if(a&&commitRecordChange(()=>{a.status=checked?'Completed':'Planned';a.completionConfirmed=!!checked;a.statusReason='';a.statusChangedAt=new Date().toISOString();}))go('trip'); }
function saveTripDetails() { state.trip.name=document.getElementById('tripName').value.trim()||'My trip'; state.trip.dates=document.getElementById('tripDates').value.trim(); state.trip.type=document.getElementById('tripType').value; persist(); go('trip'); }
function addActivity() { const title=document.getElementById('newActivity').value.trim(); if(!title){alert('Enter an activity name first.');return;} state.activities.push({id:id('act'),title,timing:document.getElementById('newTiming').value.trim(),status:'Planned'});persist();go('trip'); }
function editActivity(activityId) { const a=state.activities.find(x=>x.id===activityId); if(!a)return; const title=prompt('Edit activity name:',a.title); if(title===null)return; if(!title.trim()){alert('Activity name cannot be empty.');return;} a.title=title.trim(); const timing=prompt('Edit activity timing:',a.startTime||a.timing||''); if(timing!==null){if(/^([01]\d|2[0-3]):[0-5]\d$/.test(timing.trim()))a.startTime=timing.trim();else a.timing=timing.trim();} const duration=prompt('Duration in minutes:',String(a.durationMinutes||90));if(duration!==null&&Number(duration)>0)a.durationMinutes=Math.min(600,Number(duration));persist();go('trip'); }
function deleteActivity(activityId) { if(!confirm('Delete this activity?'))return;state.activities=state.activities.filter(x=>x.id!==activityId);persist();go('trip'); }
function savePlace(i) { const p=placeSeed[i]; if(!p || state.savedPlaces.some(x=>x.name===p.name))return;state.savedPlaces.push({id:id('place'),name:p.name,category:p.category,guideKey:guideForIndex(i)?.key||undefined});persist();go('explore'); }
function removePlace(placeId) { state.savedPlaces=state.savedPlaces.filter(x=>x.id!==placeId);persist();go('explore'); }
function showIssue(v) { issue=v; const el=document.getElementById('issueResult'); if(el)el.innerHTML=issueMarkup(); }
function recordIssue(status) { if(!issue||!['Resolved','Partially resolved','Unresolved'].includes(status))return;const notes=document.getElementById('issueNotes')?.value.trim()||'';if(notes.length>2000){alert('Issue notes must be at most 2,000 characters.');return;}if(commitRecordChange(()=>state.issues.push({id:id('issue'),category:issue,status,notes,createdAt:new Date().toLocaleString(),tripId:state.trip.id}))){issue='';go('help');} }
function toggleMemory(memoryId) { const m=state.memories.find(x=>x.id===memoryId);if(m&&commitRecordChange(()=>{m.approved=!m.approved;}))go('memory'); }
function editMemory(memoryId) { const m=state.memories.find(x=>x.id===memoryId);if(!m)return;const value=prompt('Edit this travel lesson:',m.text);if(value===null)return;if(!value.trim()||value.trim().length>2000){alert('A memory must contain 1–2,000 characters.');return;}if(commitRecordChange(()=>{m.text=value.trim();}))go('memory'); }
function deleteMemory(memoryId) { if(!confirm('Delete this travel memory?'))return;if(commitRecordChange(()=>{state.memories=state.memories.filter(x=>x.id!==memoryId);}))go('memory'); }
document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.page==='explore'){selectedGuideKey='';guideBackStack=[];}if(b.dataset.page==='trip')setTripView('day');else go(b.dataset.page)}));
const moreButton=document.getElementById('moreButton');
if(moreButton && moreButton.addEventListener)moreButton.addEventListener('click',()=>toggleMore());
if(document.addEventListener)document.addEventListener('keydown',e=>{if(e.key==='Escape')toggleMore(false);});
if(window.addEventListener)window.addEventListener('beforeunload',e=>{const active=activeRecordForm();if((active&&formDirty(active))||(current==='trip'&&tripDirty)){e.preventDefault();e.returnValue='';}});
if(content?.addEventListener){content.addEventListener('toggle',rememberDisclosure,true);content.addEventListener('input',e=>{if(e.target?.closest?.('#tripSettingsView'))tripDirty=true;});}
if(window.addEventListener)window.addEventListener('resize',refreshHeaderOffset);
if(typeof ResizeObserver!=='undefined'&&document.querySelector){const header=document.querySelector('.app-header');if(header)new ResizeObserver(refreshHeaderOffset).observe(header);}
applyUi();
go('home');
