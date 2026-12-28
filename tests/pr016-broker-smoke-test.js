/* PR-016 broker quota reservation, cancellation, provider validation and HTTP boundaries. */
const assert=require('node:assert/strict'),http=require('node:http');
(async()=>{
 const {createBroker}=await import('../server/discovery.mjs');
 const opts={apiKey:'synthetic-not-a-real-key',pilotCode:'test_invite_code_not_for_deployment_123456789',allowedOrigin:'https://travel.example.test'};
 const region={id:'region_id',displayName:{text:'Synthetic area'},types:['locality'],viewport:{low:{latitude:18,longitude:73},high:{latitude:19,longitude:74}}};
 const venue={id:'venue_id',displayName:{text:'Synthetic venue'},formattedAddress:'Synthetic address',businessStatus:'OPERATIONAL',types:['restaurant'],location:{latitude:18.5,longitude:73.5}};
 const places={op:'places',regionId:'region_id',topic:'food',query:''};
 let clock=Date.parse('2026-12-28T00:00:00Z'),calls=[];
 const respond=async(url,options)=>{calls.push({url,options});return Response.json(url.endsWith('places/region_id')?region:url.endsWith('places:searchText')?{places:[venue,{...venue,id:'malformed_credit',attributions:{provider:'credit required'}}]}:venue);};
 const broker=createBroker({...opts,dayLimit:3,minuteLimit:3,clock:()=>clock,fetchImpl:respond});
 await broker.operate({op:'details',id:'venue_id'});assert.equal(calls.length,1);
 assert.deepEqual((await broker.operate(places)).items.map(x=>x.id),['venue_id']);assert.equal(calls.length,3);
 await assert.rejects(broker.operate({op:'details',id:'venue_id'}),e=>e.status===429);assert.equal(calls.length,3);
 clock+=86400000;await broker.operate({op:'details',id:'venue_id'});assert.equal(calls.length,4);
 // One remaining slot cannot cause a paid region lookup before rejecting a two-call search.
 const short=createBroker({...opts,dayLimit:1,minuteLimit:1,fetchImpl:respond});
 await assert.rejects(short.operate(places),e=>e.status===429);assert.equal(calls.length,4);
 await short.operate({op:'details',id:'venue_id'});assert.equal(calls.length,5);
 // Concurrent operations cannot both reserve the same budget.
 const concurrent=createBroker({...opts,dayLimit:2,minuteLimit:2,fetchImpl:respond});
 const start=calls.length,results=await Promise.allSettled([concurrent.operate(places),concurrent.operate(places)]);
 assert.equal(results.filter(x=>x.status==='fulfilled').length,1);assert.equal(results.find(x=>x.status==='rejected').reason.status,429);assert.equal(calls.length-start,2);
 const mismatch=createBroker({...opts,fetchImpl:async()=>Response.json({...venue,id:'different_id'})});
 await assert.rejects(mismatch.operate({op:'details',id:'venue_id'}),e=>e.status===503);
 const attr=createBroker({...opts,fetchImpl:async()=>Response.json({...region,attributions:{needs:'credit'}})});
 await assert.rejects(attr.operate(places),e=>e.status===422);
 // A failed first upstream request consumes reservation conservatively; retries cannot exceed cap.
 let failedCalls=0;
 const failed=createBroker({...opts,dayLimit:2,minuteLimit:2,fetchImpl:async()=>{failedCalls++;return new Response('{}',{status:503})}});
 await assert.rejects(failed.operate(places),e=>e.status===503);await assert.rejects(failed.operate(places),e=>e.status===429);assert.equal(failedCalls,1);
 // Abort during the first request, proving the second paid request is never issued.
 const abort=new AbortController();let abortCalls=0;
 const cancelled=createBroker({...opts,fetchImpl:async(_url,o)=>{abortCalls++;abort.abort();assert.ok(o.signal.aborted);return Response.json(region);}});
 await assert.rejects(cancelled.operate(places,abort.signal),e=>e.status===503);assert.equal(abortCalls,1);
 await assert.rejects(cancelled.operate(places,abort.signal),e=>e.status===503);assert.equal(abortCalls,1);
 const bounded=createBroker({...opts,fetchImpl:async()=>new Response('x'.repeat(262145))});
 await assert.rejects(bounded.operate({op:'details',id:'venue_id'}),e=>e.status===503);
 // HTTP disconnect aborts in-flight provider call; the provider gets neither pilot code nor private fields.
 let signal,startedResolve,abortedResolve,disconnectCalls=0;
 const started=new Promise(r=>startedResolve=r),aborted=new Promise(r=>abortedResolve=r);
 const live=createBroker({...opts,fetchImpl:(_url,o)=>{
  disconnectCalls++;signal=o.signal;assert.equal(o.headers.Authorization,undefined);startedResolve();
  return new Promise((resolve,reject)=>{o.signal.addEventListener('abort',()=>{abortedResolve();reject(Error('aborted'))},{once:true})});
 }});
 const server=http.createServer(live.handler);await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let timer;
 try{
  const body=JSON.stringify(places);
  const req=http.request({hostname:'127.0.0.1',port:server.address().port,path:'/v1/discovery',method:'POST',headers:{Origin:opts.allowedOrigin,Authorization:'Bearer '+opts.pilotCode,'Content-Type':'application/json','Content-Length':Buffer.byteLength(body)}});
  req.on('error',()=>{});req.end(body);
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('disconnect timeout')),3000)});
  await Promise.race([started,timeout]);req.destroy();await Promise.race([aborted,timeout]);assert.ok(signal.aborted);assert.equal(disconnectCalls,1);
 }finally{clearTimeout(timer);server.closeAllConnections();await new Promise(r=>server.close(r));}
 console.log('PR-016 broker: atomic provider-call quotas, conservative failed attempts, concurrent bounds, independent day reset, malformed credits and detail IDs, response size and HTTP abort passed (mock provider).');
})().catch(e=>{console.error(e);process.exitCode=1});
