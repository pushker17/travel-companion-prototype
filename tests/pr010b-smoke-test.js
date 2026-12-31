// PR-010B pilot report integration and workspace security with a deterministic simulated auth/data API.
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
 let html='',allow=true,fields={},alerts=[],listeners={},writes=[],failWrites=false,failReads=false,afterRead=null,clipboard=[],shares=[],downloads=[],rejectShare=false,rejectCopy=false;
 const node=()=>({value:'',checked:false,hidden:false,open:false,dataset:{},classList:{toggle(){},add(){},remove(){}},setAttribute(){},focus(){},showModal(){this.open=true},close(){this.open=false},addEventListener(){}});
 const content={get innerHTML(){return html},set innerHTML(v){html=v;snapshots.push(v);},addEventListener(){}};
 const document={getElementById:k=>k==='content'?content:(fields[k]??=node()),querySelectorAll:()=>[],querySelector:()=>null,documentElement:{dataset:{},style:{setProperty(){}}},addEventListener:(name,fn)=>{(listeners[name]??=[]).push(fn);}};
 const ctx={document,navigator:{clipboard:{async writeText(v){if(rejectCopy)throw Error('denied');clipboard.push(v);}},async share(v){if(rejectShare)throw Error('cancelled');shares.push(v);}},captureDownload:(...args)=>downloads.push(args),window:{scrollTo(){},scrollY:0,matchMedia(){return {matches:false,addEventListener(){}}}},URL,crypto:webcrypto,TextEncoder,btoa,AbortController,setTimeout,clearTimeout,isSecureContext:true,fetch:fetcher,
 localStorage:{getItem(k){if(failReads&&k===K)throw Error("storage blocked");const v=storage[k]??null;if(k===K&&afterRead){const hook=afterRead;afterRead=null;hook();}return v;},setItem(k,v){if(failWrites)throw Error('quota');storage[k]=v;writes.push(k)},removeItem(k){delete storage[k];writes.push(k)}},
 confirm:()=>allow,alert:v=>alerts.push(v),prompt:()=>null,console:{...console,warn(){}}};
 vm.createContext(ctx);
 vm.runInContext('const TC_ACCOUNT_CONFIG='+JSON.stringify(cfg)+';',ctx);
 for(const script of scripts)vm.runInContext(script,ctx);vm.runInContext('downloadData=(...args)=>captureDownload(...args)',ctx);if(enter)vm.runInContext("if(localTripAvailable()==='absent')entryGuest();else recoverGuest()",ctx);
 return {run:s=>vm.runInContext(s,ctx),get html(){return html},storage,alerts,writes,field:document.getElementById,allow:x=>allow=x,ctx,listeners,clipboard,shares,downloads,rejectShare:x=>rejectShare=x,rejectCopy:x=>rejectCopy=x,failWrites:x=>failWrites=x,failReads:x=>failReads=x,afterRead:f=>afterRead=f};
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
const fill=(t,values={})=>{
 const draft=JSON.parse(t.run('JSON.stringify(pilotDraft)')),ids=JSON.parse(t.run('JSON.stringify(PILOT_FIELDS)'));
 for(const [key,id] of Object.entries(ids))t.field(id).value=Object.hasOwn(values,key)?values[key]:draft[key];
};
const event=(t,key,value)=>{const id=t.run('PILOT_FIELDS.'+key),target={id,value,tagName:'INPUT'};t.field(id).value=value;t.run('updatePilotField('+JSON.stringify(target)+')')};
(async()=>{
 const saved=JSON.stringify({...fixture,feedback:[{id:'old-feedback-secret-id',rating:'5',category:'Trip planning',traveller:'Family traveller',feature:'Trip planning and itinerary',missing:'Useful selected feedback about the planner',use:'Definitely',other:'My selected comment'},{id:'other-id',rating:'3',missing:'Must not share other feedback'}]}),ui=JSON.stringify({personalisationConsent:true,theme:'dark',welcomeDone:true});
 const t=boot({[K]:saved,[U]:ui}),r=t.run;
 assert.equal(r('current'),'entry');assert.match(t.html,/Pilot release PR-022B\.1/);assert.equal(r("dispatchAction('openPilot','issue')"),false);assert.equal(r("go('pilot')"),false);assert.equal(t.clipboard.length,0);assert.equal(t.shares.length,0);
 r('entryGuest()');assert.equal(r('current'),'home');assert.equal(r('temporaryMode'),true);assert.doesNotMatch(t.html,/Active private trip/);
 assert.equal(r("dispatchAction('openPilot','issue')"),true);assert.equal(r('current'),'pilot');assert.match(t.html,/Quick guide &amp; common questions/);assert.match(t.html,/No automatic delivery/);
 assert.equal(r("dispatchAction('openPilot','constructor')"),false);assert.equal(r("dispatchAction('openPilot','issue','extra')"),false);
 fill(t);assert.equal(r('previewPilot()'),false);assert.match(t.field('pilotStatus').textContent,/at least 5/);
 fill(t,{summary:'Planner display issue',details:'short'});assert.equal(r('previewPilot()'),false);assert.match(t.field('pilotStatus').textContent,/at least 10/);
 fill(t,{summary:'Planner display issue',details:'Explanation longer than minimum',screen:'__proto__'});assert.equal(r('previewPilot()'),false);
 fill(t,{summary:'Planner display issue',details:'x'.repeat(3001),screen:'trip'});assert.equal(r('previewPilot()'),false);
 fill(t,{summary:'Planner display issue',details:'Please protect ghp_AAAAAAAAAAAAAAAAAAAAAAAA',screen:'trip'});assert.equal(r('previewPilot()'),false);assert.match(t.field('pilotStatus').textContent,/private credential/);
 fill(t,{summary:'Planner display issue',details:'Testing <img src=x onerror=alert(1)> & a literal </textarea>',screen:'trip',kind:'issue',device:'android',severity:'blocked',expected:'Show the itinerary'});
 assert.equal(r('previewPilot()'),true);assert.match(r('pilotPreview'),/Release: PR-022B\.1/);assert.match(r('pilotPreview'),/Device: Android/);assert.match(r('pilotPreview'),/Cannot complete a task/);
 assert.doesNotMatch(r('pilotPreview'),/Active private trip|old-feedback-secret-id|Keep this review/);assert.match(t.html,/&lt;img src=x onerror=alert\(1\)&gt;/);assert.doesNotMatch(t.html,/<img src=x/);
 assert.equal(requests.length,0);assert.equal(t.clipboard.length,0);assert.equal(t.shares.length,0);assert.equal(t.downloads.length,0);assert.equal(t.storage[K],saved);assert.equal(t.storage[U],ui);
 await r('copyPilotReport()');assert.equal(t.clipboard[0],r('pilotPreview'));assert.match(t.field('pilotStatus').textContent,/nothing has been sent/);
 await r('sharePilotReport()');assert.equal(t.shares[0].text,r('pilotPreview'));assert.match(t.field('pilotStatus').textContent,/Confirm delivery/);
 r('downloadPilotReport()');assert.equal(t.downloads[0][0],r('pilotPreview'));assert.equal(t.downloads[0][1],'travel-companion-pilot-report.txt');assert.equal(t.downloads[0][2],'text/plain;charset=utf-8');
 t.rejectCopy(true);await r('copyPilotReport()');assert.match(t.field('pilotStatus').textContent,/Clipboard unavailable/);t.rejectShare(true);await r('sharePilotReport()');assert.match(t.field('pilotStatus').textContent,/Sharing cancelled/);
 event(t,'details','Updated report, requires a new preview');assert.equal(r('pilotPreview'),'');await r('copyPilotReport()');assert.equal(t.clipboard.length,1);assert.equal(t.field('pilotPreviewPanel').hidden,true);
 t.allow(false);r('clearPilotDraft()');assert.equal(r('pilotDraft.details'),'Updated report, requires a new preview');assert.equal(r("go('home')"),false);assert.equal(r('current'),'pilot');
 t.allow(true);r('clearPilotDraft()');assert.equal(r('pilotDraft.details'),'');assert.equal(r('pilotPreview'),'');assert.equal(t.storage[K],saved);
 r("go('explore');openGuide('candolim');setGuideView('sources')");assert.match(t.html,/Report outdated information/);r('reportGuide()');assert.equal(r('pilotDraft.kind'),'correction');assert.equal(r('pilotDraft.place'),'Candolim Beach');
 fill(t,{summary:'Review parking note',details:'The stated parking information may no longer be correct.',place:'',kind:'correction'});assert.equal(r('previewPilot()'),false);assert.match(t.field('pilotStatus').textContent,/place or guide/);
 fill(t,{summary:'Review parking note',details:'The stated parking information may no longer be correct.',place:'Candolim Beach',evidence:'Non-personal observation, check with official source',kind:'correction'});assert.equal(r('previewPilot()'),true);assert.match(r('pilotPreview'),/Place \/ guide: Candolim Beach/);assert.doesNotMatch(r('pilotPreview'),/Impact:/);
 r('exitTemporary()');assert.equal(r('current'),'entry');assert.equal(r('pilotDraft'),null);assert.equal(r('pilotPreview'),'');assert.equal(t.storage[K],saved);
 r("recoverGuest();go('feedback');setRecordTab('feedback','history')");assert.match(t.html,/Prepare shareable report/);
 r('pilotFromFeedback(0)');assert.equal(r('current'),'pilot');assert.match(r('pilotDraft.details'),/Useful selected feedback/);assert.doesNotMatch(r('pilotDraft.details'),/Must not share other feedback|old-feedback-secret-id|Active private trip/);
 fill(t);assert.equal(r('previewPilot()'),true);assert.match(r('pilotPreview'),/Use again: Definitely/);assert.equal(t.storage[K],saved);
 t.allow(false);assert.equal(r("go('home')"),false);t.allow(true);assert.equal(r("go('home')"),true);assert.equal(r('pilotDraft'),null);assert.equal(r('pilotPreview'),'');
 // Sign-in cannot carry an unsent guest report or copy records automatically.
 const a=boot({[K]:saved,[U]:ui});a.run("entryGuest();openPilot('suggestion')");fill(a,{summary:'Sample idea',details:'A feature idea from this guest'});a.run('previewPilot()');a.run('exitTemporary()');assert.equal(a.run('pilotDraft'),null);
 await signIn(a,'first@example.test');assert.equal(a.run('pilotDraft'),null);assert.equal(a.run('state.feedback.length'),0);assert.equal(a.storage[K],saved);
 a.run("openPilot('feedback')");fill(a,{summary:'Account feedback',details:'A user-entered account pilot report'});assert.equal(a.run('previewPilot()'),true);assert.equal(a.run('tcAccount.dirty()'),false);assert.equal(a.storage[K],saved);assert.doesNotMatch(a.run('pilotPreview'),/first@example.test|11111111-1111/);
 a.run("go('account')");assert.equal(a.run('pilotDraft'),null);await action(a,'accountLogout');assert.equal(a.run('current'),'entry');assert.equal(a.run('pilotPreview'),'');assert.equal(rows[users['first@example.test'].id],undefined);
 // Reports consume no extra network requests; only the test account sign-in/out did.
 assert.equal(requests.filter(x=>x.path.includes('tc_write_workspace')).length,0);assert.equal(a.downloads.length,0);
 const html=fs.readFileSync(root+'/index.html','utf8');assert.equal((html.match(/\?v=pr022b1"/g)||[]).length,8);assert.match(html,/connect-src 'none'/);
 if(process.env.MARKUP_DUMP)fs.writeFileSync(process.env.MARKUP_DUMP,JSON.stringify(snapshots));
 console.log('PR-010B pilot smoke passed: scoped forms, validation, escaped text, explicit preview/copy/share/download, no automatic transfer, source correction, selected-feedback only, draft lifecycle and guest/account isolation.');
})().catch(e=>{console.error(e);process.exitCode=1;});
