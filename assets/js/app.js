/* PR-004: additive feature enhancements. Existing HTML/CSS shell is retained. */
const content = document.getElementById('content');
const STORAGE_KEY = 'travelCompanion.pr004.v1';
const seed = {
  schemaVersion: 1,
  trip: { id: 'demo-goa-001', name: 'Goa getaway', dates: '12–16 January', type: 'Family trip', destination: 'Goa' },
  activities: [
    { id: 'act-1', title: 'Visit Fort Aguada', timing: 'Morning · Sightseeing', status: 'Completed' },
    { id: 'act-2', title: 'Family lunch', timing: 'Afternoon · Food', status: 'Planned' },
    { id: 'act-3', title: 'Sunset at Candolim Beach', timing: 'Evening · Leisure', status: 'Planned' }
  ],
  savedPlaces: [], issues: [], retrospectives: [],
  memories: [{ id: 'mem-demo-1', text: 'Allow extra time between family activities.', source: 'Goa trip · Example lesson', approved: false, demo: true }],
  feedback: []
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
      feedback: Array.isArray(parsed.feedback) ? parsed.feedback : []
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
  { name: 'Fort Aguada', category: 'Historic attraction', icon: '🏛️' },
  { name: 'Candolim Beach', category: 'Beach and leisure', icon: '🏖️' },
  { name: 'Medical services', category: 'Essential service', icon: '🏥' }
];
function persist() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); return true; }
  catch (err) { console.error('Unable to save Travel Companion data.', err); alert('Your browser could not save this change. Check available site storage.'); return false; }
}
function id(prefix) { return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7); }
function esc(value) { return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function completedCount() { return state.activities.filter(a => a.status === 'Completed').length; }
function pageHome() {
  const count = completedCount(), total = state.activities.length;
  return `<section class="panel hero"><div class="eyebrow">YOUR SAMPLE ACTIVE TRIP</div><div class="row"><div><h2>${esc(state.trip.name)} 🌴</h2><div class="muted">${esc(state.trip.dates)} · ${esc(state.trip.type)}</div></div><span class="tag">Demo data</span></div><div class="card" style="margin-top:18px"><div class="row"><b>Today's progress</b><b id="progressLabel">${count} of ${total} complete</b></div><div class="progress" style="margin-top:9px"><span id="progressBar" style="width:${total ? count/total*100 : 0}%"></span></div></div><button class="btn primary" style="margin-top:14px" onclick="go('trip')">Open today's plan →</button></section><div class="grid" style="margin-top:13px"><section class="card"><div class="big">🗺️</div><h3>Explore places</h3><p class="muted">Discover and save useful places.</p><button class="btn" onclick="go('explore')">Explore</button></section><section class="card"><div class="big">💬</div><h3>Get travel help</h3><p class="muted">Work through a travel issue.</p><button class="btn" onclick="go('help')">Ask assistant</button></section></div><section class="card" style="margin-top:13px"><h3>A lesson for your next trip</h3><p class="muted">${esc((state.memories.find(m => m.approved) || state.memories[0] || {text:'Approve a lesson to make it available for future suggestions.'}).text)}</p><button class="btn" onclick="go('memory')">View travel memory</button></section><p class="footer">This is a concept prototype. Places, dates and recommendations are examples, not live travel data. Changes are saved only in this browser.</p>`;
}
function pageTrip() {
  const activities = state.activities.map((a,i) => `<label class="activity"><input type="checkbox" ${a.status === 'Completed' ? 'checked' : ''} onchange="toggleActivity('${esc(a.id)}',this.checked)"><span style="flex:1"><b>${esc(a.title)}</b><br><small class="muted">${esc(a.timing || 'Timing not set')}</small></span><span class="tag">${esc(a.status)}</span><button class="btn" type="button" onclick="editActivity('${esc(a.id)}');event.preventDefault();event.stopPropagation()">Edit</button><button class="btn" type="button" onclick="deleteActivity('${esc(a.id)}');event.preventDefault();event.stopPropagation()">×</button></label>`).join('');
  return `<section class="panel"><div class="eyebrow">ACTIVE TRIP · ${esc(state.trip.type.toUpperCase())}</div><h2>Today's itinerary</h2><p class="muted">Update your plan and track each activity. Changes are saved on this device.</p><div class="card"><label><b>Trip name</b><input class="field" id="tripName" value="${esc(state.trip.name)}"></label><label><b>Dates</b><input class="field" id="tripDates" value="${esc(state.trip.dates)}"></label><label><b>Travel style</b><select class="field" id="tripType"><option ${state.trip.type==='Family trip'?'selected':''}>Family trip</option><option ${state.trip.type==='Solo trip'?'selected':''}>Solo trip</option></select></label><button class="btn" onclick="saveTripDetails()">Save trip details</button></div><div class="card" style="margin-top:12px">${activities || '<p class="muted">No activities yet. Add one below.</p>'}</div><div class="card" style="margin-top:12px"><b>Add an activity</b><input class="field" id="newActivity" placeholder="e.g. Visit a local market"><input class="field" id="newTiming" placeholder="e.g. Afternoon · Shopping"><button class="btn primary" onclick="addActivity()">Add activity</button></div><div class="row" style="margin-top:14px"><button class="btn" onclick="go('explore')">Find places</button><button class="btn primary" onclick="go('review')">Review trip →</button></div></section>`;
}
function pageExplore() {
  return `<section class="panel"><div class="eyebrow">DESTINATION DISCOVERY</div><h2>Explore ${esc(state.trip.destination)}</h2><p class="muted">These are illustrative entries, not verified live listings or directions. Saved places persist on this device.</p><div class="card" style="background:#eaf3f4;text-align:center;padding:30px"><div style="font-size:45px">🗺️</div><b>Map view concept</b><p class="muted">A real version will connect to a mapping and places provider.</p></div><div class="card" style="margin-top:12px">${placeSeed.map((p,i)=>`<div class="place"><div><b>${p.icon} ${esc(p.name)}</b><div class="muted" style="font-size:12px">${esc(p.category)}</div></div><button class="btn" onclick="savePlace(${i})">${state.savedPlaces.some(x=>x.name===p.name)?'Saved ✓':'Save place'}</button></div>`).join('')}</div><div class="card" style="margin-top:12px"><b>Your saved places (${state.savedPlaces.length})</b>${state.savedPlaces.length ? state.savedPlaces.map(p=>`<div class="place"><span>${esc(p.name)}</span><button class="btn" onclick="removePlace('${esc(p.id)}')">Remove</button></div>`).join('') : '<p class="muted">No saved places yet.</p>'}</div></section>`;
}
function pageHelp() {
  const history = state.issues.slice().reverse().map(x=>`<div class="step"><b>${esc(x.category)}</b> · ${esc(x.status)}<div class="muted" style="font-size:12px">${esc(x.createdAt)}${x.notes ? ' · '+esc(x.notes) : ''}</div></div>`).join('');
  return `<section class="panel"><div class="eyebrow">TRIP-AWARE SUPPORT CONCEPT</div><h2>What do you need help with?</h2><p class="muted">Choose a sample problem to see structured guidance and record its outcome.</p><div class="grid">${[['🚕','Transport delay'],['🏨','Hotel or booking issue'],['🧳','Lost item'],['🗣️','Language barrier']].map(x=>`<button class="card" style="text-align:left;cursor:pointer" onclick="showIssue('${x[1]}')"><div class="big">${x[0]}</div><b>${x[1]}</b></button>`).join('')}</div><div id="issueResult" style="margin-top:14px">${issue?issueMarkup():''}</div><div class="card" style="margin-top:14px"><b>Issue history (${state.issues.length})</b>${history || '<p class="muted">No issues recorded yet.</p>'}</div><div class="callout" style="margin-top:14px;font-size:13px">For emergencies or immediate danger, contact local emergency services. Sample guidance only; no live provider checks are performed.</div></section>`;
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
const pages = { home: pageHome, trip: pageTrip, explore: pageExplore, help: pageHelp, review: pageReview, memory: pageMemory, feedback: pageFeedback };
function go(p) { current=p; content.innerHTML=pages[p](); document.querySelectorAll('[data-page]').forEach(b=>b.classList.toggle('active',b.dataset.page===p)); window.scrollTo({top:0,behavior:'smooth'}); }
function toggleActivity(activityId, checked) { const a=state.activities.find(x=>x.id===activityId); if(a){a.status=checked?'Completed':'Planned';persist();go('trip');} }
function saveTripDetails() { state.trip.name=document.getElementById('tripName').value.trim()||'My trip'; state.trip.dates=document.getElementById('tripDates').value.trim(); state.trip.type=document.getElementById('tripType').value; persist(); go('trip'); }
function addActivity() { const title=document.getElementById('newActivity').value.trim(); if(!title){alert('Enter an activity name first.');return;} state.activities.push({id:id('act'),title,timing:document.getElementById('newTiming').value.trim(),status:'Planned'});persist();go('trip'); }
function editActivity(activityId) { const a=state.activities.find(x=>x.id===activityId); if(!a)return; const title=prompt('Edit activity name:',a.title); if(title===null)return; if(!title.trim()){alert('Activity name cannot be empty.');return;} a.title=title.trim(); const timing=prompt('Edit activity timing:',a.timing||''); if(timing!==null)a.timing=timing.trim();persist();go('trip'); }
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
go('home');
