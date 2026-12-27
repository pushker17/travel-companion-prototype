/* Real browser acceptance, synthetic data only. Run local HTTP server, then
   CHROMIUM_PATH=/path/to/chromium node tests/pr014-browser-test.js.
   BASE_URL may instead point to a verified deployment; test uses a fresh browser context. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],policy=[],external=[];
  const base=process.env.BASE_URL||'http://127.0.0.1:8765/';
  let accept=true;page.on('dialog',d=>accept?d.accept():d.dismiss());page.on('pageerror',e=>errors.push(e.message));
  await page.exposeFunction('reportPolicyViolation',m=>policy.push(m));
  await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>window.reportPolicyViolation(e.violatedDirective)));
  page.on('request',req=>{if(!req.url().startsWith(base)&&!req.url().startsWith('data:'))external.push(req.url())});
  await page.clock.setFixedTime(new Date(2027,0,11,10,15));
  const heading=async s=>page.getByRole('heading',{name:s,exact:true}).first().waitFor();
  const button=async s=>page.getByRole('button',{name:s,exact:true}).click();
  const nav=async key=>page.locator('#mobileNav [data-page='+key+']').click();
  const data=()=>page.evaluate(()=>localStorage.getItem('travelCompanion.pr004.v1'));
  const directory=()=>page.locator('details.guide-directory');
  const openDirectory=async region=>{await directory().locator(':scope > summary').click();await directory().locator('details.guide-directory-group').filter({hasText:region}).locator('summary').click()};
  const visibleGrid=()=>page.locator('.recommend-grid').first();
  await page.goto(base);await heading('Your journey starts here.');await page.locator('[data-action=entryGuest]').click();await heading('Welcome, traveller!');
  await nav('trip');await button('Trip settings');
  await page.locator('#tripName').fill('PR-014 synthetic Jaipur trip');await page.locator('#tripDestination').fill('Jaipur');
  await page.locator('#tripStartDate').fill('2027-01-11');await page.locator('#tripEndDate').fill('2027-01-13');await button('Save trip preferences →');
  const initial=await data();
  await nav('explore');await heading('Explore Jaipur');await button('Destination guides');await openDirectory('Jaipur');
  assert.equal(await visibleGrid().locator('.guide-card').count(),4);assert.equal(await visibleGrid().getByText('Candolim Beach').count(),0);
  await visibleGrid().getByRole('button',{name:'Read guide for Jantar Mantar'}).click();await heading('Jantar Mantar');
  const fit=page.locator('details.guide-suitability');assert.equal(await fit.getAttribute('open'),null);await fit.locator('summary').click();
  await fit.getByText(/reference, not a current quote/).waitFor();await fit.getByText(/Walking & terrain/).waitFor();
  for(const width of [320,360,390,768,1440]){await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Overflow at '+width);}
  await page.setViewportSize({width:390,height:844});
  await button('Facilities & transport');await page.getByRole('heading',{name:'Travel essentials'}).waitFor();
  await button('Nearby');assert.ok(await page.locator('#nearbyResults').getByText('Hawa Mahal').first().isVisible());
  await page.locator('#nearbyPersonal').click();await page.getByText(/Ranked using current trip interests/).waitFor();
  await button('Sources');await page.getByText(/Guide content reviewed: 2026-12-27/).waitFor();
  assert.equal(await data(),initial,'guide browsing read-only');
  await page.locator('#appBackButton').click();await heading('Explore Jaipur');
  await openDirectory('Lonavala region');await directory().getByRole('button',{name:'Read guide for Lohagad Fort',exact:true}).click();await heading('Lohagad Fort');
  assert.match(await page.locator('.guide-actions a').getAttribute('href'),/Maharashtra/);
  await button('+ Add to itinerary');await page.locator('#guideDay').selectOption('2027-01-11');await page.locator('#guideTime').fill('10:00');
  accept=false;await button('Add activity');assert.equal(await data(),initial);
  accept=true;await button('Add activity');await heading('PR-014 synthetic Jaipur trip');const saved=JSON.parse(await data());assert.equal(saved.activities.at(-1).guideKey,'lonavala-lohagad');
  await nav('explore');await heading('Explore Jaipur');await openDirectory('Lonavala region');await directory().getByRole('button',{name:'Read guide for Pawna Lake',exact:true}).click();await heading('Pawna Lake');await button('♡ Save place');
  const beforeReload=await data();await page.reload();await page.locator('[data-action=entryGuest]').click();await heading('Welcome, traveller!');assert.equal(await data(),beforeReload);
  await page.reload();await page.locator('[data-action=entryRecover]').click();await nav('explore');await button('Saved places (1)');await page.locator('.saved-list').getByRole('button',{name:'View guide'}).click();await heading('Pawna Lake');
  assert.deepEqual(errors,[]);assert.deepEqual(policy,[]);assert.deepEqual(external,[]);
  console.log('PR-014 browser passed: region-scoped cards, closed directory, suitability, sources and tabs, five viewport widths, back navigation, explicit mismatch cancellation/add, saved-place recovery, no unexpected network or policy violations.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
