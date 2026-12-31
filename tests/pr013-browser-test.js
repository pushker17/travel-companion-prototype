/* Real Chromium acceptance: synthetic guest data only. Serve repo on port 8765.
   Requires Playwright and an installed Chromium. No account credentials. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],policy=[],external=[];
  page.on('dialog',d=>d.accept());page.on('pageerror',e=>errors.push(e.message));
  await page.exposeFunction('reportPolicyViolation',m=>policy.push(m));
  await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>window.reportPolicyViolation(e.violatedDirective)));
  const base=process.env.BASE_URL||'http://127.0.0.1:8765/';
  page.on('request',req=>{if(!req.url().startsWith(base)&&!req.url().startsWith('data:'))external.push(req.url())});
  await page.clock.setFixedTime(new Date(2027,0,11,10,15));
  const heading=async s=>page.getByRole('heading',{name:s,exact:true}).first().waitFor();
  const button=async s=>page.getByRole('button',{name:s,exact:true}).click();
  const nav=async key=>page.locator('#mobileNav [data-page='+key+']').click();
  const data=()=>page.evaluate(()=>localStorage.getItem('travelCompanion.pr004.v1'));
  await page.goto(base);await heading('Your journey starts here.');
  await page.locator('[data-action=entryGuest]').click();await heading('Welcome, traveller!');
  assert.equal(await page.locator('[data-action=openToday]').count(),0);
  await nav('trip');await button('Trip settings');
  await page.locator('#tripName').fill('PR-013 synthetic trip');await page.locator('#tripDestination').fill('Goa');
  await page.locator('#tripStartDate').fill('2027-01-11');await page.locator('#tripEndDate').fill('2027-01-13');await button('Save trip preferences →');
  await button('Generate day-wise itinerary');await page.getByText(/distinct suggestions/).waitFor();
  const before=await data();assert.ok(JSON.parse(before).activities.length>0);
  await nav('home');await button('Today’s plan →');await heading('Today');
  await page.getByText(/Device time: 10:15/).waitFor();
  await page.getByText('Before you head out',{exact:true}).waitFor();
  assert.equal(await data(),before);
  for(const width of [320,360,390,768,1440]){await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Today overflow at '+width);}
  await page.setViewportSize({width:390,height:844});
  await page.clock.setFixedTime(new Date(2027,0,11,13,30));await button('Refresh time');await page.getByText(/Device time: 13:30/).waitFor();assert.equal(await data(),before);
  await page.locator('[data-action=todayPlanB]').first().click();await heading('Plan B · Change your plan');await page.getByText(/elapsed device-clock slots are excluded/).waitFor();assert.equal(await data(),before);
  await page.evaluate(()=>history.back());await heading('Today');assert.equal(await data(),before);
  await page.locator('[data-action=todayDay]').first().click();await heading('PR-013 synthetic trip');await button('Today dashboard');await heading('Today');
  await page.clock.setFixedTime(new Date(2027,0,14,0,0));await button('Refresh time');await page.getByText(/No current trip day/).waitFor();assert.equal(await data(),before);
  await page.clock.setFixedTime(new Date(2027,0,11,10,15));
  await page.reload();await page.locator('[data-action=entryGuest]').click();await heading('Welcome, traveller!');assert.equal(await page.locator('[data-action=openToday]').count(),0);assert.equal(await data(),before);
  await page.reload();await page.locator('[data-action=entryRecover]').click();await button('Today’s plan →');await heading('Today');assert.equal(await data(),before);
  assert.deepEqual(errors,[]);assert.deepEqual(policy,[]);assert.deepEqual(external,[]);
  console.log('PR-013 Chromium passed: active date, time refresh, five viewports, Plan B and back navigation, transition after trip, guest isolation and recovery, no CSP violations or external requests.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
