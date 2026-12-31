/* Real Chromium acceptance using synthetic local guest records only.
   Serve repo on port 8765. Requires Playwright and working Chromium. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],policy=[],external=[];
  let accept=true;page.on('dialog',d=>accept?d.accept():d.dismiss());page.on('pageerror',e=>errors.push(e.message));
  await page.exposeFunction('reportPolicyViolation',m=>policy.push(m));
  await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>window.reportPolicyViolation(e.violatedDirective)));
  const base=process.env.BASE_URL||'http://127.0.0.1:8765/';
  page.on('request',req=>{if(!req.url().startsWith(base)&&!req.url().startsWith('data:'))external.push(req.url())});
  await page.clock.setFixedTime(new Date(2027,0,11,10,15));
  const heading=async s=>page.getByRole('heading',{name:s,exact:true}).first().waitFor();
  const button=async s=>page.getByRole('button',{name:s,exact:true}).click();
  const nav=async key=>page.locator('#mobileNav [data-page='+key+']').click();
  const data=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('travelCompanion.pr004.v1')));
  await page.goto(base);await heading('Your journey starts here.');
  await page.locator('[data-action=entryGuest]').click();await heading('Welcome, traveller!');
  await nav('trip');await button('Trip settings');
  await page.locator('#tripName').fill('PR-013A synthetic trip');await page.locator('#tripDestination').fill('Goa');
  await page.locator('#tripStartDate').fill('2027-01-11');await page.locator('#tripEndDate').fill('2027-01-13');await button('Save trip preferences →');
  await button('Generate day-wise itinerary');await page.getByText(/distinct suggestions/).waitFor();
  const initial=await data();assert.ok(initial.activities.length>0);
  await nav('explore');await page.locator('[data-action=selectExploreFilter][data-arg=food]').click();
  const card=()=>page.locator('.recommend-card').filter({hasText:'Local food experience'});
  const open=async()=>{const panel=card().locator('details.learning-panel');await panel.locator('summary').first().click();return panel;};
  let panel=await open();assert.ok(await panel.getByText(/Actual route, costs, access and conditions are not verified/).isVisible());
  for(const width of [320,360,390,768,1440]){await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Learning panel overflow at '+width);}
  await page.setViewportSize({width:390,height:844});
  accept=false;await panel.getByRole('button',{name:'Less this trip',exact:true}).click();assert.deepEqual(await data(),initial);
  accept=true;await panel.getByRole('button',{name:'Less this trip',exact:true}).click();await page.getByText(/Recommendation preference updated/).waitFor();
  const stored=await data();assert.equal(stored.memories.find(m=>m.learning).learning.direction,'less');assert.deepEqual(stored.activities,initial.activities);assert.ok(await card().isVisible());
  panel=await open();await panel.getByText(/Lower priority by your choice/).waitFor();await panel.getByRole('button',{name:'More in future',exact:true}).click();await page.getByText(/Inactive until history personalisation is enabled/).waitFor();
  const approved=await data();assert.equal(approved.memories.filter(m=>m.learning).length,2);
  panel=await open();await panel.getByRole('button',{name:'Manage preferences',exact:true}).click();await heading('My travel preferences');
  await page.locator('details.learning-sub').filter({has:page.getByText('This trip (1)',{exact:true})}).locator('summary').click();
  await page.getByRole('button',{name:'Pause',exact:true}).click();assert.equal((await data()).memories.find(m=>m.learning.scope==='trip').approved,false);
  await page.locator('details.learning-sub').filter({has:page.getByText('This trip (1)',{exact:true})}).locator('summary').click();
  await page.getByRole('button',{name:'Approve',exact:true}).click();assert.equal((await data()).memories.find(m=>m.learning.scope==='trip').approved,true);
  await page.evaluate(()=>history.back());await heading('Explore Goa');
  await nav('home');await button('Today’s plan →');await heading('Today');assert.deepEqual((await data()).activities,initial.activities);
  await page.reload();await page.locator('[data-action=entryGuest]').click();await heading('Welcome, traveller!');assert.deepEqual((await data()).activities,initial.activities);
  await page.reload();await page.locator('[data-action=entryRecover]').click();await nav('explore');assert.equal((await data()).memories.filter(m=>m.learning).length,2);
  assert.deepEqual(errors,[]);assert.deepEqual(policy,[]);assert.deepEqual(external,[]);
  console.log('PR-013A browser passed: expanded explanation, five viewport sizes, cancel, confirmed scope, pause/approve, back, Today, safe fresh guest and recovery.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
