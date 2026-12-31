/* Local browser acceptance only; never seed or change production storage. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const base=process.env.BASE_URL||'http://127.0.0.1:8765/',K='travelCompanion.pr004.v1';
 if(!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(base))throw Error('Local server only.');
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[],network=[],policy=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('data:'))network.push(r.url())});
  await page.exposeFunction('reportPolicy',m=>policy.push(m));await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>window.reportPolicy(e.violatedDirective)));
  await page.goto(base);
  const main=page.locator('#content');
  await main.locator('[data-action=entryGuest]').click();if(await main.locator('.home-plan > details:not([open])').count())await main.locator('.home-plan > details > summary').click();await main.getByRole('button',{name:/Try a sample trip/}).click();
  await page.locator('#sideNav [data-page=trip]').click();await main.getByRole('button',{name:'All days',exact:true}).click();
  assert.match(await main.innerText(),/1 activity · 0 done/);assert.doesNotMatch(await main.innerText(),/1 activities ·/);
  await page.locator('#sideNav summary').filter({hasText:'More options'}).click();await page.locator('#sideNav [data-page=privacy]').click();
  await main.getByText('Connected services · paused',{exact:true}).click();assert.match(await main.innerText(),/Configuration status only, not a live service check/);assert.match(await main.innerText(),/Live routes, weather, prices and AI\s+Not connected/);
  assert.equal(await main.getByRole('button',{name:'Delete all local app data',exact:true}).isDisabled(),true);
  for(const width of [320,390,768,1280]){
   await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Privacy width '+width);
  }
  page.once('dialog',d=>d.accept());await main.getByRole('button',{name:'Exit sample',exact:true}).click();
  assert.match(await main.innerText(),/Welcome, traveller/);assert.equal(await page.evaluate(k=>localStorage.getItem(k),K),null);
  assert.match(await main.innerText(),/Pilot release PR-022B\.4/);
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);assert.deepEqual(policy,[]);console.log('PR-016 local browser acceptance passed.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
