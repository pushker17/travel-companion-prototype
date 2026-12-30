'use strict';
/* Optional, disposable same-host browser probe. No travel app loaded, no
   STUN/TURN, no remote signalling, no credentials and no persistent context.
   This is NOT a test of two phones, radio range, true offline or device identity.
   Not part of the release gate until browser infrastructure is available. */
(async()=>{
 const assert=require('node:assert/strict'),{chromium}=require('playwright');
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try{
  const ctx=await browser.newContext({serviceWorkers:'block'});
  await ctx.route('**/*',route=>route.abort()); // no web fetch by test page
  const page=await ctx.newPage();await page.goto('about:blank');
  const result=await page.evaluate(async()=>{
   const wait=(promise,label,ms=12000)=>{let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' timed out')),ms)})]).finally(()=>clearTimeout(timer))};
   if(typeof RTCPeerConnection!=='function')throw Error('WebRTC API unavailable');
   const a=new RTCPeerConnection({iceServers:[]}),b=new RTCPeerConnection({iceServers:[]});
   const gathered=pc=>wait(new Promise(resolve=>{if(pc.iceGatheringState==='complete')resolve();else pc.addEventListener('icegatheringstatechange',()=>{if(pc.iceGatheringState==='complete')resolve()})}),'ICE gathering');
   try{
    const dc=a.createDataChannel('synthetic-probe',{ordered:true});
    const openPromise=wait(new Promise((resolve,reject)=>{dc.onopen=resolve;dc.onerror=()=>reject(Error('data channel error'))}),'channel open',25000);
    // Handle an early failure while SDP is still exchanged.
    openPromise.catch(()=>{});
    b.ondatachannel=e=>{e.channel.onmessage=m=>{if(m.data==='QA synthetic hello')e.channel.send('QA synthetic ack')}};
    await a.setLocalDescription(await a.createOffer());await gathered(a);
    await b.setRemoteDescription(a.localDescription);await b.setLocalDescription(await b.createAnswer());await gathered(b);
    await a.setRemoteDescription(b.localDescription);await openPromise;
    const ackPromise=wait(new Promise((resolve,reject)=>{dc.onmessage=m=>resolve(m.data);dc.onerror=()=>reject(Error('data channel failed'))}),'synthetic ACK');
    dc.send('QA synthetic hello');return {ack:await ackPromise,channelState:dc.readyState};
   }finally{a.close();b.close()}
  });
  assert.deepEqual(result,{ack:'QA synthetic ack',channelState:'open'});
  console.log(JSON.stringify({result:'PASS',scope:'same page/two in-process peers; manual in-process SDP exchange; no external ICE servers; not a physical device test'}));
 }finally{await browser.close()}
})().catch(e=>{console.error('BLOCKED/FAILED optional WebRTC probe: '+e.message);process.exitCode=1});
