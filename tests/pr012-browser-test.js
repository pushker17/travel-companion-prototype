/* Real Chromium/mobile-viewport acceptance, with synthetic data only.
   Start python -m http.server 8765 from the repository root. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],policy=[],external=[];
  let accept=true;page.on('dialog',d=>accept?d.accept():d.dismiss());page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.text().includes('blocked an unexpected view'))errors.push(m.text())});
  await page.exposeFunction('reportPolicyViolation',m=>policy.push(m));await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>window.reportPolicyViolation(e.violatedDirective)));
  const base=process.env.BASE_URL||'http://127.0.0.1:8765/';
  page.on('request',req=>{if(!req.url().startsWith(base)&&!req.url().startsWith('data:'))external.push(req.url())});
  const heading=async s=>page.getByRole('heading',{name:s,exact:true}).first().waitFor();
  const button=async s=>page.getByRole('button',{name:s,exact:true}).click();
  const nav=async key=>page.locator('#mobileNav [data-page='+key+']').click();
  const data=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('travelCompanion.pr004.v1')));
  await page.goto(base);await heading('Your journey starts here.');
  await page.locator('[data-action=entryGuest]').click();await heading('Welcome, traveller!');
  await nav('explore');await button('Personalise');await heading('Travel DNA');
  await page.locator('#dna-focus').selectOption('food');await page.locator('#dna-visit').selectOption('60');
  await page.locator('#dna-daily').selectOption('240');await page.locator('#dna-buffer').selectOption('60');await button('Save preferences');
  await nav('trip');await button('Trip settings');
  await page.locator('#tripName').fill('PR-012 synthetic trip');await page.locator('#tripDestination').fill('Goa');
  await page.locator('#tripStartDate').fill('2027-01-10');await page.locator('#tripEndDate').fill('2027-01-12');await button('Save trip preferences →');
  await button('Generate day-wise itinerary');await page.getByText(/distinct suggestions/).waitFor();
  const initial=await data();assert.ok(initial.activities.length>=2);assert.equal(new Set(initial.activities.map(a=>a.title)).size,initial.activities.length);assert.ok(initial.activities.every(a=>a.durationMinutes<=60));
  await button('Plan B');await heading('Plan B · Change your plan');
  await page.locator('#planBTarget').selectOption('0');await page.locator('#planBReason').selectOption('weather');
  await page.getByText(/verified sheltered option/).waitFor();
  for(const width of [320,360,390,768,1440]){await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Plan B overflow at '+width);}
  await page.setViewportSize({width:390,height:844});
  accept=false;await button('Postpone activity');await heading('Plan B · Change your plan');assert.deepEqual(await data(),initial);
  accept=true;await button('Postpone activity');await heading('PR-012 synthetic trip');assert.equal((await data()).activities[0].status,'Postponed');
  // Open a slot on a valid day; compare alternatives, then return with browser Back.
  await button('Plan B');await heading('Plan B · Change your plan');const before=await data();
  await page.evaluate(()=>history.back());await heading('PR-012 synthetic trip');assert.deepEqual(await data(),before);
  await page.evaluate(()=>history.forward());await heading('Plan B · Change your plan');
  await page.locator('#planBTarget').selectOption('open');await page.locator('#planBDay').selectOption('2027-01-12');
  const add=page.getByRole('button',{name:'Review addition',exact:true});assert.ok(await add.count()>0);await add.first().click();await heading('PR-012 synthetic trip');assert.equal((await data()).activities.length,before.activities.length+1);
  await page.reload();await page.locator('[data-action=entryGuest]').click();await heading('Welcome, traveller!');await nav('help');await button('Open Plan B');await heading('Plan B · Change your plan');await page.getByText('No estimated option fits yet.',{exact:true}).waitFor();
  assert.deepEqual(errors,[]);assert.deepEqual(policy,[]);assert.deepEqual(external,[]);
  console.log('PR-012 Chromium passed: choice confirmation/cancel, strict diverse generation, five viewport widths, browser history, guest isolation, no JS/CSP or external requests.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
