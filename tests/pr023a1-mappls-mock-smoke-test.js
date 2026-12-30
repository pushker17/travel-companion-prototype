/* Local HTTP integration. All payloads and credentials generated for this test. */
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
(async()=>{
 const {startMockPreview}=await import('../tools/run-mappls-mock.mjs');
 const {createMockStore,createMapplsMockBroker}=await import('../server/mappls-mock.mjs');
 const {checkPublicConfig}=await import('../tools/check-connected-readiness.mjs');
 const root=path.resolve(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8'),config=fs.readFileSync(path.join(root,'js/account-config.js'),'utf8');
 assert.equal(checkPublicConfig(html,config,{requireOffline:true}).offline,true);
 assert.throws(()=>checkPublicConfig(html.replace('data-discovery-origin=""','data-discovery-origin="" data-discovery-mock="local"'),config));
 assert.throws(()=>createMapplsMockBroker({origin:'https://external.example',store:{transact(){}},enabled:()=>true}));
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tc-mock-qa-'));let p,clock=Date.parse('2027-01-11T04:45:00Z'),on=true;
 const start=async(limits={})=>startMockPreview({directory:dir,enabled:()=>on,clock:()=>clock,limits});
 const call=async(url,data,token,extra={})=>{const r=await fetch(p.origin+url,{method:'POST',headers:{Origin:p.origin,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...extra},body:JSON.stringify(data),redirect:'error'});assert.equal(r.headers.get('cache-control'),'no-store');return {status:r.status,body:await r.json()};};
 const exchange=async code=>{const r=await call('/v1/mock/session',{invite:code});assert.equal(r.status,200);assert.equal(r.body.provider,'mappls-mock');assert.match(r.body.session,/^[a-f0-9]{64}$/);return r.body.session;};
 const op=(body,t)=>call('/v1/discovery',body,t),regions={op:'regions',query:'Pune'},places={op:'places',regionId:'mock_region_pune',topic:'food',query:''};
 try{
  p=await start({minute:4,day:8,month:9,inviteDay:6});
  assert.match(await (await fetch(p.origin)).text(),/data-discovery-mock="local"/);assert.equal((await fetch(p.origin+'/sw.js')).status,404);assert.equal((await fetch(p.origin+'/server/mappls-mock.mjs')).status,404);
  const code=p.issueInvite();on=false;assert.equal((await call('/v1/mock/session',{invite:code})).status,503);on=true;
  assert.equal((await call('/v1/mock/session',{invite:code,notes:'private'})).status,400);
  assert.equal((await call('/v1/mock/session',{invite:code},null,{Origin:'https://forged.example'})).status,403);
  const t=await exchange(code);assert.equal((await call('/v1/mock/session',{invite:code})).status,401);
  assert.equal((await op(regions,null)).status,401);assert.equal((await op(regions,'a'.repeat(64))).status,401);
  for(const input of [{op:'unknown'},{...regions,workspace:'private'},{op:'details',id:'legacy_google_id'},{...places,regionId:'mock_region_goa'},{op:'regions',query:'https://invalid.example/'},{op:'regions',query:'x'.repeat(2100)}]){
   assert.ok([400,413].includes((await op(input,t)).status));
  }
  assert.equal((await call('/v1/discovery',regions,t,{'Content-Type':'text/plain'})).status,415);
  const region=await op(regions,t);assert.equal(region.status,200);assert.deepEqual(region.body.items.map(x=>x.id),['mock_region_pune']);
  const result=await op(places,t);assert.equal(result.status,200);assert.deepEqual(result.body.items.map(x=>x.id),['mock_place_pune_food_1','mock_place_pune_food_2']);assert.match(result.body.attribution,/not Mappls results/);
  assert.ok(result.body.items.every(x=>x.status==='UNKNOWN'&&x.address.includes('Synthetic')));
  assert.equal((await op({op:'details',id:'mock_place_goa_food_1'},t)).status,400);
  const detail=await op({op:'details',id:result.body.items[0].id},t);assert.equal(detail.status,200);assert.equal(detail.body.items.length,1);
  assert.equal((await op(regions,t)).status,429);clock+=60000;
  on=false;assert.equal((await op(regions,t)).status,503);on=true;
  assert.equal((await op(regions,t)).status,200);
  const snapshot=fs.readFileSync(path.join(dir,'mock-state.json'),'utf8');assert.doesNotMatch(snapshot,new RegExp(code+'|'+t+'|Pune|food|mock_region|private'));
  assert.throws(()=>createMockStore(dir)); // exclusive single-process lock
  assert.equal((await call('/v1/mock/revoke',{},t)).status,200);assert.equal((await op(regions,t)).status,401);
  const t2=await exchange(p.issueInvite());assert.equal((await op(regions,t2)).status,200);
  const concurrent=await Promise.all([op(places,t2),op(places,t2)]);assert.deepEqual(concurrent.map(x=>x.status).sort(),[200,429]); // full 2-slot reservation
  await p.close();p=null; // committed 8 attempts; restart does not reset daily/monthly quota
  clock+=60000;p=await start({minute:4,day:8,month:9,inviteDay:6});
  assert.equal((await op(regions,t2)).status,401);
  const t3=await exchange(p.issueInvite());assert.equal((await op(regions,t3)).status,429);
  clock+=86400000;const t4=await exchange(p.issueInvite());assert.equal((await op(regions,t4)).status,200);clock+=60000;assert.equal((await op(regions,t4)).status,429); // monthly cap
  clock=Date.parse('2027-02-01T04:45:00Z');const t5=await exchange(p.issueInvite());assert.equal((await op(regions,t5)).status,200);
  clock+=10*60000;assert.equal((await op(regions,t5)).status,401);const expired=p.issueInvite();clock+=15*60000;assert.equal((await call('/v1/mock/session',{invite:expired})).status,401);
  // Missing/corrupt store: do not silently reset usage or authorize a new request.
  fs.writeFileSync(path.join(dir,'mock-state.json'),'{broken');assert.throws(()=>p.issueInvite(),e=>e.code==='STORE_UNAVAILABLE');
  assert.equal((await op(regions,t4)).status,503);
  console.log('PR-023A.1 local HTTP: synthetic search, scoped details, one-use invites, expiry, revoke, kill switch, quotas, concurrent reservation, restart persistence, store failure, public CSP and no original credentials passed.');
 }finally{if(p)await p.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1});
