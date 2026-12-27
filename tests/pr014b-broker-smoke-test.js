const assert=require('node:assert/strict'),http=require('node:http');
(async()=>{
 const {createBroker,parseInput}=await import('../server/discovery.mjs');
 const key='synthetic-not-a-provider-key',code='test_invite_code_not_for_deployment_123456789',origin='https://travel.example.test',calls=[];
 const location={latitude:18.55,longitude:73.88},region={id:'region_pune',displayName:{text:'Synthetic Pune'},types:['locality'],viewport:{low:{latitude:18.2,longitude:73.5},high:{latitude:18.8,longitude:74.2}}};
 let bad=false;
 const fetchImpl=async(url,opts)=>{
  calls.push({url,opts});assert.equal(opts.headers['X-Goog-Api-Key'],key);assert.equal(opts.redirect,'error');
  if(bad)return new Response('{}',{status:503});
  if(url.endsWith('places:autocomplete'))return Response.json({suggestions:[{placePrediction:{placeId:'region_pune',text:{text:'Synthetic Pune, India'}}},{placePrediction:{placeId:'not a valid id',text:{text:'invalid'}}}]});
  if(url.endsWith('places/region_pune'))return Response.json(region);
  if(url.endsWith('places:searchText')){
   const body=JSON.parse(opts.body);assert.equal(body.includedType,'restaurant');assert.equal(body.strictTypeFiltering,true);assert.deepEqual(body.locationRestriction.rectangle,region.viewport);assert.match(body.textQuery,/Synthetic Pune/);
   const p={id:'venue_1',displayName:{text:'<img src=x onerror=alert(1)>'},formattedAddress:'Test address',businessStatus:'OPERATIONAL',types:['restaurant'],location};
   return Response.json({places:[p,p,{...p,id:'wrong_type',types:['hotel']},{...p,id:'outside',location:{latitude:28,longitude:77}},{...p,id:'closed',businessStatus:'CLOSED_PERMANENTLY'},{...p,id:'third_party',attributions:[{provider:'third party'}]},{...p,id:'unknown',businessStatus:undefined}]});
  }
  return Response.json({id:'venue_1',displayName:{text:'Test venue'},formattedAddress:'Example'});
 };
 assert.throws(()=>createBroker({apiKey:key,pilotCode:'short',allowedOrigin:origin}));
 assert.throws(()=>parseInput({op:'places',regionId:'x',topic:'__proto__',query:''}));
 assert.throws(()=>parseInput({op:'regions',query:'x',url:'https://evil.example'}));
 const broker=createBroker({apiKey:key,pilotCode:code,allowedOrigin:origin,fetchImpl,dayLimit:5,minuteLimit:10});
 const server=http.createServer(broker.handler);await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/v1/discovery';
 const send=async(body,auth=code,o=origin)=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json','Origin':o,Authorization:'Bearer '+auth},body:JSON.stringify(body)});
 try{
  assert.equal((await send({op:'regions',query:'Synthetic Pune'},'bad')).status,401);assert.equal((await send({op:'regions',query:'x'},code,'https://evil.example')).status,403);
  assert.equal((await send({op:'regions',query:'x',extra:'bad'})).status,400);assert.equal(calls.length,0);
  const r=await send({op:'regions',query:'Synthetic Pune'});assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');assert.equal(r.headers.get('access-control-allow-origin'),origin);
  const data=await r.json();assert.equal(data.items.length,1);assert.equal(data.provider,'Google Maps');assert.ok(!JSON.stringify(data).includes(key));
  const p=await send({op:'places',regionId:'region_pune',topic:'food',query:'vegetarian'});assert.equal(p.status,200);const results=await p.json();assert.deepEqual(results.items.map(x=>x.id),['venue_1','unknown']);assert.equal(results.items[1].status,'UNKNOWN');assert.equal(results.items[0].location,undefined);
  bad=true;assert.equal((await send({op:'details',id:'venue_1'})).status,503);bad=false;assert.equal((await send({op:'details',id:'venue_1'})).status,200);
  assert.equal((await send({op:'details',id:'venue_1'})).status,429);assert.equal(calls.length,5);
  assert.ok(calls.every(c=>c.url.startsWith('https://places.googleapis.com/v1/')));
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
 console.log('PR-014B broker: auth, CORS, strict inputs, restricted region/type, closed/ambiguous results, bounded provider calls, failure and quota passed (mock provider).');
})().catch(e=>{console.error(e);process.exitCode=1});
