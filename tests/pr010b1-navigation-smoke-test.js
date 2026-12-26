// PR-010B.1 history traversal and validation regression; deterministic browser history simulation.
// This is NOT a live Supabase RLS test. Run the included SQL and live checklist separately.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{webcrypto}=require('node:crypto');
const root=__dirname+'/..',K='travelCompanion.pr004.v1',U='travelCompanion.ui.v1';
const scripts=['account-client.js','account.js','app.js'].map(f=>fs.readFileSync(root+'/js/'+f,'utf8'));
const config={url:'https://abcdefghijklmnopqrst.supabase.co',publishableKey:'sb_publishable_mock_public_key_only',allowNewAccounts:false};
const users={'first@example.test':{id:'11111111-1111-4111-8111-111111111111',email:'first@example.test'},'second@example.test':{id:'22222222-2222-4222-8222-222222222222',email:'second@example.test'}};
const rows={},requests=[],tokens={},refreshes={},snapshots=[];let mockFailure=false,issueShortSession=false,sequence=0,holdWrite=null;
const clone=x=>JSON.parse(JSON.stringify(x)),resp=(status,data)=>({ok:status>=200&&status<300,status,text:async()=>data==null?'':JSON.stringify(data)});
const newSession=user=>{const id=++sequence,access_token='access-token-'+id,refresh_token='refresh-token-'+id;tokens[access_token]=user;refreshes[refresh_token]=user;return {access_token,refresh_token,expires_in:issueShortSession?30:3600,user};};
async function fetcher(url,options){
 assert.ok(url.startsWith(config.url+'/'));assert.equal(options.headers.apikey,config.publishableKey);assert.equal(options.credentials,'omit');assert.equal(options.cache,'no-store');assert.equal(options.redirect,'error');
 const path=url.slice(config.url.length),body=options.body?JSON.parse(options.body):null,token=options.headers.Authorization?.slice(7),user=tokens[token];
 requests.push({path,body,token});
 if(path==='/auth/v1/otp'){assert.equal(body.create_user,false);return resp(200,{});}
 if(path==='/auth/v1/verify'){if(body.token!=='123456'||!users[body.email]||body.type!=='email')return resp(400,{message:'invalid token'});return resp(200,newSession(users[body.email]));}
 if(path==='/auth/v1/token?grant_type=refresh_token'){const u=refreshes[body.refresh_token];if(!u)return resp(401,{});delete refreshes[body.refresh_token];issueShortSession=false;return resp(200,newSession(u));}
 if(path==='/auth/v1/logout?scope=local'){delete tokens[token];return resp(204,null);}
 if(!user)return resp(401,{});
 if(path==='/rest/v1/tc_workspaces?select=revision,data,history_consent,updated_at')return resp(200,rows[user.id]?[clone(rows[user.id])]:[]);
 if(path==='/rest/v1/rpc/tc_write_workspace'){
  assert.deepEqual(Object.keys(body).sort(),['p_data','p_expected_revision','p_history_consent']);
  const current=rows[user.id]?.revision||0;
  if(body.p_expected_revision!==current)return resp(409,{message:'TC_REVISION_CONFLICT'});
  if(holdWrite){const wait=holdWrite;holdWrite=null;await wait;}
  rows[user.id]={revision:current+1,data:clone(body.p_data),history_consent:body.p_history_consent,updated_at:new Date().toISOString()};
  if(mockFailure){mockFailure=false;throw Error('Response lost after write');}
  return resp(200,{revision:current+1,updated_at:rows[user.id].updated_at});
 }
 throw Error('Unexpected path '+path);
}
function boot(storage={},cfg=config,enter=false){
 let html='',allow=true,fields={},alerts=[],listeners={},writes=[],historyEntries=[null],historyCursor=0,historyOps=[],leftDocument=false,windowListeners={},failWrites=false,failReads=false,afterRead=null,clipboard=[],shares=[],downloads=[],rejectShare=false,rejectCopy=false;
 const node=()=>({value:'',checked:false,hidden:false,open:false,dataset:{},classList:{toggle(){},add(){},remove(){}},attrs:{},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},focus(){},showModal(){this.open=true},close(){this.open=false},addEventListener(){}});
 const content={get innerHTML(){return html},set innerHTML(v){html=v;snapshots.push(v);},addEventListener(){}};
 const history={
 get state(){return historyEntries[historyCursor]},get length(){return historyEntries.length},
 replaceState(v){historyEntries[historyCursor]=clone(v);historyOps.push(['replace',clone(v)]);},
 pushState(v){historyEntries.splice(historyCursor+1);historyEntries.push(clone(v));historyCursor++;historyOps.push(['push',clone(v)]);},
 go(delta){const next=historyCursor+delta;historyOps.push(['go',delta]);if(next<0){leftDocument=true;return;}if(next>=historyEntries.length)return;historyCursor=next;for(const fn of windowListeners.popstate||[])fn({state:clone(historyEntries[historyCursor])});}
 };
 const document={getElementById:k=>k==='content'?content:(fields[k]??=node()),querySelectorAll:()=>[],querySelector:()=>null,documentElement:{dataset:{},style:{setProperty(){}}},addEventListener:(name,fn)=>{(listeners[name]??=[]).push(fn);}};
 const ctx={document,navigator:{clipboard:{async writeText(v){if(rejectCopy)throw Error('denied');clipboard.push(v);}},async share(v){if(rejectShare)throw Error('cancelled');shares.push(v);}},captureDownload:(...args)=>downloads.push(args),window:{history,scrollTo({top}){this.scrollY=top},scrollY:0,addEventListener(name,fn){(windowListeners[name]??=[]).push(fn);},matchMedia(){return {matches:false,addEventListener(){}}}},URL,crypto:webcrypto,TextEncoder,btoa,AbortController,setTimeout,clearTimeout,isSecureContext:true,fetch:fetcher,
 localStorage:{getItem(k){if(failReads&&k===K)throw Error("storage blocked");const v=storage[k]??null;if(k===K&&afterRead){const hook=afterRead;afterRead=null;hook();}return v;},setItem(k,v){if(failWrites)throw Error('quota');storage[k]=v;writes.push(k)},removeItem(k){delete storage[k];writes.push(k)}},
 confirm:()=>allow,alert:v=>alerts.push(v),prompt:()=>null,console:{...console,warn(){}}};
 vm.createContext(ctx);
 vm.runInContext('const TC_ACCOUNT_CONFIG='+JSON.stringify(cfg)+';',ctx);
 for(const script of scripts)vm.runInContext(script,ctx);vm.runInContext('downloadData=(...args)=>captureDownload(...args)',ctx);if(enter)vm.runInContext("if(localTripAvailable()==='absent')entryGuest();else recoverGuest()",ctx);
 return {history,historyOps,historyEntries,get cursor(){return historyCursor},get leftDocument(){return leftDocument},run:s=>vm.runInContext(s,ctx),get html(){return html},storage,alerts,writes,field:document.getElementById,allow:x=>allow=x,ctx,listeners,clipboard,shares,downloads,rejectShare:x=>rejectShare=x,rejectCopy:x=>rejectCopy=x,failWrites:x=>failWrites=x,failReads:x=>failReads=x,afterRead:f=>afterRead=f};
}
const parse=x=>JSON.parse(x);
const fixture={schemaVersion:1,trip:{id:'private-id',name:'Private old trip',destination:'Goa',startDate:'2026-12-25',endDate:'2026-12-28'},activities:[],savedPlaces:[],issues:[],retrospectives:[],memories:[],feedback:[],tripArchive:[]};
const saved=JSON.stringify(fixture);
const t=boot({[K]:saved},undefined,false),r=t.run;
const current=()=>r('current');
const move=d=>t.history.go(d);
const assertAt=(page)=>{assert.equal(current(),page);assert.equal(t.cursor,r('navPosition'));};
assertAt('entry');assert.equal(t.field('appBackButton').hidden,true);
r("entryLogin()");assertAt('account');assert.equal(t.field('appBackButton').hidden,false);
move(-1);assertAt('entry');assert.equal(r('entryPending'),true);assert.doesNotMatch(t.html,/Private old trip/);move(1);assertAt('account');r('entryBack()');assertAt('entry');
r('entryGuest()');assertAt('home');assert.equal(r('temporaryMode'),true);assert.equal(r('entryScratch'),true);assert.doesNotMatch(t.html,/Private old trip/);
r("go('explore');selectExploreFilter('leisure')");assertAt('explore');
t.ctx.window.scrollY=197;r("openGuide('candolim');setGuideView('nearby');selectNearby('personal')");assertAt('explore');assert.equal(r('selectedGuideKey'),'candolim');t.ctx.window.scrollY=346;
r("openGuide('aguada')");assert.equal(r('selectedGuideKey'),'aguada');move(-1);assert.equal(r('selectedGuideKey'),'candolim');assert.equal(r('guideView'),'nearby');assert.equal(r('nearbyMode'),'personal');assert.equal(t.ctx.window.scrollY,346);r('closeGuide()');assert.equal(r('selectedGuideKey'),'');assert.equal(r('exploreFilter'),'leisure');assert.equal(t.ctx.window.scrollY,197);
move(1);assert.equal(r('selectedGuideKey'),'candolim');r("setGuideView('sources')");t.field('guidePlanner').hidden=true;r('reportGuide()');assertAt('pilot');assert.equal(r('pilotDraft.place'),'Candolim Beach');
for(const [k,v] of Object.entries(parse(r("JSON.stringify(pilotDraft)"))))t.field(r("PILOT_FIELDS."+k)).value=v;
const pilotPos=t.cursor;t.allow(false);move(-1);assertAt('pilot');assert.equal(t.cursor,pilotPos);assert.equal(r('pilotDraft.place'),'Candolim Beach');
t.allow(true);r('pilotBack()');assertAt('explore');assert.equal(r('selectedGuideKey'),'candolim');assert.equal(r('guideView'),'sources');assert.equal(r('pilotDraft'),null);
move(1);assertAt('pilot');assert.equal(r('pilotDraft.place'),'');assert.equal(r('pilotPreview'),'');
move(-1);assertAt('explore');r("go('feedback')");assertAt('feedback');r('nextFeedbackStep()');assert.match(t.field('feedbackMessage').textContent,/Choose a rating/);
const ids=parse(r('JSON.stringify(recordFields.feedback)'));const field=(k,v)=>{const e=t.field(ids[k]);e.id=ids[k];e.value=v;return e;};
field('category','User experience');r("clearCorrectedField(document.getElementById(recordFields.feedback.category))");assert.match(t.field('feedbackMessage').textContent,/Choose a rating/);
field('rating','4');r("clearCorrectedField(document.getElementById(recordFields.feedback.rating))");assert.equal(t.field('feedbackMessage').hidden,true);assert.equal(t.field(ids.rating).attrs['aria-invalid'],undefined);
field('traveller','Family traveller');field('feature','Trip planning and itinerary');r('nextFeedbackStep()');assert.equal(r('feedbackStep'),1);assert.equal(t.field('feedbackMessage').hidden,true);
field('missing','Draft should not be silently lost');const fpos=t.cursor;t.allow(false);move(-1);assertAt('feedback');assert.equal(r('feedbackStep'),0);assert.equal(t.field(ids.missing).value,'Draft should not be silently lost');r('appBack()');assertAt('feedback');assert.equal(t.cursor,fpos);assert.equal(t.field(ids.missing).value,'Draft should not be silently lost');t.allow(true);r('appBack()');assertAt('explore');assert.equal(r('selectedGuideKey'),'candolim');
// Workspace boundaries: stale native positions cannot reload the old private guest history.
r("go('home');enterSample()");assertAt('home');assert.equal(r('demoMode'),true);
r("go('trip');jumpToDay(2)");const day=r('focusedDay()');r("openGuide('candolim')");assert.equal(r('current'),'explore');r('appBack()');assertAt('trip');assert.equal(r('focusedDay()'),day);
// Unsaved trip settings cancellation should repair the native cursor.
r("setTripView('settings');tripDirty=true");const dp=t.cursor;t.allow(false);move(-1);assertAt('trip');assert.equal(t.cursor,dp);assert.equal(r('tripDirty'),true);t.allow(true);move(-1);assertAt('trip');assert.equal(r('tripDirty'),false);
r("go('home');openHelpCenter()");assert.equal(t.field('helpCenter').open,true);const hp=t.cursor;move(-1);assertAt('home');assert.equal(t.field('helpCenter').open,false);assert.equal(t.cursor,hp-1);
move(1);assertAt('home');assert.equal(t.field('helpCenter').open,false);
r("openUiSettings()");assert.equal(t.field('uiSettings').open,true);r("navDismissOverlay('uiSettings')");assert.equal(t.field('uiSettings').open,false);
r("openHelpCenter();helpGo('explore')");assertAt('explore');assert.equal(t.field('helpCenter').open,false);move(-1);assertAt('home');
r("go('journeys');viewJourney(-1)");assertAt('journeys');assert.equal(r('journeyDetail'),-1);move(-1);assert.equal(r('journeyDetail'),null);
r("exitSample()");assertAt('home');assert.equal(r('demoMode'),false);assert.equal(r('temporaryMode'),true);assert.doesNotMatch(t.html,/Private old trip|Sample Goa getaway/);
const oldScopePos=t.cursor;move(-1);assert.equal(r('current'),'home');assert.equal(r('temporaryMode'),true);assert.doesNotMatch(t.html,/Private old trip|Sample Goa getaway/);assert.equal(t.storage[K],saved);assert.equal(t.leftDocument,true);
assert.ok(t.historyOps.some(x=>x[0]==='push'));for(const h of t.historyEntries.filter(Boolean)){assert.deepEqual(Object.keys(h).sort(),['position','tcNavigation']);assert.equal(typeof h.position,'number');}
assert.doesNotMatch(JSON.stringify(t.historyEntries),/Private old trip|Candolim|Draft should|account|email|access.token|guide/);
assert.equal(requests.length,0);
// The actual prior guest data can be loaded only by the explicit recovery action.
const q=boot({[K]:saved},undefined,false);q.run("entryGuest();exitTemporary();recoverGuest()");assert.match(q.html,/Private old trip/);assert.equal(q.storage[K],saved);
console.log('PR-010B.1 navigation smoke passed: entry/back/forward, blank guest isolation, nested guides and source return, scroll/filter/day restoration, draft cancel cursor repair, modal history, journey details, stale workspace isolation, and corrected validation.');
// Simulated sign-in, sign-out and stale history: never reactivate an account via Back/Forward.
// Provider tokens are test fixtures and never committed to browser history.
(async()=>{
 const a=boot({[K]:saved},config,false),r=a.run;
 const settle=async()=>{for(let i=0;i<100&&r('tcAccount.busy()');i++)await new Promise(resolve=>setTimeout(resolve,2));assert.equal(r('tcAccount.busy()'),false);};
 r('entryLogin()');a.field('accountEmail').value='first@example.test';
 for(const x of a.listeners.submit)x({target:{tagName:'FORM',dataset:{submit:'accountSend'}},preventDefault(){}});
 await settle();a.field('accountCode').value='123456';
 for(const x of a.listeners.submit)x({target:{tagName:'FORM',dataset:{submit:'accountVerify'}},preventDefault(){}});
 await settle();assert.equal(r('inAccountMode()'),true);assert.equal(r('current'),'home');assert.doesNotMatch(a.html,/Private old trip/);
 r("go('account')");a.history.go(-1);assert.equal(r('current'),'home');assert.equal(r('inAccountMode()'),true);
 // PR-011: native history discard and account profile staging/recovery.
 r("go('dna');updateDnaField('daily','240')");a.allow(false);a.history.go(-1);assert.equal(r('current'),'dna');assert.equal(r('dnaDraft.daily'),'240');a.allow(true);
 r("saveDna();setDnaScope('profile');updateDnaField('focus','nature');saveDna()");
 assert.equal(r('tcAccount.dirty()'),true);assert.equal(a.storage[K],saved);assert.equal(rows[users['first@example.test'].id],undefined);
 // PR-012: a confirmed Plan B decision stages only in the current account until explicit save.
 r("commitRecordChange(()=>state.activities.push({id:'qa-planb',title:'Synthetic account activity',status:'Planned',dayDate:'',startTime:'',durationMinutes:60}));go('trip');openPlanB(0)");
 assert.equal(r('current'),'planb');assert.equal(r('planBPreview.options[0].type'),'postpone');
 a.history.go(-1);assert.equal(r('current'),'trip');assert.equal(r('planBPreview'),null);a.history.go(1);assert.equal(r('current'),'planb');
 assert.equal(r("applyPlanB(planBPreview.options.findIndex(o=>o.type==='postpone'),planBPreview.serial)"),true);
 assert.equal(r('state.activities[0].status'),'Postponed');assert.equal(a.storage[K],saved);assert.equal(rows[users['first@example.test'].id],undefined);
 r("dispatchAction('accountSave')");await settle();assert.equal(rows[users['first@example.test'].id].data.activities[0].status,'Postponed');assert.equal(rows[users['first@example.test'].id].data.travelDNA.focus,'nature');assert.equal(rows[users['first@example.test'].id].data.trip.dna.daily,'240');assert.equal(r('tcAccount.dirty()'),false);
 r("go('account');dispatchAction('accountLogout')");await settle();assert.equal(r('current'),'entry');assert.equal(r('inAccountMode()'),false);
 a.history.go(-1);assert.equal(r('current'),'entry');assert.equal(r('inAccountMode()'),false);assert.doesNotMatch(a.html,/first@example.test|Private old trip/);
 assert.equal(a.storage[K],saved);assert.doesNotMatch(JSON.stringify(a.historyEntries),/first@example.test|access-token|refresh-token|private-id/);
 async function loginFresh(email){
  const next=boot({[K]:saved},config,false);next.run('entryLogin()');next.field('accountEmail').value=email;
  const wait=async()=>{for(let i=0;i<100&&next.run('tcAccount.busy()');i++)await new Promise(resolve=>setTimeout(resolve,2));assert.equal(next.run('tcAccount.busy()'),false);};
  for(const x of next.listeners.submit)x({target:{tagName:'FORM',dataset:{submit:'accountSend'}},preventDefault(){}});
  await wait();next.field('accountCode').value='123456';
  for(const x of next.listeners.submit)x({target:{tagName:'FORM',dataset:{submit:'accountVerify'}},preventDefault(){}});
  await wait();assert.equal(next.run('inAccountMode()'),true);return next;
 }
 const second=await loginFresh('second@example.test');assert.equal(second.run('hasDna()'),false);assert.equal(second.run('state.activities.length'),0);assert.equal(second.storage[K],saved);
 const first=await loginFresh('first@example.test');assert.equal(first.run('effectiveDna().focus'),'nature');assert.equal(first.run('state.activities[0].status'),'Postponed');assert.equal(first.run('effectiveDna().daily'),'240');assert.equal(first.storage[K],saved);
 console.log('PR-010B.1 account navigation isolation passed (simulated auth transport; no live Supabase).');
})().catch(e=>{console.error(e);process.exitCode=1});
