// Full guest + account integration with a deterministic simulated auth/data API.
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
function boot(storage={},cfg=config){
 let html='',allow=true,fields={},alerts=[],listeners={},writes=[];
 const node=()=>({value:'',checked:false,hidden:false,open:false,dataset:{},classList:{toggle(){},add(){},remove(){}},setAttribute(){},focus(){},showModal(){this.open=true},close(){this.open=false},addEventListener(){}});
 const content={get innerHTML(){return html},set innerHTML(v){html=v;snapshots.push(v);},addEventListener(){}};
 const document={getElementById:k=>k==='content'?content:(fields[k]??=node()),querySelectorAll:()=>[],querySelector:()=>null,documentElement:{dataset:{},style:{setProperty(){}}},addEventListener:(name,fn)=>{(listeners[name]??=[]).push(fn);}};
 const ctx={document,window:{scrollTo(){},scrollY:0,matchMedia(){return {matches:false,addEventListener(){}}}},URL,crypto:webcrypto,TextEncoder,btoa,AbortController,setTimeout,clearTimeout,isSecureContext:true,fetch:fetcher,
 localStorage:{getItem:k=>storage[k]??null,setItem(k,v){storage[k]=v;writes.push(k)},removeItem(k){delete storage[k];writes.push(k)}},
 confirm:()=>allow,alert:v=>alerts.push(v),prompt:()=>null,console:{...console,warn(){}}};
 vm.createContext(ctx);
 vm.runInContext('const TC_ACCOUNT_CONFIG='+JSON.stringify(cfg)+';',ctx);
 for(const script of scripts)vm.runInContext(script,ctx);vm.runInContext("if(localTripAvailable()==='absent')entryGuest();else recoverGuest()",ctx);
 return {run:s=>vm.runInContext(s,ctx),get html(){return html},storage,alerts,writes,field:document.getElementById,allow:x=>allow=x,ctx,listeners};
}
const settle=async t=>{for(let i=0;i<100&&t.run('tcAccount.busy()');i++)await new Promise(r=>setTimeout(r,2));assert.equal(t.run('tcAccount.busy()'),false,'account operation completed');};
const action=async(t,a)=>{assert.equal(t.run("dispatchAction('"+a+"')"),true);await settle(t);};
const signIn=async(t,email)=>{
 t.run("go('account')");t.field('accountEmail').value=email;
 for(const handler of t.listeners.submit)handler({target:{tagName:'FORM',dataset:{submit:'accountSend'}},preventDefault(){}});await settle(t);assert.match(t.html,/one-time code/);
 t.field('accountCode').value='123456';for(const handler of t.listeners.submit)handler({target:{tagName:'FORM',dataset:{submit:'accountVerify'}},preventDefault(){}});await settle(t);
 assert.equal(t.run('inAccountMode()'),true);assert.equal(t.field('accountCode').value,'');assert.equal(t.run('current'),'home');t.run("go('account')");
};
(async()=>{
 const guest=boot({}, {url:'',publishableKey:'',allowNewAccounts:false}),g=guest.run;
 assert.match(guest.html,/Your journey, made easier/);g("go('account')");assert.match(guest.html,/Cloud accounts are not connected yet/);assert.equal(requests.length,0);
 const invalid=boot({}, {...config,publishableKey:'sb_secret_DO_NOT_USE'});invalid.run("go('account')");assert.match(invalid.html,/not connected yet/);assert.equal(requests.length,0);
 const t=boot(),run=t.run,storage=t.storage;
 run("state.trip.name='Guest Goa';state.trip.destination='Goa';state.trip.startDate='2027-02-03';state.trip.endDate='2027-02-10';state.activities=[{id:'guest-a',title:'Candolim Beach',status:'Completed',category:'leisure',guideKey:'candolim'}];state.memories=[{id:'m',text:'I enjoyed beaches',approved:true}];persist();setPersonalisation(true)");
 // PR-P03: opted-in trip projections and occurrence history are local-only, even on explicit travel copy.
 run("commitRecordChange(()=>{state.priorities=[{id:'priority-guest',title:'Private synthetic guest priority',category:'financial',dueDate:'2027-01-05',dueTime:'',recurrence:'monthly',importance:'normal',travelRelevant:true,notes:'Synthetic',archived:false,occurrences:{completed:[{dueDate:'2027-01-05',dueTime:'',completedAt:'2027-01-05T10:00:00.000Z'}],snooze:{dueDate:'2027-02-05',date:'2027-02-06',time:'09:00'}}}]})");
 const guestRecord=storage[K];
 run("go('trip')");assert.match(t.html,/Priorities around this trip/);assert.match(t.html,/Private synthetic guest priority/);assert.equal(storage[K],guestRecord);
 run("go('account')");assert.match(t.html,/Sign in with your email/);
 t.field('accountEmail').value='not-an-email';await run('tcAccount.send()');assert.equal(requests.length,0);
 issueShortSession=true;await signIn(t,'first@example.test');assert.equal(run('state.activities.length'),0);assert.equal(run('personalisationEnabled()'),false);
 assert.equal(storage[K],guestRecord);assert.equal(JSON.parse(storage[U]).personalisationConsent,true);run("changeUiSetting('theme','dark')");assert.equal(JSON.parse(storage[U]).theme,'dark');assert.equal(JSON.parse(storage[U]).personalisationConsent,true);
 assert.equal(requests.filter(r=>r.path.includes('tc_write_workspace')).length,0);
 assert.ok(requests.some(r=>r.path.includes('grant_type=refresh_token')),'short session refreshed');
 const first=users['first@example.test'].id,second=users['second@example.test'].id;for(const route of ['home','trip','explore','help','review','memory','feedback','privacy','account'])run("go('"+route+"')");
 t.allow(false);await action(t,'accountCopy');assert.equal(run('state.activities.length'),0);t.allow(true);
 await action(t,'accountCopy');assert.equal(run('state.trip.name'),'Guest Goa');assert.equal(run('tcAccount.dirty()'),true);assert.equal(run('personalisationEnabled()'),false);
 assert.equal(rows[first],undefined,'copy is not an upload');
 assert.equal(run("Object.hasOwn(state,'priorities')"),false);
 run("go('trip')");assert.doesNotMatch(t.html,/Priorities around this trip|Private synthetic guest priority/);
 run("go('priorities')");assert.match(t.html,/device-local in this pilot/);assert.doesNotMatch(t.html,/Private synthetic guest priority/);
 assert.equal(run("dispatchAction('priorityNew')"),false);
 assert.equal(storage[K],guestRecord);
 // No account save or staging can send an unexpectedly injected priority record.
 const beforePriorityRequests=requests.length;
 run("state.priorities=JSON.parse(localStorage.getItem(STORAGE_KEY)).priorities;go('trip')");assert.equal(run("priorityTravelModel().kind"),'unavailable');assert.doesNotMatch(t.html,/Priorities around this trip|Private synthetic guest priority/);run("go('today')");assert.equal(run("priorityTodayModel().kind"),"unavailable");assert.doesNotMatch(t.html,/Personal priorities today|Private synthetic guest priority/);assert.equal(run("dispatchAction('priorityComplete','priority-guest','2027-02-05')"),false);run("go('account')");
 assert.equal(run("tcAccount.stage()"),false);
 await action(t,'accountSave');assert.equal(requests.length,beforePriorityRequests);
 run("delete state.priorities");
 
 // PR-013A: a structured preference stages in the active account workspace only.
 run("go('explore')");const preLearningRequests=requests.length;assert.equal(run("learningChoice('category:food','future:less')"),true);assert.equal(run("learningFit({interest:'food'})"),null);assert.equal(requests.length,preLearningRequests);assert.equal(rows[first],undefined);assert.equal(storage[K],guestRecord);
 // PR-014C: journey location data stages, never automatically syncs or modifies the guest record.
 run("go('trip');setSettingsTab('locations')");
 for(const [k,v] of Object.entries({journeyStayName:'Synthetic account hotel',journeyStayArea:'Candolim',journeyArrivalName:'Synthetic arrival',journeyArrivalType:'airport',journeyArrivalArea:'',journeyMode:'taxi',journeyKm:'10',journeyMinutes:'30'}))t.field(k).value=v;
 const beforeLocationRequests=requests.length;
 assert.equal(run('saveJourneyContext()'),true);assert.equal(requests.length,beforeLocationRequests);assert.equal(rows[first],undefined);assert.equal(storage[K],guestRecord);
 // PR-014D.1: optional named activity + review fields use the same validated account staging boundary.
 const beforeExperienceRequests=requests.length;
 assert.equal(run("commitRecordChange(()=>{state.activities[0].experience={destination:'Goa',placeName:'Synthetic beach',area:'Candolim'};state.activities[0].experienceReview={rating:4,revisit:'yes',notes:'Synthetic reflection'};state.travelDNA={diet:'vegan'};})"),true);
 assert.equal(requests.length,beforeExperienceRequests);assert.equal(rows[first],undefined);assert.equal(storage[K],guestRecord);
 // PR-014E: actual confirmed optimiser apply stages dates/times only, never uploads.
 run("commitRecordChange(()=>{const a=new Date();a.setDate(a.getDate()+2);state.trip.startDate=state.trip.endDate=dateKey(a);state.activities.push({id:'opt-account',title:'Flexible synthetic activity',category:'food',status:'Planned',dayDate:state.trip.startDate,startTime:'07:00',durationMinutes:60})});go('trip');setTripView('overview')");
 assert.equal(run("dispatchAction('openItineraryOptimizer')"),true);t.field('itineraryOptions').querySelectorAll=()=>[{value:'opt-account'}];t.field('itineraryStart').value='09:00';t.field('itineraryEnd').value='19:00';
 const beforeOptimiseRequests=requests.length;
 assert.equal(run("dispatchAction('previewItinerary')"),true);assert.equal(run("state.activities.find(a=>a.id==='opt-account').startTime"),'07:00');
 assert.equal(run("dispatchAction('applyItinerary',itineraryPreview.serial)"),true);assert.equal(run("state.activities.find(a=>a.id==='opt-account').startTime"),'09:00');
 assert.equal(requests.length,beforeOptimiseRequests);assert.equal(rows[first],undefined);assert.equal(storage[K],guestRecord);
 await action(t,'accountSave');assert.equal(Object.hasOwn(rows[first].data,'priorities'),false);assert.equal(rows[first].data.activities[0].experience.placeName,'Synthetic beach');assert.equal(rows[first].data.activities[0].experienceReview.rating,4);assert.equal(rows[first].data.activities.find(a=>a.id==='opt-account').startTime,'09:00');assert.equal(rows[first].data.travelDNA.diet,'vegan');assert.equal(rows[first].data.memories.find(m=>m.learning).learning.direction,'less');assert.equal(rows[first].data.trip.name,'Guest Goa');assert.equal(rows[first].revision,1);assert.equal(rows[first].data.trip.journeyContext.stayName,'Synthetic account hotel');assert.equal(rows[first].data.trip.journeyContext.transfer.minutes,30);assert.equal(run('tcAccount.dirty()'),false);
 assert.equal(storage[K],guestRecord);
 run("go('trip');commitRecordChange(()=>{state.trip.name='Account-only Goa'})");assert.equal(run('tcAccount.dirty()'),true);assert.equal(storage[K],guestRecord);assert.equal(rows[first].data.trip.name,'Guest Goa');
 run("go('privacy');setPersonalisation(true)");assert.equal(run('personalisationEnabled()'),true);assert.equal(run("learningFit({interest:'food'}).direction"),'less');assert.equal(JSON.parse(storage[U]).personalisationConsent,true);
 await action(t,'accountSave');assert.equal(rows[first].data.trip.name,'Account-only Goa');assert.equal(rows[first].history_consent,true);assert.equal(rows[first].revision,2);
 run("go('privacy');setPersonalisation(false)");assert.equal(rows[first].history_consent,true);assert.equal(JSON.parse(storage[U]).personalisationConsent,true);
 await action(t,'accountSave');assert.equal(rows[first].history_consent,false);assert.equal(rows[first].revision,3);
 // Account-mode temporary and sample records stay in memory and cannot reach the saved workspace.
 const before=clone(rows[first]),requestCount=requests.length;
 run("enterTemporary();state.trip.name='Temporary secret';persist()");await action(t,'accountSave');assert.equal(requests.length,requestCount);assert.equal(run('temporaryMode'),true);
 run('exitTemporary()');assert.equal(run('state.trip.name'),'Account-only Goa');run("enterSample();state.trip.name='Sample secret';persist()");await action(t,'accountSave');assert.deepEqual(rows[first],before);run('exitSample()');
 // Form edits use the same existing app model; local-data erase may not affect guest.
 run("go('privacy');eraseAllLocalData()");assert.equal(run('current'),'account');assert.equal(storage[K],guestRecord);
 // Second signed-in browser has its own workspace.
 const b=boot(storage);await signIn(b,'second@example.test');assert.equal(b.run('state.activities.length'),0);assert.equal(b.run('state.trip.name'),'My new trip');assert.equal(b.run('state.memories.some(m=>m.learning)'),false);assert.equal(b.run('state.trip.journeyContext'),undefined);
 b.run("commitRecordChange(()=>{state.trip.name='Second user trip'})");await action(b,'accountSave');assert.equal(rows[second].data.trip.name,'Second user trip');assert.equal(rows[first].data.trip.name,'Account-only Goa');
 await action(b,'accountLogout');assert.equal(b.run('inAccountMode()'),false);assert.equal(b.run('current'),'entry');b.run("recoverGuest()");assert.equal(b.run('state.trip.name'),'Guest Goa');
 assert.ok(!JSON.stringify(storage).includes('access-token-'));assert.ok(!JSON.stringify(storage).includes('refresh-token-'));assert.ok(!JSON.stringify(storage).includes('Account-only Goa'));assert.ok(!JSON.stringify(storage).includes('Second user trip'));
 // Another version wins; stale tab keeps its staged data and cannot overwrite.
 rows[first].revision++;rows[first].data.trip.name='Newer cloud version';
 run("commitRecordChange(()=>{state.trip.name='Stale edit'})");await action(t,'accountSave');assert.match(t.html,/Nothing was overwritten/);assert.equal(rows[first].data.trip.name,'Newer cloud version');assert.equal(run('state.trip.name'),'Stale edit');assert.equal(run('tcAccount.dirty()'),true);
 const requestTotal=requests.length;await action(t,'accountSave');assert.equal(requests.length,requestTotal,'conflict stops retries');
 t.allow(false);await action(t,'accountReload');assert.equal(run('state.trip.name'),'Stale edit');t.allow(true);await action(t,'accountReload');assert.equal(run('state.trip.name'),'Newer cloud version');assert.equal(run('tcAccount.dirty()'),false);
 // Lost response after successful write is not reported as successful, and cannot be silently retried.
 run("commitRecordChange(()=>{state.trip.name='Response lost'})");mockFailure=true;await action(t,'accountSave');assert.equal(run('tcAccount.dirty()'),true);assert.match(t.html,/may have reached the server/);assert.equal(rows[first].data.trip.name,'Response lost');
 await action(t,'accountReload');assert.equal(run('state.trip.name'),'Response lost');assert.equal(run('tcAccount.dirty()'),false);
 // Staging newer changes while an earlier explicit save is in flight leaves dirty state.
 let release;holdWrite=new Promise(r=>{release=r});
 run("go('trip');commitRecordChange(()=>{state.trip.name='Earlier version'});dispatchAction('accountSave')");
 await new Promise(r=>setTimeout(r,5));run("commitRecordChange(()=>{state.trip.name='Later edit'})");release();await settle(t);assert.equal(run('tcAccount.dirty()'),true);assert.equal(rows[first].data.trip.name,'Earlier version');
 await action(t,'accountSave');assert.equal(rows[first].data.trip.name,'Later edit');assert.equal(run('tcAccount.dirty()'),false);
 // Destroy only account snapshot after explicit typed confirmation, preserving a revision tombstone.
 run("go('account')");t.field('accountEraseConfirm').value='delete';await action(t,'accountDelete');assert.equal(rows[first].data.trip.name,'Later edit');
 t.field('accountEraseConfirm').value='DELETE ACCOUNT DATA';t.allow(false);await action(t,'accountDelete');assert.equal(rows[first].data.trip.name,'Later edit');
 t.allow(true);t.field('accountEraseConfirm').value='DELETE ACCOUNT DATA';const prev=rows[first].revision;await action(t,'accountDelete');assert.equal(rows[first].data,null);assert.equal(rows[first].revision,prev+1);assert.equal(rows[first].history_consent,false);assert.equal(run('state.activities.length'),0);assert.equal(storage[K],guestRecord);assert.equal(rows[second].data.trip.name,'Second user trip');
 await action(t,'accountLogout');assert.equal(run('inAccountMode()'),false);assert.equal(run('current'),'entry');run("recoverGuest()");assert.equal(run('state.trip.name'),'Guest Goa');assert.equal(storage[K],guestRecord);
 assert.equal(run('personalisationEnabled()'),true);assert.equal(run('state.priorities[0].title'),'Private synthetic guest priority');assert.equal(run('state.priorities[0].occurrences.completed.length'),1);assert.equal(run('state.priorities[0].occurrences.snooze.date'),'2027-02-06');
 // Unconfigured HTML has strict CSP; integration scripts are same-origin, no external SDK.
 const html=fs.readFileSync(root+'/index.html','utf8');assert.match(html,/connect-src 'none'/);assert.match(html,/js\/account-config.js\?v=pr022b3/);assert.match(html,/js\/account-client.js\?v=pr022b3/);assert.match(html,/js\/account.js\?v=pr022b3/);
 assert.doesNotMatch(html+scripts.join('\n'),/<[a-z][^>]*\son[a-z]+\s*=/i);
 if(process.env.MARKUP_DUMP)fs.writeFileSync(process.env.MARKUP_DUMP,JSON.stringify(snapshots));
 console.log('PR-010 smoke passed: guest fallback, optional OTP flow (simulated), no automatic upload, session-only credentials, manual private save, separate users, revision conflicts, lost response, concurrent staged edits, sample/temporary isolation, consent, migration, typed cloud deletion and logout.');
})().catch(e=>{console.error(e);process.exitCode=1;});
