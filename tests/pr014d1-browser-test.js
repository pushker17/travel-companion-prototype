/* Real browser acceptance, synthetic test profile only.
   Run with node tests/pr014d1-browser-test.js and BASE_URL pointing at your local server. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const base=process.env.BASE_URL||'http://127.0.0.1:8765/',K='travelCompanion.pr004.v1';
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],network=[],policy=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.text().includes('blocked an unexpected view'))errors.push(m.text())});page.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('data:'))network.push(r.url())});
  await page.exposeFunction('reportPolicy',m=>policy.push(m));await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>window.reportPolicy(e.violatedDirective)));
  const answers=[];page.on('dialog',d=>d.type()==='prompt'?(answers.length?d.accept(answers.shift()):d.dismiss()):d.accept());
  const click=name=>page.getByRole('button',{name,exact:true}).click(),nav=key=>page.locator('#mobileNav [data-page='+key+']').click(),read=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),K);
  await page.goto(base);await page.locator('[data-action=entryGuest]').click();await nav('trip');await click('Trip settings');
  await page.locator('#tripName').fill('Synthetic Pune');await page.locator('#tripDestination').fill('Pune');await click('Save trip preferences →');
  await click('Day view');await click('+ Add activity');
  await page.locator('#newActivity').fill('Lunch');await page.locator('#newCategory').selectOption('food');
  await page.getByText('Place details (optional)',{exact:true}).click();await page.locator('#newPlaceName').fill('<img src=x onerror=alert(1)>');await page.locator('#newPlaceArea').fill('Viman Nagar');await click('Add activity');
  assert.equal((await read()).activities[0].experience.placeName,'<img src=x onerror=alert(1)>');assert.equal(await page.locator('#content img').count(),0);
  await click('Done');await click('Review trip');
  await page.getByText('Review individual completed experiences',{exact:true}).click();await page.locator('#experienceTrip').selectOption((await read()).trip.id);
  answers.push('4','yes','Synthetic feedback');await click('Review this visit');assert.equal((await read()).activities[0].experienceReview.rating,4);
  assert.match(await page.locator('#experienceReviewRows').innerText(),/Synthetic feedback/);
  answers.push('more');await click('Choose future preference');assert.equal((await read()).memories[0].learning.direction,'more');
  for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Overflow at '+width);}
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);assert.deepEqual(policy,[]);console.log('PR-014D.1 browser passed: named place, completion, individual reflection, explicit learning and responsive/CSP checks.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
