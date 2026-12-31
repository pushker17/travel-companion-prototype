/* PR-016 offline/readiness UI, outbound scope, no leakage and singular itinerary counts. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const app=read('js/app.js'),html=read('index.html'),config=read('js/account-config.js'),source=read('tests/pr014-smoke-test.js'),K='travelCompanion.pr004.v1';
const calls=[],base='https://broker.example.test',invite='synthetic_invite_code_for_tests_only_123456';
let next=[],pending=null;
const globals={AbortController,TextDecoder,setTimeout,clearTimeout,fetch:async(url,opts)=>{
 calls.push({url,opts});if(pending)return pending;
 return Response.json({provider:'Google Maps',checkedAt:'2026-12-28T09:00:00Z',items:next});
}};
const boot=new Function('vm','app','globals',source.slice(source.indexOf('function boot('),source.indexOf('const b=boot()')).replace(',URL};',',URL,...globals};')+';return boot;')(vm,app,globals);
(async()=>{
 const {checkPublicConfig}=await import('../tools/check-connected-readiness.mjs');
 assert.deepEqual(checkPublicConfig(html,config,{requireOffline:true}),{account:false,discovery:false,signup:false,offline:true});
 for(const bad of [
  html.replace("connect-src 'none'","connect-src *"),
  html.replace("script-src 'self'","script-src 'unsafe-inline'"),
  html.replace('data-discovery-origin=""','data-discovery-origin="https://broker.example.test"'),
  html.replace('<meta name="referrer" content="no-referrer">',''),
  html.replace('</head>','<meta http-equiv="Content-Security-Policy" content="default-src *"></head>'),
  html.replace('js/app.js?v=pr022b1','https://invalid.example/app.js'),
  html.replace('<body>','<body onload="x()">')
 ])assert.throws(()=>checkPublicConfig(bad,config));
 assert.throws(()=>checkPublicConfig(html,config.replace("publishableKey: ''","publishableKey: 'synthetic_invalid_secret'")));
 assert.throws(()=>checkPublicConfig(html,config.replace('allowNewAccounts: false','allowNewAccounts: true')));
 assert.throws(()=>checkPublicConfig(html,config+'\nconsole.log("unexpected code");'));
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'tc-pr016-'));
 try{
  for(const f of ['index.html','js/account-config.js','tools/configure-account.mjs','tools/configure-discovery.mjs','tools/check-connected-readiness.mjs']){
   fs.mkdirSync(path.dirname(path.join(temp,f)),{recursive:true});fs.copyFileSync(path.join(root,f),path.join(temp,f));
  }
  const run=(f,...args)=>spawnSync(process.execPath,[path.join(temp,'tools',f+'.mjs'),...args],{encoding:'utf8'});
  const texts=()=>['index.html','js/account-config.js'].map(f=>fs.readFileSync(path.join(temp,f),'utf8'));
  let old=texts();assert.equal(run('check-connected-readiness','--require-offline').status,0);assert.deepEqual(texts(),old);
  assert.equal(run('configure-account','https://abcdefghijklmnopqrst.supabase.co','sb_publishable_fake_test_key').status,0);
  assert.equal(run('configure-discovery',base).status,0);old=texts();
  assert.deepEqual(checkPublicConfig(...old),{account:true,discovery:true,signup:false,offline:false});assert.equal(run('check-connected-readiness').status,0);
  assert.notEqual(run('check-connected-readiness','--require-offline').status,0);assert.deepEqual(texts(),old);
  assert.equal(run('configure-discovery','--disable').status,0);assert.equal(run('configure-account','--disable').status,0);assert.equal(run('check-connected-readiness','--require-offline').status,0);
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
 const fixture={schemaVersion:1,trip:{id:'qa-only',name:'PRIVATE TRIP NAME',destination:'Pune',startDate:'2027-01-10',endDate:'2027-01-12',interests:['food'],locationContext:{provider:'google-maps',destination:'Pune',regionId:'pune_id',accommodationId:'hotel_id'}},activities:[
  {id:'one',title:'PRIVATE ITINERARY',dayDate:'2027-01-11',startTime:'10:00',durationMinutes:60,status:'Planned',category:'food'},
  {id:'two',title:'Example one',dayDate:'2027-01-12',startTime:'11:00',durationMinutes:60,status:'Planned',category:'food'},
  {id:'three',title:'Example two',dayDate:'2027-01-12',startTime:'13:00',durationMinutes:60,status:'Planned',category:'food'}
 ],priorities:[{id:'priority-private',title:'PRIVATE PRIORITY',notes:'PRIVATE NOTE',category:'personal',dueDate:'2027-01-11',dueTime:'15:00',recurrence:'once',importance:'normal',archived:false,travelRelevant:true}],savedPlaces:[],retrospectives:[],issues:[],memories:[],feedback:[],tripArchive:[]};
 const raw=JSON.stringify(fixture),b=boot({[K]:raw}),r=b.r;
 r('entryGuest();go("privacy")');assert.match(b.html,/Connected services · paused/);assert.equal(b.storage[K],raw);
 r('recoverGuest();go("privacy")');assert.match(b.html,/Connected services · local tools only/);assert.match(b.html,/Configuration status only, not a live service check/);assert.match(b.html,/Not connected/);assert.equal(b.storage[K],raw);
 r('go("trip");setTripView("overview")');assert.match(b.html,/0 activities · 0 done/);assert.match(b.html,/1 activity · 0 done/);assert.match(b.html,/2 activities · 0 done/);assert.doesNotMatch(b.html,/1 activities ·/);assert.equal(b.storage[K],raw);
 r('go("explore")');assert.equal(await r("discoveryRequest({op:'regions',query:'Pune'},'regions')"),false);
 assert.equal(calls.length,0);
 r("document.documentElement.dataset.discoveryOrigin='"+base+"';go('privacy')");
 assert.match(b.html,/Connected services · configuration available/);assert.match(b.html,/Configured · invite required/);assert.equal(calls.length,0);
 r('go("explore")');b.field('discoveryInvite').value=invite;
 for(const exp of [
  "discoveryRequest({op:'regions',query:'Another city'},'regions')",
  "discoveryRequest({op:'regions',query:'Pune',notes:'PRIVATE NOTE'},'regions')",
  "discoveryRequest({op:'regions',query:'Pune'},'details')",
  "discoveryRequest({op:'details',id:'random_id'},'details')",
  "discoveryRequest({op:'places',regionId:'pune_id',topic:'food',query:''},'places')"
 ])assert.equal(await r(exp),false);
 assert.equal(calls.length,0);
 next=[{id:'pune_id',name:'Pune synthetic',address:'',status:'UNKNOWN'}];assert.equal(await r("discoveryRequest({op:'regions',query:'Pune'},'regions')"),true);
 assert.equal(r("discoverySelectRegion('pune_id')"),true);
 assert.equal(await r("discoveryRequest({op:'places',regionId:'other_id',topic:'food',query:''},'places')"),false);
 assert.equal(await r("discoveryRequest({op:'places',regionId:'pune_id',topic:'stay',query:''},'places')"),false);
 next=[{id:'food_id',name:'Example venue',address:'Example provider address',status:'OPERATIONAL'}];assert.equal(await r("discoveryRequest({op:'places',regionId:'pune_id',topic:'food',query:'lunch'},'places')"),true);
 assert.equal(await r("discoveryRequest({op:'details',id:'hotel_id'},'details')"),false,'mismatched response ID');
 next=[{id:'hotel_id',name:'Example hotel',address:'Example provider address',status:'OPERATIONAL'}];assert.equal(await r("discoveryRequest({op:'details',id:'hotel_id'},'details')"),true);
 assert.deepEqual(calls.map(c=>JSON.parse(c.opts.body)),[{op:'regions',query:'Pune'},{op:'places',regionId:'pune_id',topic:'food',query:'lunch'},{op:'details',id:'hotel_id'},{op:'details',id:'hotel_id'}]);
 assert.ok(calls.every(c=>c.url===base+'/v1/discovery'&&c.opts.credentials==='omit'&&c.opts.cache==='no-store'&&c.opts.redirect==='error'&&c.opts.referrerPolicy==='no-referrer'));
 assert.doesNotMatch(JSON.stringify(calls.map(c=>c.opts.body)),/PRIVATE|priority|itinerary|invite/i);assert.equal(b.storage[K],raw);
 let finish;pending=new Promise(resolve=>finish=resolve);const aborted=r("discoveryRequest({op:'details',id:'hotel_id'},'details')");
 r("go('privacy')");finish(Response.json({provider:'Google Maps',checkedAt:'2026-12-28T09:00:00Z',items:next}));assert.equal(await aborted,false);assert.equal(r('discovery.items.length'),0);assert.equal(r('discovery.code'),'');
 r("go('home');enterSample();go('privacy')");assert.match(b.html,/Connected services · paused/);assert.equal(b.storage[K],raw);r('exitSample()');assert.equal(b.storage[K],raw);
 assert.equal(r('APP_RELEASE'),'PR-022B.1');
 console.log('PR-016 UI/config: offline and configured readiness (no probes), strict outgoing scope and response IDs, stale/session isolation, zero saved-data changes, 0/1/many activity labels and CSP/asset parity passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
