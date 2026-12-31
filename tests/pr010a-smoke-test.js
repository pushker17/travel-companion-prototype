// PR-010A onboarding / journeys integration with a deterministic simulated auth/data API.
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
 let html='',allow=true,fields={},alerts=[],listeners={},writes=[],failWrites=false;
 const node=()=>({value:'',checked:false,hidden:false,open:false,dataset:{},classList:{toggle(){},add(){},remove(){}},setAttribute(){},focus(){},showModal(){this.open=true},close(){this.open=false},addEventListener(){}});
 const content={get innerHTML(){return html},set innerHTML(v){html=v;snapshots.push(v);},addEventListener(){}};
 const document={getElementById:k=>k==='content'?content:(fields[k]??=node()),querySelectorAll:()=>[],querySelector:()=>null,documentElement:{dataset:{},style:{setProperty(){}}},addEventListener:(name,fn)=>{(listeners[name]??=[]).push(fn);}};
 const ctx={document,window:{scrollTo(){},scrollY:0,matchMedia(){return {matches:false,addEventListener(){}}}},URL,crypto:webcrypto,TextEncoder,btoa,AbortController,setTimeout,clearTimeout,isSecureContext:true,fetch:fetcher,
 localStorage:{getItem:k=>storage[k]??null,setItem(k,v){if(failWrites)throw Error('quota');storage[k]=v;writes.push(k)},removeItem(k){delete storage[k];writes.push(k)}},
 confirm:()=>allow,alert:v=>alerts.push(v),prompt:()=>null,console:{...console,warn(){}}};
 vm.createContext(ctx);
 vm.runInContext('const TC_ACCOUNT_CONFIG='+JSON.stringify(cfg)+';',ctx);
 for(const script of scripts)vm.runInContext(script,ctx);if(enter)vm.runInContext("if(localTripAvailable()==='absent')entryGuest();else recoverGuest()",ctx);
 return {run:s=>vm.runInContext(s,ctx),get html(){return html},storage,alerts,writes,field:document.getElementById,allow:x=>allow=x,ctx,listeners,failWrites:x=>failWrites=x};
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
 const blank=boot({}, {url:'',publishableKey:'',allowNewAccounts:false});
 const g=blank.run;
 assert.equal(g('current'),'entry');assert.equal(g('state.activities.length'),0);assert.match(blank.html,/Continue as guest/);assert.match(blank.html,/Sign in \/ Create account/);assert.match(blank.html,/not connected yet/);assert.equal(blank.writes.length,0);
 assert.equal(g("go('trip')"),false);assert.equal(g("dispatchAction('enterSample')"),false);assert.equal(g('persist()'),false);
 g('entryLogin()');assert.equal(g('current'),'account');assert.match(blank.html,/Cloud accounts are not connected yet/);g('entryBack()');assert.equal(g('current'),'entry');g('entryGuest()');
 assert.equal(g('current'),'home');assert.match(blank.html,/No trips planned yet/);assert.match(blank.html,/Create a new trip/);assert.match(blank.html,/Take a quick tour/);assert.equal(blank.storage[K],undefined);assert.equal(g('journeyEntries().length'),0);
 g("chooseIntent('plan')");assert.equal(g('current'),'trip');assert.equal(g('tripView'),'settings');
 const saved=JSON.stringify(fixture),i=boot({[K]:saved,[U]:JSON.stringify({personalisationConsent:true,theme:'dark'})}),u=i.run,uiRaw=i.storage[U];
 assert.equal(u('current'),'entry');assert.equal(u('state.tripArchive.length'),0);assert.doesNotMatch(i.html,/private trip/);assert.equal(i.writes.length,0);
 assert.match(i.html,/Recover saved guest trips/);u('entryGuest()');assert.doesNotMatch(i.html,/private trip/);assert.equal(u('current'),'home');assert.equal(u('temporaryMode'),true);assert.equal(u('personalisationEnabled()'),false);assert.match(i.html,/Temporary session/);assert.match(i.html,/No trips planned yet/);
 u("state.trip.name='Scratch private trip';state.activities.push({id:'tmp',title:'scratch',status:'Planned'});persist();go('trip')");
 assert.equal(i.storage[K],saved);assert.equal(i.storage[U],uiRaw);i.allow(false);u('exitTemporary()');assert.equal(u('temporaryMode'),true);i.allow(true);u('exitTemporary()');assert.equal(u('current'),'entry');assert.doesNotMatch(i.html,/private trip/);assert.equal(i.storage[K],saved);
 u('recoverGuest()');assert.equal(u('current'),'home');assert.equal(u('personalisationEnabled()'),true);assert.match(i.html,/Active private trip/);assert.match(i.html,/My journeys/);
 assert.deepEqual(read(u('JSON.stringify(journeyCounts())')),{active:1,upcoming:11,planning:1,postponed:0,completed:0,cancelled:0,past:1});
 assert.equal(u("journeyStatus({startDate:'2026-02-30',endDate:'2026-03-01'})"),'planning');assert.equal(u("journeyStatus({startDate:'2026-05-01',endDate:'2026-04-01'})"),'planning');
 u("selectJourneyCategory('upcoming')");assert.equal(u('current'),'journeys');assert.equal((i.html.match(/class="journey-card"/g)||[]).length,8);assert.doesNotMatch(i.html,/Past private trip/);u('journeyMore()');assert.equal((i.html.match(/class="journey-card"/g)||[]).length,11);
 u("selectJourneyCategory('past');viewJourney(1)");assert.match(i.html,/Past private trip/);assert.match(i.html,/Past journey · saved activity outcomes below/);assert.match(i.html,/Past activity 1[\s\S]*?Completed/);assert.match(i.html,/Past activity 2[\s\S]*?Planned/);assert.doesNotMatch(i.html,/of 14 activities marked completed/);assert.doesNotMatch(i.html,/Past activity 14/);u('journeyMoreActivities()');assert.match(i.html,/Past activity 14/);assert.equal(i.storage[K],saved);
 u('reviewJourney(1)');assert.equal(u('current'),'review');assert.equal(i.field('retroTrip').value,'past-id');u("go('home')");
 u("selectJourneyCategory('past');viewJourney(1)");i.allow(false);u('resumeJourney(1)');assert.equal(u('state.trip.id'),'active-id');assert.equal(i.storage[K],saved);
 i.allow(true);i.failWrites(true);u('resumeJourney(1)');assert.equal(u('state.trip.id'),'active-id');assert.equal(i.storage[K],saved);i.failWrites(false);u('resumeJourney(1)');assert.equal(u('current'),'trip');assert.equal(u('state.trip.id'),'past-id');assert.equal(u('state.activities.length'),14);assert.equal(u('state.tripArchive.length'),13);assert.ok(u("state.tripArchive.some(x=>x.trip.id==='active-id')"));assert.equal(u("state.retrospectives[0].tripId"),'past-id');assert.equal(u("state.issues[0].tripId"),'past-id');assert.equal(u('state.memories.length'),1);assert.equal(u('state.feedback.length'),1);assert.equal(read(i.storage[K]).trip.id,'past-id');
 const reopened=i.storage[K];u("go('home');entryWelcome()");assert.equal(u('current'),'entry');assert.equal(u('state.tripArchive.length'),0);assert.doesNotMatch(i.html,/private trip/);assert.equal(i.storage[K],reopened);
 u('recoverGuest();homeNewTrip()');assert.equal(u('current'),'trip');assert.equal(u('tripView'),'settings');assert.equal(u('journeyEntries().length'),14);assert.equal(u('state.activities.length'),0);
 // Invalid archived IDs remain visible but cannot be activated.
 u("state.tripArchive.push({trip:{id:'past-id',name:'Duplicate trip'},activities:[]});const badEntry=getJourney(state.tripArchive.length-1)");assert.equal(u('canResumeJourney(badEntry)'),false);
 // First-time sign-in starts empty, while local data and prior consent remain untouched.
 const accountStorage={[K]:saved,[U]:uiRaw},a=boot(accountStorage);await signIn(a,'first@example.test');
 const first=users['first@example.test'].id,second=users['second@example.test'].id;
 assert.equal(a.run('state.tripArchive.length'),0);assert.equal(a.run('state.activities.length'),0);assert.equal(a.run('personalisationEnabled()'),false);assert.match(a.html,/No trips planned yet/);assert.match(a.html,/Manage guest record copy/);assert.doesNotMatch(a.html,/private trip/);assert.equal(accountStorage[K],saved);assert.equal(rows[first],undefined);
 a.run("go('account')");await action(a,'accountCopy');assert.equal(rows[first],undefined);await action(a,'accountSave');assert.equal(rows[first].data.trip.id,'active-id');assert.equal(accountStorage[K],saved);await action(a,'accountLogout');assert.equal(a.run('current'),'entry');assert.doesNotMatch(a.html,/private trip/);assert.equal(a.run('state.tripArchive.length'),0);
 // Returning account sees only own snapshot and may reopen an old trip without auto-saving.
 const returning=boot(accountStorage);assert.doesNotMatch(returning.html,/private trip/);await signIn(returning,'first@example.test');assert.match(returning.html,/Welcome back, traveller/);assert.match(returning.html,/Active private trip/);assert.match(returning.html,/My journeys/);assert.match(returning.html,/Past travel history is not used unless you opt in/);assert.doesNotMatch(returning.html,/Recommended for you/);
 returning.run("selectJourneyCategory('past');resumeJourney(1)");assert.equal(returning.run('state.trip.id'),'past-id');assert.equal(rows[first].data.trip.id,'active-id');assert.equal(returning.run('tcAccount.dirty()'),true);assert.equal(accountStorage[K],saved);returning.run("go('account')");await action(returning,'accountSave');assert.equal(rows[first].data.trip.id,'past-id');assert.equal(rows[first].data.retrospectives[0].tripId,'past-id');
 await action(returning,'accountLogout');assert.equal(returning.run('current'),'entry');assert.doesNotMatch(returning.html,/private trip/);
 const b=boot(accountStorage);await signIn(b,'second@example.test');assert.equal(b.run('state.tripArchive.length'),0);assert.match(b.html,/No trips planned yet/);assert.doesNotMatch(b.html,/private trip/);assert.equal(rows[second],undefined);assert.equal(accountStorage[K],saved);assert.equal(rows[first].data.trip.id,'past-id');
 const html=fs.readFileSync(root+'/index.html','utf8');assert.match(html,/connect-src 'none'/);assert.match(html,/js\/app.js\?v=pr022b3/);
 if(process.env.MARKUP_DUMP)fs.writeFileSync(process.env.MARKUP_DUMP,JSON.stringify(snapshots));
 console.log('PR-010A onboarding + journeys smoke passed: neutral welcome, fresh guest, returning guest isolation, paged categories, read-only details, record-preserving reopen, atomic rollback, optional account copy, returning account, separate users and explicit save.');
})().catch(e=>{console.error(e);process.exitCode=1;});
