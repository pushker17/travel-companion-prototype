// PR-010A.1 explicit guest recovery integration with a deterministic simulated auth/data API.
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
 let html='',allow=true,fields={},alerts=[],listeners={},writes=[],failWrites=false,failReads=false,afterRead=null;
 const node=()=>({value:'',checked:false,hidden:false,open:false,dataset:{},classList:{toggle(){},add(){},remove(){}},setAttribute(){},focus(){},showModal(){this.open=true},close(){this.open=false},addEventListener(){}});
 const content={get innerHTML(){return html},set innerHTML(v){html=v;snapshots.push(v);},addEventListener(){}};
 const document={getElementById:k=>k==='content'?content:(fields[k]??=node()),querySelectorAll:()=>[],querySelector:()=>null,documentElement:{dataset:{},style:{setProperty(){}}},addEventListener:(name,fn)=>{(listeners[name]??=[]).push(fn);}};
 const ctx={document,window:{scrollTo(){},scrollY:0,matchMedia(){return {matches:false,addEventListener(){}}}},URL,crypto:webcrypto,TextEncoder,btoa,AbortController,setTimeout,clearTimeout,isSecureContext:true,fetch:fetcher,
 localStorage:{getItem(k){if(failReads&&k===K)throw Error("storage blocked");const v=storage[k]??null;if(k===K&&afterRead){const hook=afterRead;afterRead=null;hook();}return v;},setItem(k,v){if(failWrites)throw Error('quota');storage[k]=v;writes.push(k)},removeItem(k){delete storage[k];writes.push(k)}},
 confirm:()=>allow,alert:v=>alerts.push(v),prompt:()=>null,console:{...console,warn(){}}};
 vm.createContext(ctx);
 vm.runInContext('const TC_ACCOUNT_CONFIG='+JSON.stringify(cfg)+';',ctx);
 for(const script of scripts)vm.runInContext(script,ctx);if(enter)vm.runInContext("if(localTripAvailable()==='absent')entryGuest();else recoverGuest()",ctx);
 return {run:s=>vm.runInContext(s,ctx),get html(){return html},storage,alerts,writes,field:document.getElementById,allow:x=>allow=x,ctx,listeners,failWrites:x=>failWrites=x,failReads:x=>failReads=x,afterRead:f=>afterRead=f};
}
const settle=async t=>{for(let i=0;i<100&&t.run('tcAccount.busy()');i++)await new Promise(r=>setTimeout(r,2));assert.equal(t.run('tcAccount.busy()'),false,'account operation completed');};
const action=async(t,a)=>{assert.equal(t.run("dispatchAction('"+a+"')"),true);await settle(t);};
const signIn=async(t,email)=>{
 t.run("entryLogin()");t.field('accountEmail').value=email;
 for(const handler of t.listeners.submit)handler({target:{tagName:'FORM',dataset:{submit:'accountSend'}},preventDefault(){}});await settle(t);assert.match(t.html,/one-time code/);
 t.field('accountCode').value='123456';for(const handler of t.listeners.submit)handler({target:{tagName:'FORM',dataset:{submit:'accountVerify'}},preventDefault(){}});await settle(t);
 assert.equal(t.run('inAccountMode()'),true);assert.equal(t.field('accountCode').value,'');assert.equal(t.run('current'),'home');
};
const localDate=offset=>{const d=new Date();d.setDate(d.getDate()+offset);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const trip=(id,name,start='',end='')=>({id,name,destination:'Goa',startDate:start,endDate:end,dates:''});
const arch=(t,activities=[])=>({trip:t,activities,archivedAt:'2026-01-01T00:00:00Z'});
const fixture={schemaVersion:1,trip:trip('active-id','Active private trip',localDate(-1),localDate(1)),activities:[{id:'active-a',title:'Active plan',status:'Planned',category:'food'}],savedPlaces:[],issues:[{id:'old-i',tripId:'past-id',category:'Transport delay',status:'Resolved',notes:'Keep this'}],retrospectives:[{id:'old-r',tripId:'past-id',tripName:'Past private trip',rating:'4',wentWell:'Keep this review'}],memories:[{id:'old-m',text:'I enjoyed beaches',approved:true,retrospectiveId:'old-r'}],feedback:[{id:'old-f',rating:'5',category:'Trip planning'}],tripArchive:[
 arch(trip('next-id','Upcoming private trip',localDate(4),localDate(8))),
 arch(trip('past-id','Past private trip',localDate(-8),localDate(-4)),Array.from({length:14},(_,i)=>({id:'old-a'+i,title:'Past activity '+(i+1),status:i===0?'Completed':'Planned',category:'leisure',completionConfirmed:i===0}))),
 arch(trip('draft-id','Undated private trip')),
 ...Array.from({length:10},(_,i)=>arch(trip('future-'+i,'Future option '+i,localDate(10+i),localDate(11+i))))
]};
const read=x=>JSON.parse(x);
(async()=>{
 const saved=JSON.stringify(fixture),ui=JSON.stringify({personalisationConsent:true,theme:'dark',mode:'comfort',focusedDays:{'active-id':localDate(0)},tourStatus:'completed',welcomeDone:true});
 const local={[K]:saved,[U]:ui};
 const hasOld=/Active private trip|Upcoming private trip|Past private trip|Undated private trip|Active plan|Keep this review|I enjoyed beaches/;
 const a=boot(local),r=a.run;
 const assertBlank=t=>{
  assert.equal(t.run('current'),'home');assert.equal(t.run('state.trip.name'),'My new trip');assert.equal(t.run('state.trip.destination'),'');
  assert.equal(t.run('journeyEntries().length'),0);assert.equal(t.run('JSON.stringify(RECORD_LISTS.map(k=>state[k].length))'),'[0,0,0,0,0,0,0]');
  assert.match(t.html,/No trips planned yet/);assert.match(t.html,/Create a new trip/);assert.doesNotMatch(t.html,hasOld);
 };
 assert.equal(r('current'),'entry');assert.match(a.html,/Recover saved guest trips/);assert.doesNotMatch(a.html,hasOld);assert.equal(a.writes.length,0);
 assert.equal(r("dispatchAction('entryGuest')"),true);assertBlank(a);
 assert.equal(r('temporaryMode'),true);assert.equal(r('entryScratch'),true);assert.equal(r('personalisationEnabled()'),false);
 assert.equal(r('ui.mode'),'comfort');assert.equal(r('ui.theme'),'dark');assert.equal(r('ui.tourStatus'),'new');assert.equal(r('Object.keys(ui.focusedDays).length'),0);
 assert.match(a.html,/Fresh guest · Temporary session/);assert.match(a.html,/Try a sample trip/);assert.match(a.html,/Recover saved guest trips/);
 // Every fresh workspace route must be independent of all stored travel history.
 for(const p of ['home','trip','journeys','explore','help','review','memory','feedback','privacy','account']){
  r("go('"+p+"')");assert.doesNotMatch(a.html,hasOld,p+' leaked prior data');
 }
 r("go('home');chooseIntent('plan')");assert.equal(r('current'),'trip');assert.equal(r('tripView'),'settings');
 r("commitRecordChange(()=>{state.trip.name='New temporary trip';state.trip.destination='Pune';state.activities.push({id:'new-act',title:'New plan',status:'Planned'})})");
 assert.equal(a.storage[K],saved);assert.equal(a.storage[U],ui);assert.equal(a.writes.length,0);
 // Nested practice restores the new temporary workspace, never the stored guest workspace.
 r("go('home');enterSample()");assert.equal(r('demoMode'),true);assert.equal(r('entryScratch'),true);assert.match(a.html,/Sample Goa getaway/);
 r("state.trip.name='Temporary sample edit';persist();recoverGuest();exitTemporary()");assert.equal(r('demoMode'),true);assert.equal(r('state.trip.name'),'Temporary sample edit');
 r('exitSample()');assert.equal(r('demoMode'),false);assert.equal(r('temporaryMode'),true);assert.equal(r('state.trip.name'),'New temporary trip');assert.equal(a.storage[K],saved);
 // Explicit recovery from scratch requires confirmation; cancel leaves the new plan.
 a.allow(false);r("dispatchAction('entryRecover')");assert.equal(r('state.trip.name'),'New temporary trip');assert.equal(r('temporaryMode'),true);assert.equal(a.storage[K],saved);
 a.allow(true);r("dispatchAction('entryRecover')");assert.equal(r('state.trip.name'),'Active private trip');assert.equal(r('temporaryMode'),false);assert.equal(r('state.tripArchive.length'),fixture.tripArchive.length);assert.equal(r('state.feedback.length'),1);assert.equal(r('personalisationEnabled()'),true);assert.equal(a.storage[K],saved);assert.equal(a.storage[U],ui);
 // Recovery followed by a deliberate new trip safely archives the previously active trip.
 r("homeNewTrip()");assert.equal(r('current'),'trip');assert.equal(r('state.trip.name'),'My new trip');assert.ok(r("state.tripArchive.some(a=>a.trip.id==='active-id')"));assert.equal(r('state.retrospectives[0].tripId'),'past-id');assert.equal(r('state.memories.length'),1);assert.equal(r('state.feedback.length'),1);
 const afterNew=a.storage[K];r("go('home');entryWelcome()");assert.equal(r('current'),'entry');r("dispatchAction('entryGuest')");assertBlank(a);assert.equal(a.storage[K],afterNew);
 // Reload and direct recovery continue to be distinct choices.
 const b=boot(local);b.run("dispatchAction('entryGuest')");assertBlank(b);
 b.run("exitTemporary()");assert.equal(b.run('current'),'entry');b.run("dispatchAction('entryRecover')");assert.equal(b.run('state.tripArchive.length'),fixture.tripArchive.length+1);assert.equal(b.storage[K],afterNew);
 // No previous local records: first trip is saved normally, and next entry starts empty.
 const brand=boot({});brand.run("dispatchAction('entryGuest')");assertBlank(brand);assert.equal(brand.run('temporaryMode'),false);
 assert.equal(brand.run("commitRecordChange(()=>{state.trip.name='First real new trip';state.trip.destination='Goa'})"),true);
 assert.equal(JSON.parse(brand.storage[K]).trip.name,'First real new trip');
 const again=boot(brand.storage);again.run("dispatchAction('entryGuest')");assertBlank(again);assert.equal(again.run('temporaryMode'),true);assert.doesNotMatch(again.html,/First real new trip/);
 // Race: another tab writes a record just after the guest entry presence probe.
 const race=boot({});race.afterRead(()=>{race.storage[K]=saved;});race.run('entryGuest()');assertBlank(race);assert.equal(race.run('temporaryMode'),false);
 assert.equal(race.run("commitRecordChange(()=>{state.trip.name='Conflicting edit'})"),false);assert.equal(race.storage[K],saved);assert.equal(race.run('state.trip.name'),'My new trip');
 // Corrupt records or unavailable storage must not be erased or loaded on guest entry.
 const damaged=boot({[K]:'{malformed old private records'});damaged.run('entryGuest()');assertBlank(damaged);assert.equal(damaged.run('temporaryMode'),true);assert.equal(damaged.storage[K],'{malformed old private records');
 damaged.run('recoverGuest()');assert.equal(damaged.run('storageReadFailed'),true);assert.match(damaged.html,/Saved data could not be read/);assert.equal(damaged.storage[K],'{malformed old private records');
 const unavailable=boot({[K]:saved});unavailable.failReads(true);unavailable.run('entryGuest()');assertBlank(unavailable);assert.equal(unavailable.run('temporaryMode'),true);assert.equal(unavailable.storage[K],saved);
 // Previous records removed by another tab: recovery must not discard new scratch data.
 const removed=boot({[K]:saved});removed.run("entryGuest();state.trip.name='Unsaved scratch name';persist()");delete removed.storage[K];removed.run('recoverGuest()');assert.equal(removed.run('state.trip.name'),'Unsaved scratch name');assert.equal(removed.run('temporaryMode'),true);
 // Guest recovery cannot cross account sign-in or account ownership boundaries.
 const accounts=boot({[K]:saved,[U]:ui});accounts.run('entryLogin();recoverGuest()');assert.equal(accounts.run('current'),'account');assert.doesNotMatch(accounts.html,hasOld);
 await signIn(accounts,'first@example.test');assertBlank(accounts);assert.equal(accounts.run('inAccountMode()'),true);
 accounts.run("dispatchAction('entryRecover')");assertBlank(accounts);
 accounts.run("commitRecordChange(()=>{state.trip.name='First account private trip'});go('account')");await action(accounts,'accountSave');
 const first=users['first@example.test'].id;assert.equal(rows[first].data.trip.name,'First account private trip');assert.equal(accounts.storage[K],saved);
 await action(accounts,'accountLogout');assert.equal(accounts.run('current'),'entry');assert.doesNotMatch(accounts.html,/First account private trip|Active private trip/);
 accounts.run("dispatchAction('entryGuest')");assertBlank(accounts);assert.equal(accounts.storage[K],saved);
 const returning=boot(accounts.storage);await signIn(returning,'first@example.test');assert.match(returning.html,/First account private trip/);assert.doesNotMatch(returning.html,hasOld);
 const second=boot(accounts.storage);await signIn(second,'second@example.test');assertBlank(second);assert.doesNotMatch(second.html,/First account private trip/);assert.equal(second.storage[K],saved);
 const html=fs.readFileSync(root+'/index.html','utf8');assert.match(html,/connect-src 'none'/);assert.equal((html.match(/\?v=pr023a1"/g)||[]).length,8);
 if(process.env.MARKUP_DUMP)fs.writeFileSync(process.env.MARKUP_DUMP,JSON.stringify(snapshots));
 console.log('PR-010A.1 passed: one-click fresh guest despite saved data, all routes isolated, explicit recovery/cancel, temporary sample, new saved trip, reload, concurrent-write safety, malformed/unavailable recovery, account isolation, and coherent asset versions.');
})().catch(e=>{console.error(e);process.exitCode=1;});
