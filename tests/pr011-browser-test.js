/* Local mobile viewport acceptance. Run with playwright and a Chromium executable.
   Start python -m http.server 8765 from repository root. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],policy=[],external=[];
  let accept=true;page.on('dialog',d=>accept?d.accept():d.dismiss());
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.text().includes('blocked an unexpected view'))errors.push(m.text())});
  await page.exposeFunction('reportPolicyViolation',m=>policy.push(m));await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>window.reportPolicyViolation(e.violatedDirective)));
  const base=process.env.BASE_URL||'http://127.0.0.1:8765/';
  page.on('request',req=>{if(!req.url().startsWith(base)&&!req.url().startsWith('data:'))external.push(req.url())});
  const text=async s=>page.getByRole('heading',{name:s,exact:true}).first().waitFor();
  const go=async key=>page.locator('#mobileNav [data-page='+key+']').click();
  await page.goto(base);await text('Your journey starts here.');
  await page.locator('[data-action=entryGuest]').click();await text('Welcome, traveller!');
  assert.equal(await page.locator('.dna-panel').count(),0);
  await go('explore');await text('Explore your destination');
  await page.getByRole('button',{name:'Personalise',exact:true}).click();await text('Travel DNA');
  await page.getByRole('button',{name:'My defaults'}).click();
  await page.locator('#dna-focus').selectOption('food');await page.locator('#dna-daily').selectOption('240');await page.locator('#dna-buffer').selectOption('60');
  await page.getByRole('button',{name:'Save preferences'}).click();await page.getByText('Future-trip defaults saved.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'This trip'}).click();
  await page.locator('#dna-visit').selectOption('60');await page.locator('#dna-walking').selectOption('low');await page.locator('#dna-access').selectOption('stepfree');
  await page.getByRole('button',{name:'Save preferences'}).click();await page.getByText('This trip’s preferences saved.',{exact:true}).waitFor();
  for(const width of [320,360,390,768,1440]){await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Travel DNA overflows at '+width);}
  await page.setViewportSize({width:390,height:844});await page.locator('#dna-focus').selectOption('nature');accept=false;
  await page.evaluate(()=>history.back());await page.waitForFunction(()=>!document.querySelector('#appBackButton').disabled);await text('Travel DNA');assert.equal(await page.locator('#dna-focus').inputValue(),'nature');
  accept=true;await page.locator('#appBackButton').click();await text('Explore your destination');await page.getByText('Outside time limit',{exact:true}).first().waitFor();
  await page.getByRole('button',{name:'Read guide for Candolim Beach'}).click();await text('Candolim Beach');await page.getByText(/Step-free access not verified/).first().waitFor();
  await page.getByRole('button',{name:'Facilities & transport',exact:true}).click();await page.getByRole('heading',{name:'Travel essentials'}).waitFor();
  await go('trip');await page.getByRole('button',{name:'Trip settings',exact:true}).click();
  await page.locator('#tripName').fill('PR-011 synthetic trip');await page.locator('#tripDestination').fill('Goa');await page.locator('#tripStartDate').fill('2027-01-10');await page.locator('#tripEndDate').fill('2027-01-11');await page.getByRole('button',{name:/Save trip preferences/}).click();
  await page.getByRole('button',{name:'Generate day-wise itinerary'}).click();await page.getByText(/Added \d+ distinct suggestions/).waitFor();await page.getByText('Travel DNA planning check',{exact:true}).waitFor();
  const data=await page.evaluate(()=>JSON.parse(localStorage.getItem('travelCompanion.pr004.v1')));
  assert.equal(data.travelDNA.focus,'food');assert.equal(data.trip.dna.visit,'60');assert.ok(data.activities.length>=1);assert.ok(data.activities.every(a=>a.durationMinutes<=60));
  await page.reload();await page.locator('[data-action=entryGuest]').click();await text('Welcome, traveller!');
  await go('explore');await page.getByRole('button',{name:'Personalise',exact:true}).click();await text('Travel DNA');assert.equal(await page.locator('#dna-visit').inputValue(),'');assert.equal(await page.locator('#dna-focus').inputValue(),'');
  await page.getByRole('button',{name:'Recover saved guest trips'}).click();await text('PR-011 synthetic trip');
  await go('explore');await page.getByRole('button',{name:'Manage',exact:true}).click();await text('Travel DNA');assert.equal(await page.locator('#dna-visit').inputValue(),'60');
  assert.deepEqual(errors,[]);assert.deepEqual(policy,[]);assert.deepEqual(external,[]);
  console.log('PR-011 real Chromium passed: optional setup, profile/trip scopes, all five viewport widths, native history discard/cancel, guide facts, constrained generation, fresh guest/recovery, no runtime or CSP errors or external requests.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
