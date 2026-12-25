/* PR-005: Intelligent Trip Planner. Additive enhancement to the supplied PR-004 app.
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
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return clone(seed);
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
    console.warn('Travel Companion: saved data could not be read; starting with demo data.', err);
    return clone(seed);
  }
}
let state = loadState();
let current = 'home';
let issue = '';
let selectedRating = '';
const placeSeed = [
  { name: 'Fort Aguada', category: 'Historic attraction', icon: '🏛️', interest: 'sightseeing', duration: 120, family: true, solo: true },
  { name: 'Candolim Beach', category: 'Beach and leisure', icon: '🏖️', interest: 'leisure', duration: 120, family: true, solo: true },
  { name: 'Local food experience', category: 'Food and culture', icon: '🍽️', interest: 'food', duration: 90, family: true, solo: true },
  { name: 'Nature and scenic outing', category: 'Nature', icon: '🌿', interest: 'nature', duration: 120, family: true, solo: true },
  { name: 'Adventure activity', category: 'Adventure', icon: '🧭', interest: 'adventure', duration: 150, family: false, solo: true },
  { name: 'Local culture walk', category: 'Culture', icon: '🏘️', interest: 'culture', duration: 90, family: true, solo: true },
  { name: 'Shopping and local markets', category: 'Shopping', icon: '🛍️', interest: 'shopping', duration: 90, family: true, solo: true },
  { name: 'Relaxed café or downtime', category: 'Relaxation', icon: '☕', interest: 'relaxation', duration: 60, family: true, solo: true }
];
const interestOptions = [
  ['sightseeing','Sightseeing'],['nature','Nature'],['adventure','Adventure'],['culture','Culture'],
  ['food','Food'],['shopping','Shopping'],['leisure','Beaches and leisure'],['relaxation','Relaxation']
];
function persist() {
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
function recommendPlaces() {
  const interests = chosenInterests();
  return placeSeed.map((p,index)=>{
    let score = interests.includes(p.interest) ? 3 : 0;
    if (state.trip.travellerType === 'family' && p.family) score += 1;
    if (state.trip.travellerType === 'solo' && p.solo) score += 1;
    if (state.trip.pace === 'relaxed' && p.duration <= 120) score += 1;
    return {...p, score, reason: interests.includes(p.interest) ? 'Matches your selected interests' : 'An additional idea to consider', key:index};
  }).filter(p=>p.score>0).sort((a,b)=>b.score-a.score);
}
function feasibilityForDay(dayDate) {
  const dayActivities = state.activities.filter(a => (a.dayDate || '') === dayDate);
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
function pageHome() {
  const count=completedCount(), total=state.activities.length, percent=total?Math.round(count/total*100):0;
  const next=state.activities.filter(a=>a.status!=='Completed').slice().sort((a,b)=>(a.dayDate||'9999').localeCompare(b.dayDate||'9999')||(a.startTime||'99:99').localeCompare(b.startTime||'99:99')).slice(0,3);
  const memory=state.memories.find(m=>m.approved);
  return `<div class="home-heading"><h2>Where to next?</h2><p class="muted">Plan your journey, explore ideas and get help along the way.</p></div>
  <section class="panel trip-hero"><div><div class="eyebrow">YOUR ACTIVE TRIP</div><h2>${esc(state.trip.name||'Your next trip')}</h2><p class="muted">${esc(state.trip.destination||'Choose a destination')} · ${esc(state.trip.dates||'Set travel dates')} · ${esc(state.trip.type||'Family trip')}</p>
  <span class="tag">${esc(state.trip.pace||'balanced')} pace · ${Number(state.trip.travellerCount)||1} traveller(s)</span><div class="hero-progress"><div class="row"><b>Trip progress</b><span id="progressLabel">${count} of ${total} activities</span></div><div class="progress" style="margin-top:9px"><span id="progressBar" style="width:${percent}%"></span></div></div><div class="hero-actions"><button class="btn primary" onclick="go('trip')">Open trip planner →</button><button class="btn" onclick="go('help')">Ask assistant</button></div></div><div class="trip-art" aria-hidden="true"><div class="orb"><span>🧭</span></div><small>Made for your journey</small></div></section>
  <div class="quick-grid"><button class="quick-card" onclick="go('trip')"><span class="quick-icon">▣</span><strong>Plan your days</strong><small>Build and edit your itinerary</small></button><button class="quick-card" onclick="go('explore')"><span class="quick-icon peach">⌖</span><strong>Discover places</strong><small>Ideas matched to your interests</small></button><button class="quick-card" onclick="go('help')"><span class="quick-icon lilac">✦</span><strong>Get trip help</strong><small>Review plans and alternatives</small></button></div>
  <div class="home-bottom"><section class="card"><div class="row"><h3>Coming up in your plan</h3><button class="btn" onclick="go('trip')">View itinerary</button></div>${next.length?next.map(a=>`<div class="next-item"><div class="time-chip">${esc(a.startTime||'TBD')}</div><div><b>${esc(a.title)}</b><div class="muted" style="font-size:12px">${esc(a.dayDate?displayDate(a.dayDate):a.timing||'Not scheduled')} · ${Number(a.durationMinutes)||60} min</div></div></div>`).join(''):'<p class="muted">No pending activities. Add something to your itinerary.</p>'}</section><section class="card memory-preview"><div class="row"><span class="quick-icon">♡</span><span class="tag">${state.memories.filter(m=>m.approved).length} approved</span></div><h3 style="margin-top:14px">Travel memory</h3><p class="muted">${esc(memory?memory.text:'Keep the lessons from your past trips and approve those you want to use in future.')}</p><button class="btn" onclick="go('memory')">View travel memories</button><button class="btn" onclick="go('review')">Reflect on trip</button></section></div>
  <p class="footer">Data stays in this browser. Recommendations and assistant responses are illustrative, not live travel information.</p>`;
}
function pageTrip() {
  const dates=dateRange();
  const validDayKeys=dates.map(dateKey);
  const grouped=dates.length ? [...dates.map(d=>({key:dateKey(d),label:displayDate(dateKey(d))})),{key:'__unassigned__',label:'Other / unassigned activities'}] : [{key:'',label:'Current plan · dates not configured'}];
  const daySections=grouped.map((day,idx)=>{
    const dayItems=day.key==='__unassigned__' ? state.activities.filter(a=>!validDayKeys.includes(a.dayDate||'')) : day.key ? state.activities.filter(a=>a.dayDate===day.key) : state.activities;
    const check=day.key && day.key!=='__unassigned__'?feasibilityForDay(day.key):{warnings:[],count:dayItems.length};
    return `<div class="card itinerary-day" style="margin-top:12px"><div class="row"><div><b>${day.key==="__unassigned__"?"Unassigned activities":day.key?"Day "+(idx+1)+" · "+esc(day.label):esc(day.label)}</b><div class="muted" style="font-size:12px">${dayItems.length} activities</div></div><button class="btn" onclick="addActivityForDay('${esc(day.key==='__unassigned__'?'':day.key)}')">+ Add</button></div>${dayItems.length?dayItems.slice().sort((a,b)=>(a.startTime||'').localeCompare(b.startTime||'')).map(a=>activityMarkup(a)).join(''):'<p class="muted">No activities planned for this day yet.</p>'}${check.warnings.map(w=>`<div class="callout" style="margin-top:8px;font-size:12px">⚠ ${esc(w)}</div>`).join('')}</div>`;
  }).join('');
  const interestChecks=interestOptions.map(([value,label])=>`<label style="display:inline-flex;align-items:center;gap:5px;margin:4px 10px 4px 0;font-size:13px"><input type="checkbox" name="tripInterest" value="${value}" ${chosenInterests().includes(value)?'checked':''}> ${label}</label>`).join('');
  return `<section class="panel"><div class="eyebrow">INTELLIGENT TRIP PLANNER</div><h2>Plan your journey</h2><p class="muted">Set your trip preferences, generate a suggested schedule, then adjust it to suit you.</p><div class="card"><div class="row"><h3>1. Trip profile</h3><button class="btn" type="button" onclick="startNewTrip()">+ New trip</button></div><label><b>Trip name</b><input class="field" id="tripName" value="${esc(state.trip.name)}"></label><label><b>Destination</b><input class="field" id="tripDestination" value="${esc(state.trip.destination||'')}" placeholder="e.g. Goa"></label><div class="grid"><label><b>Start date</b><input class="field" id="tripStartDate" type="date" value="${esc(state.trip.startDate||'')}"></label><label><b>End date</b><input class="field" id="tripEndDate" type="date" value="${esc(state.trip.endDate||'')}"></label></div><div class="grid"><label><b>Traveller type</b><select class="field" id="tripType"><option value="family" ${(state.trip.travellerType||'family')==='family'?'selected':''}>Family</option><option value="solo" ${state.trip.travellerType==='solo'?'selected':''}>Solo</option></select></label><label><b>Number of travellers</b><input class="field" id="travellerCount" type="number" min="1" max="20" value="${Number(state.trip.travellerCount)||1}"></label></div><div class="grid"><label><b>Travel pace</b><select class="field" id="tripPace"><option value="relaxed" ${state.trip.pace==='relaxed'?'selected':''}>Relaxed</option><option value="balanced" ${(state.trip.pace||'balanced')==='balanced'?'selected':''}>Balanced</option><option value="packed" ${state.trip.pace==='packed'?'selected':''}>Packed</option></select></label><label><b>Budget preference</b><select class="field" id="tripBudget"><option value="budget" ${state.trip.budgetRange==='budget'?'selected':''}>Budget-conscious</option><option value="moderate" ${(state.trip.budgetRange||'moderate')==='moderate'?'selected':''}>Moderate</option><option value="premium" ${state.trip.budgetRange==='premium'?'selected':''}>Premium</option></select></label></div><label><b>What do you enjoy?</b><div style="margin:5px 0 12px">${interestChecks}</div></label><button class="btn" onclick="savePlannerProfile()">Save trip preferences</button></div><div class="card" style="margin-top:12px"><div class="row"><h3>2. Build your itinerary</h3><span class="tag">Suggested plan</span></div><p class="muted" style="font-size:13px">Generate a draft from your interests and travel pace. You remain in control of every activity.</p><button class="btn primary" onclick="generateItinerary()">Generate day-wise itinerary</button> <button class="btn" onclick="go('explore')">Browse recommendations</button></div><div style="margin-top:16px"><div class="row"><h3>3. Your itinerary</h3><span class="tag">${state.activities.length} activities</span></div>${dates.length?daySections:`<div class="callout" style="margin-top:10px">Add valid start and end dates, then save your trip preferences to organise activities by day. Your existing activities are preserved below.</div>${daySections}`}<div class="card" style="margin-top:12px"><b>Add an activity manually</b><label><span class="muted" style="font-size:12px">Activity name</span><input class="field" id="newActivity" placeholder="e.g. Visit a local market"></label><div class="grid"><label><span class="muted" style="font-size:12px">Start time</span><input class="field" id="newStartTime" type="time" value="10:00"></label><label><span class="muted" style="font-size:12px">Duration (minutes)</span><input class="field" id="newDuration" type="number" min="15" max="600" value="90"></label></div><label><span class="muted" style="font-size:12px">Day</span><select class="field" id="newDayDate">${dates.map((d,i)=>`<option value="${dateKey(d)}">Day ${i+1} · ${displayDate(dateKey(d))}</option>`).join('')||'<option value="">Unscheduled</option>'}</select></label><label><span class="muted" style="font-size:12px">Category</span><select class="field" id="newCategory">${interestOptions.map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select></label><button class="btn primary" onclick="addPlannedActivity()">Add activity</button></div></div><div class="row" style="margin-top:14px"><button class="btn" onclick="go('explore')">Explore recommendations</button><button class="btn primary" onclick="go('review')">Review trip →</button></div><p class="footer">Feasibility checks use planned activity durations and a configurable planning buffer, not live route or traffic data.</p></section>`;
}
function activityMarkup(a) {
  return `<div class="activity" style="flex-wrap:wrap"><span style="flex:1;min-width:130px"><b>${esc(a.title)}</b><br><small class="muted">${esc(a.startTime||'Time not set')} · ${Number(a.durationMinutes)||60} min · ${esc(a.category||'activity')}</small></span><span class="tag">${esc(a.status)}</span><button class="btn" type="button" onclick="toggleActivity('${esc(a.id)}',${a.status!=='Completed'})">${a.status==='Completed'?'Reopen':'Done'}</button><button class="btn" type="button" onclick="editActivity('${esc(a.id)}')">Edit</button><button class="btn" type="button" onclick="deleteActivity('${esc(a.id)}')">Delete</button></div>`;
}
let exploreFilter='all';
function selectExploreFilter(key) { exploreFilter=key; go('explore'); }
function pageExplore() {
  const recs=recommendPlaces();
  const filtered=exploreFilter==='all'?recs:recs.filter(p=>p.interest===exploreFilter);
  const filters=[['all','All ideas'],...interestOptions];
  return `<section class="panel"><h2>Explore ${esc(state.trip.destination||'your destination')}</h2><p class="muted">Activity ideas matched to your trip interests, traveller type and pace. Sample catalogue only — check actual destinations and availability before travel.</p><div class="card hero"><div class="row"><div><h3>Your travel style</h3><div class="muted">${esc(state.trip.travellerType||'family')} · ${esc(state.trip.pace||'balanced')} pace · ${chosenInterests().length} interests</div></div><button class="btn" onclick="go('trip')">Edit preferences</button></div></div>
  <div class="filter-row" aria-label="Filter activity ideas">${filters.map(([key,label])=>`<button class="filter-btn ${exploreFilter===key?'active':''}" aria-pressed="${exploreFilter===key}" onclick="selectExploreFilter('${key}')">${esc(label)}</button>`).join('')}</div><div class="row"><h3>Recommended activity ideas</h3><span class="tag">${filtered.length} ideas</span></div>
  <div class="recommend-grid">${filtered.map(p=>`<article class="recommend-card"><div class="recommend-visual ${esc(p.interest)}" aria-hidden="true">${p.icon}</div><div class="recommend-body"><span class="muted">${esc(p.category)} · approx. ${p.duration} min</span><h3>${esc(p.name)}</h3><p class="muted">${esc(p.reason)}</p><div class="recommend-actions"><button class="btn primary" onclick="addRecommendation(${p.key})">Add to trip</button><button class="btn" onclick="savePlace(${p.key})" ${state.savedPlaces.some(x=>x.name===p.name)?'disabled':''}>${state.savedPlaces.some(x=>x.name===p.name)?'Saved ✓':'♡ Save'}</button></div></div></article>`).join('')||'<p class="muted">No matching ideas. Try a different category.</p>'}</div>
  <div class="card" style="margin-top:18px"><h3>Your saved places (${state.savedPlaces.length})</h3>${state.savedPlaces.length?state.savedPlaces.map(p=>`<div class="place"><span>${esc(p.name)}</span><button class="btn" onclick="removePlace('${esc(p.id)}')">Remove</button></div>`).join(''):'<p class="muted">Save a place to find it again later.</p>'}</div><p class="footer">No live routes, opening hours or availability are checked.</p></section>`;
}
function assistantResponse(question) {
  const q=String(question||'').toLowerCase();
  const trip=state.trip;
  const activities=state.activities||[];
  const pending=activities.filter(a=>a.status!=='Completed');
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
    return `Your current interests are ${(trip.interests||[]).join(', ')||'not yet selected'}. I can show sample ideas matched to these preferences. Choose Explore to review them and add suitable activities to your itinerary. These are illustrative suggestions, not verified live places.`;
  }
  if(/memory|memories|remember|previous|last trip|learn/.test(q)) {
    return approved.length?`You have ${approved.length} approved travel ${approved.length===1?'memory':'memories'}. The first is: “${approved[0].text}” You can review or revoke approvals in Travel Memory.`:'There are no approved travel memories yet. After a trip, add a lesson in Trip Retrospective and approve it in Travel Memory when you want it used in future suggestions.';
  }
  return `I’m looking at your ${trip.destination||'current'} trip context. I can help you review the itinerary, think through alternatives, explore activity ideas or use approved travel memories. Tell me what you would like to change. Remember, this prototype uses local sample logic and does not connect to live travel services.`;
}
function pageHelp() {
  const history = state.issues.slice().reverse().map(x=>`<div class="step"><b>${esc(x.category)}</b> · ${esc(x.status)}<div class="muted" style="font-size:12px">${esc(x.createdAt)}${x.notes ? ' · '+esc(x.notes) : ''}</div></div>`).join('');
  const messages = assistantMessages.map(m=>`<div class="step" style="border:0;padding:10px 12px;margin:8px 0;border-radius:13px;max-width:92%;${m.role==='user'?'margin-left:auto;background:#e5f2f4':'margin-right:auto;background:#f1f5f4'}"><div style="font-size:10px;font-weight:800;letter-spacing:.08em;color:#176b87;margin-bottom:4px">${m.role==='user'?'YOU':'TRAVEL COMPANION'}</div><div>${esc(m.text)}</div></div>`).join('');
  return `<section class="panel"><div class="eyebrow">TRAVEL ASSISTANT</div><div class="row" style="align-items:flex-start;flex-wrap:wrap"><div><h2>Your travel assistant ✦</h2><p class="muted">A trip-aware place to think through plans, changes and travel questions.</p></div><span class="tag">Prototype assistant</span></div>
  <div class="card" style="background:linear-gradient(120deg,#e3f3ef,#edf4fa);margin:14px 0"><div class="row"><div><div class="eyebrow">ACTIVE TRIP CONTEXT</div><h3 style="margin:4px 0">${esc(state.trip.name||'Your trip')}</h3><div class="muted" style="font-size:13px">${esc(state.trip.destination||'Destination not set')} · ${esc(state.trip.dates||'Dates to be planned')} · ${esc(state.trip.type||'Family trip')}</div></div><div class="big">🧭</div></div><div class="grid" style="margin-top:12px"><div><b>${state.activities.length}</b><div class="muted" style="font-size:11px">Total activities</div></div><div><b>${state.activities.filter(a=>a.status==='Completed').length}</b><div class="muted" style="font-size:11px">Completed</div></div></div></div>
  <div class="row" style="margin:12px 0 8px"><b>What can I help you with?</b><span class="muted" style="font-size:11px">Choose a prompt</span></div>
  <div class="grid" style="gap:8px"><button class="btn" style="text-align:left" onclick="quickAssistant('Review my itinerary and tell me what to watch for.')">🗓️ Review my itinerary</button><button class="btn" style="text-align:left" onclick="quickAssistant('Suggest alternatives if an activity changes.')">🔄 Suggest alternatives</button><button class="btn" style="text-align:left" onclick="quickAssistant('Recommend activities based on my interests.')">✨ Recommend activities</button><button class="btn" style="text-align:left" onclick="quickAssistant('Use my approved travel memories.')">♡ Use my travel memories</button></div>
  <div class="card" style="margin-top:14px;padding:12px"><div id="assistantMessages" style="max-height:360px;overflow:auto"><div class="step" style="border:0;padding:10px 12px;border-radius:13px;background:#f1f5f4"><div style="font-size:10px;font-weight:800;letter-spacing:.08em;color:#176b87;margin-bottom:4px">TRAVEL COMPANION</div>Hello! I can use your current trip details, planned activities and approved travel memories to help you think through your plans. What would you like help with?</div>${messages}</div><form onsubmit="sendAssistantMessage(event)" style="margin-top:10px"><label for="assistantInput" class="muted" style="font-size:12px">Ask about your trip</label><div class="row" style="align-items:stretch"><input class="field" style="margin:5px 0;flex:1;min-width:0" id="assistantInput" placeholder="e.g. Is my itinerary too packed?"><button class="btn primary" type="submit">Send</button></div></form><div class="muted" style="font-size:11px">Prototype responses use local rules and your saved trip context. No live AI, web search, bookings or emergency monitoring.</div></div>
  <div class="row" style="margin:16px 0 8px"><b>Quick actions</b></div><div class="grid"><button class="card" style="text-align:left;cursor:pointer" onclick="go('trip')"><div class="big">🧳</div><b>Modify itinerary</b><div class="muted" style="font-size:12px">Edit activities and timings</div></button><button class="card" style="text-align:left;cursor:pointer" onclick="go('explore')"><div class="big">📍</div><b>Explore ideas</b><div class="muted" style="font-size:12px">Browse sample recommendations</div></button></div>
  <div class="divider" style="margin:18px 0;border-top:1px solid #dce5e2"></div><div class="eyebrow">TRAVEL ISSUE SUPPORT</div><h3 style="margin-top:5px">Need help with a specific problem?</h3><p class="muted" style="font-size:13px">Record a sample issue and its outcome.</p><div class="grid">${[['🚕','Transport delay'],['🏨','Hotel or booking issue'],['🧳','Lost item'],['🗣️','Language barrier']].map(x=>`<button class="card" style="text-align:left;cursor:pointer" onclick="showIssue('${x[1]}')"><div class="big">${x[0]}</div><b>${x[1]}</b></button>`).join('')}</div><div id="issueResult" style="margin-top:14px">${issue?issueMarkup():''}</div><div class="card" style="margin-top:14px"><b>Issue history (${state.issues.length})</b>${history || '<p class="muted">No issues recorded yet.</p>'}</div><div class="callout" style="margin-top:14px;font-size:13px">For emergencies or immediate danger, contact local emergency services. This assistant is not an emergency service and does not verify live travel conditions.</div></section>`;
}
function issueMarkup() {
  return `<div class="card"><b>Suggested steps for: ${esc(issue)}</b><div class="step">1. Confirm the latest status with the service provider or an official source.</div><div class="step">2. Keep your booking reference, contact details and trip information ready.</div><div class="step">3. Compare safe alternatives before changing your plan.</div><div class="step">4. Record what happened and whether the issue was resolved.</div><label><b>Notes (optional)</b><textarea class="field" id="issueNotes" placeholder="Add a short note about this issue..."></textarea></label><button class="btn primary" onclick="recordIssue('Resolved')">Resolved</button> <button class="btn" onclick="recordIssue('Partially resolved')">Partially resolved</button> <button class="btn" onclick="recordIssue('Unresolved')">Unresolved</button><p class="muted" style="font-size:12px;margin-top:10px">Sample guidance only. This prototype does not contact providers or verify live information.</p></div>`;
}
function pageReview() {
  const latest = state.retrospectives[state.retrospectives.length-1] || {};
  return `<section class="panel"><div class="eyebrow">AFTER THE JOURNEY</div><h2>How did your trip go?</h2><p class="muted">Save a retrospective and propose a lesson. A lesson is not reused unless you approve it.</p><div class="card"><b>Overall experience</b><div class="row" style="justify-content:flex-start;margin-top:12px;gap:8px">${['😕','🙂','😍'].map(x=>`<button class="btn" onclick="selectRating('${x}')">${x}</button>`).join('')}</div><p class="muted" id="rating" style="font-size:13px">${latest.rating?'Selected: '+esc(latest.rating):'Choose a rating.'}</p></div><div class="card" style="margin-top:12px"><label><b>What went well?</b><textarea class="field" id="wentWell" placeholder="e.g. The beach visit was a highlight...">${esc(latest.wentWell||'')}</textarea></label><label><b>What could be improved?</b><textarea class="field" id="improve" placeholder="e.g. We needed more time between activities...">${esc(latest.improve||'')}</textarea></label><label><b>Propose a lesson for next time</b><textarea class="field" id="lesson" placeholder="A useful lesson for next time...">${esc(latest.lesson||'')}</textarea></label><button class="btn primary" onclick="saveRetrospective()">Save trip retrospective</button> <button class="btn" onclick="go('memory')">Review travel memories →</button></div><div class="card" style="margin-top:12px"><b>Past retrospectives (${state.retrospectives.length})</b>${state.retrospectives.slice().reverse().map(r=>`<div class="step"><b>${esc(r.rating||'No rating')}</b><div class="muted" style="font-size:12px">${esc(r.createdAt)}</div><div>${esc(r.wentWell||'')}</div></div>`).join('') || '<p class="muted">Your saved reflections will appear here.</p>'}</div></section>`;
}
function pageMemory() {
  return `<section class="panel"><div class="eyebrow">USER-CONTROLLED TRAVEL LEARNINGS</div><h2>Your travel memory ♡</h2><p class="muted">Only lessons you approve can be used for future suggestions. You can edit or delete them.</p><div class="card">${state.memories.map(m=>`<div class="step"><span class="tag">${m.approved?'Approved':'Awaiting approval'}${m.demo?' · Example':''}</span><h3 style="margin-top:10px">${esc(m.text)}</h3><p class="muted" style="font-size:12px">Source: ${esc(m.source)}</p><div class="row" style="flex-wrap:wrap"><button class="btn ${m.approved?'':'primary'}" onclick="toggleMemory('${esc(m.id)}')">${m.approved?'Revoke approval':'Approve lesson'}</button><button class="btn" onclick="editMemory('${esc(m.id)}')">Edit</button><button class="btn" onclick="deleteMemory('${esc(m.id)}')">Delete</button></div></div>`).join('') || '<p class="muted">No travel memories saved yet. Add one from your retrospective.</p>'}</div><div class="callout" style="margin-top:12px;font-size:13px">Memory is stored locally in this browser only. It is not shared across devices or accounts.</div></section>`;
}
function pageFeedback() {
  return `<section class="panel"><div class="eyebrow">HELP SHAPE THE PRODUCT</div><h2>Tell us what you think</h2><p class="muted">Please try the prototype first, then share honest feedback.</p><form id="feedbackForm" onsubmit="submitFeedback(event)"><label><b>Which best describes you?</b><select class="field" id="fbTraveller" required><option value="">Choose one</option><option>Family traveller</option><option>Solo traveller</option><option>Senior traveller</option><option>Business traveller</option><option>Student / group traveller</option><option>Other</option></select></label><label><b>Which feature would you use most?</b><select class="field" id="fbFeature" required><option value="">Choose one</option><option>Trip planning and itinerary</option><option>Map and place discovery</option><option>Travel problem-solving assistant</option><option>Activity tracking</option><option>Trip retrospective and travel memory</option><option>Meeting other travellers / community</option></select></label><label><b>What is confusing or missing?</b><textarea class="field" id="fbMissing" required placeholder="Tell us what you would change..."></textarea></label><label><b>Would you use this on your next trip?</b><select class="field" id="fbUse" required><option value="">Choose one</option><option>Definitely</option><option>Maybe</option><option>Probably not</option></select></label><label><b>Any other comments?</b><textarea class="field" id="fbOther" placeholder="Optional"></textarea></label><button class="btn primary" type="submit">Save feedback on this device</button></form><div id="feedbackThanks" class="feedback">Thank you! Your feedback is saved only in this browser and is not sent to the product owner.</div><p class="footer">Do not enter sensitive personal information. This demo does not transmit responses to a server.</p></section>`;
}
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
  if(!question)return;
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
function go(p) {
  if(!pages[p])return;
  current=p; content.innerHTML=pages[p]();
  document.querySelectorAll('[data-page]').forEach(b=>{
    const active=b.dataset.page===p; b.classList.toggle('active',active);
    if(b.setAttribute)b.setAttribute('aria-current',active?'page':'false');
  });
  const more=document.getElementById('moreButton');
  if(more && more.classList)more.classList.toggle('active',['review','memory','feedback'].includes(p));
  toggleMore(false);
  window.scrollTo({top:0,behavior:'auto'});
}
function savePlannerProfile() {
  const name=document.getElementById('tripName').value.trim();
  const destination=document.getElementById('tripDestination').value.trim();
  const startDate=document.getElementById('tripStartDate').value;
  const endDate=document.getElementById('tripEndDate').value;
  const travellerCount=Math.max(1,Math.min(20,Number(document.getElementById('travellerCount').value)||1));
  if(startDate && endDate && endDate<startDate){alert('End date must be on or after the start date.');return;}
  if(startDate && endDate && dateRangeCount(startDate,endDate)>31){alert('For this prototype, a trip can be up to 31 days.');return;}
  const interests=Array.from(document.querySelectorAll('input[name="tripInterest"]:checked')).map(x=>x.value);
  state.trip={...state.trip,name:name||'My trip',destination:destination||'Destination to be confirmed',startDate,endDate,dates:startDate&&endDate?displayDate(startDate)+' – '+displayDate(endDate):state.trip.dates,type:document.getElementById('tripType').value==='family'?'Family trip':'Solo trip',travellerType:document.getElementById('tripType').value,travellerCount,pace:document.getElementById('tripPace').value,budgetRange:document.getElementById('tripBudget').value,interests};
  if(startDate && endDate) state.activities.forEach(a=>{if(!a.dayDate)a.dayDate=startDate;});
  persist();go('trip');
}
function dateRangeCount(start,end){return Math.floor((new Date(end+'T12:00:00')-new Date(start+'T12:00:00'))/86400000)+1;}
function startNewTrip(){if(!confirm('Start a new trip? Your current trip and activities will be archived in this browser.'))return;state.tripArchive=state.tripArchive||[];state.tripArchive.push({trip:clone(state.trip),activities:clone(state.activities),archivedAt:new Date().toISOString()});state.trip={id:id('trip'),name:'My new trip',destination:'',dates:'',type:'Family trip',travellerType:'family',pace:'balanced',interests:['sightseeing','food','leisure'],budgetRange:'moderate',travellerCount:1,startDate:'',endDate:''};state.activities=[];assistantMessages=[];persist();go('trip');}
function generateItinerary() {
  const start=document.getElementById('tripStartDate').value, end=document.getElementById('tripEndDate').value;
  if(!start||!end){alert('Add both trip dates and save your trip preferences before generating an itinerary.');return;}
  if(end<start){alert('End date must be on or after the start date.');return;}
  const count=dateRangeCount(start,end);if(count>14){alert('The first planner version supports automatic itinerary generation for trips of up to 14 days.');return;}
  savePlannerProfile();
  if(!confirm('Generate a new suggested itinerary? Existing activities will be kept and the generated suggestions will be added.'))return;
  const recs=recommendPlaces();
  const perDay=state.trip.pace==='relaxed'?2:state.trip.pace==='packed'?3:2;
  const times=perDay===3?['09:30','13:30','17:00']:['10:00','15:00'];
  const selected=recs.length?recs:[placeSeed[0],placeSeed[2]];
  for(let day=0;day<count;day++){
    const date=new Date(start+'T12:00:00');date.setDate(date.getDate()+day);const key=dateKey(date);
    for(let slot=0;slot<perDay;slot++){
      const p=selected[(day*perDay+slot)%selected.length];
      state.activities.push({id:id('act'),title:p.name,category:p.interest||'sightseeing',dayDate:key,startTime:times[slot],durationMinutes:p.duration||90,timing:(slot===0?'Morning':slot===1?'Afternoon':'Evening')+' · Suggested',status:'Planned',recommendationReason:p.reason||'Suggested from your trip profile',generated:true});
    }
  }
  persist();go('trip');alert('Your suggested itinerary is ready. Review the schedule and adjust any activity before travelling.');
}
function addPlannedActivity(){const title=document.getElementById('newActivity').value.trim();if(!title){alert('Enter an activity name first.');return;}const dayDate=document.getElementById('newDayDate').value;const startTime=document.getElementById('newStartTime').value;const durationMinutes=Math.max(15,Math.min(600,Number(document.getElementById('newDuration').value)||90));const category=document.getElementById('newCategory').value;state.activities.push({id:id('act'),title,dayDate,startTime,durationMinutes,category,timing:(startTime||'Time not set')+' · '+category,status:'Planned'});persist();go('trip');}
function addActivityForDay(dayDate){const title=prompt('Activity name:');if(!title||!title.trim())return;const time=prompt('Start time (24-hour HH:MM):','10:00')||'';const duration=Number(prompt('Estimated duration in minutes:','90'))||90;if(time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)){alert('Please use HH:MM format.');return;}state.activities.push({id:id('act'),title:title.trim(),dayDate,startTime:time,durationMinutes:Math.max(15,Math.min(600,duration)),category:'activity',timing:time+' · activity',status:'Planned'});persist();go('trip');}
function addRecommendation(index){const p=placeSeed[index];if(!p)return;const dates=dateRange();const dayDate=dates.length?dateKey(dates[0]):'';state.activities.push({id:id('act'),title:p.name,dayDate,startTime:'10:00',durationMinutes:p.duration||90,category:p.interest,timing:'10:00 · Suggested',status:'Planned',recommendationReason:p.reason||'Added from Explore'});persist();alert('Added to your trip itinerary.');go('trip');}
function toggleActivity(activityId, checked) { const a=state.activities.find(x=>x.id===activityId); if(a){a.status=checked?'Completed':'Planned';persist();go('trip');} }
function saveTripDetails() { state.trip.name=document.getElementById('tripName').value.trim()||'My trip'; state.trip.dates=document.getElementById('tripDates').value.trim(); state.trip.type=document.getElementById('tripType').value; persist(); go('trip'); }
function addActivity() { const title=document.getElementById('newActivity').value.trim(); if(!title){alert('Enter an activity name first.');return;} state.activities.push({id:id('act'),title,timing:document.getElementById('newTiming').value.trim(),status:'Planned'});persist();go('trip'); }
function editActivity(activityId) { const a=state.activities.find(x=>x.id===activityId); if(!a)return; const title=prompt('Edit activity name:',a.title); if(title===null)return; if(!title.trim()){alert('Activity name cannot be empty.');return;} a.title=title.trim(); const timing=prompt('Edit activity timing:',a.startTime||a.timing||''); if(timing!==null){if(/^([01]\d|2[0-3]):[0-5]\d$/.test(timing.trim()))a.startTime=timing.trim();else a.timing=timing.trim();} const duration=prompt('Duration in minutes:',String(a.durationMinutes||90));if(duration!==null&&Number(duration)>0)a.durationMinutes=Math.min(600,Number(duration));persist();go('trip'); }
function deleteActivity(activityId) { if(!confirm('Delete this activity?'))return;state.activities=state.activities.filter(x=>x.id!==activityId);persist();go('trip'); }
function savePlace(i) { const p=placeSeed[i]; if(!p || state.savedPlaces.some(x=>x.name===p.name))return;state.savedPlaces.push({id:id('place'),name:p.name,category:p.category});persist();go('explore'); }
function removePlace(placeId) { state.savedPlaces=state.savedPlaces.filter(x=>x.id!==placeId);persist();go('explore'); }
function showIssue(v) { issue=v; const el=document.getElementById('issueResult'); if(el)el.innerHTML=issueMarkup(); }
function recordIssue(status) { const notes=document.getElementById('issueNotes')?.value.trim()||'';state.issues.push({id:id('issue'),category:issue,status,notes,createdAt:new Date().toLocaleString(),tripId:state.trip.id});persist();issue='';go('help'); }
function selectRating(value) { selectedRating=value;const el=document.getElementById('rating');if(el)el.textContent='Selected: '+value; }
function saveRetrospective() { const lesson=document.getElementById('lesson').value.trim();const record={id:id('retro'),tripId:state.trip.id,rating:selectedRating||document.getElementById('rating').textContent.replace('Selected: ','')||'',wentWell:document.getElementById('wentWell').value.trim(),improve:document.getElementById('improve').value.trim(),lesson,createdAt:new Date().toLocaleString()};state.retrospectives.push(record);if(lesson)state.memories.push({id:id('mem'),text:lesson,source:state.trip.name+' retrospective · '+record.createdAt,approved:false,demo:false});persist();selectedRating='';alert(lesson?'Retrospective saved. Your proposed lesson is awaiting approval in Travel Memory.':'Retrospective saved.');go('review'); }
function toggleMemory(memoryId) { const m=state.memories.find(x=>x.id===memoryId);if(m){m.approved=!m.approved;persist();go('memory');} }
function editMemory(memoryId) { const m=state.memories.find(x=>x.id===memoryId);if(!m)return;const value=prompt('Edit this travel lesson:',m.text);if(value===null)return;if(!value.trim()){alert('A memory cannot be blank.');return;}m.text=value.trim();persist();go('memory'); }
function deleteMemory(memoryId) { if(!confirm('Delete this travel memory?'))return;state.memories=state.memories.filter(x=>x.id!==memoryId);persist();go('memory'); }
function submitFeedback(e) { e.preventDefault();const form=e.currentTarget;state.feedback.push({id:id('feedback'),traveller:document.getElementById('fbTraveller').value,feature:document.getElementById('fbFeature').value,missing:document.getElementById('fbMissing').value,use:document.getElementById('fbUse').value,other:document.getElementById('fbOther').value,createdAt:new Date().toLocaleString()});persist();form.reset();document.getElementById('feedbackThanks').style.display='block'; }
document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.page)));
const moreButton=document.getElementById('moreButton');
if(moreButton && moreButton.addEventListener)moreButton.addEventListener('click',()=>toggleMore());
if(document.addEventListener)document.addEventListener('keydown',e=>{if(e.key==='Escape')toggleMore(false);});
go('home');
