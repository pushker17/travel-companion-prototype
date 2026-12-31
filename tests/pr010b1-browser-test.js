/* Real browser acceptance: run on HTTP localhost (or BASE_URL of a test deployment).
   No real accounts or personal records; all changes stay in Playwright's isolated browser context.
   Phone device Back/gesture still needs physical-device validation. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],policy=[];
  let accept=true;page.on('dialog',d=>accept?d.accept():d.dismiss());page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.text().includes('blocked an unexpected view'))errors.push(m.text())});
  await page.exposeFunction('reportPolicyViolation',m=>policy.push(m));await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>window.reportPolicyViolation(e.violatedDirective)));
  const text=async s=>page.getByRole('heading',{name:s,exact:true}).first().waitFor();
  const nav=async key=>{const extra=['review','memory','feedback','privacy','journeys','account'].includes(key);if(extra){await page.locator('#moreButton').click();await page.locator('#mobileMore [data-page='+key+']').click();}else{await page.locator('#mobileNav [data-page='+key+']').click();}};
  const back=async()=>page.evaluate(()=>window.history.back());
  const forward=async()=>page.evaluate(()=>window.history.forward());
  await page.goto(process.env.BASE_URL||'http://127.0.0.1:8765/');
  await text('Your journey starts here.');
  await page.locator('[data-action=entryGuest]').click();await text('Welcome, traveller!');
  assert.equal(await page.locator('#appBackButton').isVisible(),false);
  await nav('explore');await text('Explore your destination');await page.getByRole('button',{name:'Read guide for Candolim Beach'}).click();await text('Candolim Beach');
  assert.equal(await page.locator('#appBackButton').isVisible(),true);
  await page.getByRole('button',{name:'Nearby',exact:true}).click();await page.getByRole('button',{name:'Recommended for you'}).click();
  await page.getByRole('button',{name:'Read guide for Fort Aguada'}).click();await text('Fort Aguada');await back();await text('Candolim Beach');
  assert.equal(await page.getByRole('button',{name:'Nearby',exact:true}).getAttribute('aria-pressed'),'true');
  assert.equal(await page.getByRole('button',{name:'Recommended for you'}).getAttribute('aria-pressed'),'true');
  await page.locator('#appBackButton').click();await text('Explore your destination');await back();await text('Welcome, traveller!');await forward();await text('Explore your destination');
  await page.getByRole('button',{name:'Read guide for Candolim Beach'}).click();await text('Candolim Beach');
  await page.getByRole('button',{name:'Sources',exact:true}).click();await page.getByRole('button',{name:'Report outdated information'}).click();await text('Pilot help & reports');
  assert.equal(await page.locator('#pilotPlace').inputValue(),'Candolim Beach');
  await page.locator('#pilotSummary').fill('Synthetic test report');accept=false;await back();await page.waitForFunction(()=>!document.querySelector('#appBackButton').disabled);await text('Pilot help & reports');assert.equal(await page.locator('#pilotSummary').inputValue(),'Synthetic test report');
  accept=true;await page.getByRole('button',{name:'← Back to previous screen'}).click();await text('Candolim Beach');assert.equal(await page.getByRole('button',{name:'Sources',exact:true}).getAttribute('aria-pressed'),'true');
  await nav('feedback');await text('Help improve this app');await page.getByRole('button',{name:'Next →'}).click();assert.match(await page.locator('#feedbackMessage').innerText(),/Choose a rating/);await page.getByLabel('Overall experience *').selectOption('4');assert.equal(await page.locator('#feedbackMessage').isVisible(),false);
  await page.getByLabel('Feedback category *').selectOption({label:'User experience'});await page.getByLabel('Which best describes you? *').selectOption({label:'Family traveller'});await page.getByLabel('Which feature would you use most? *').selectOption({label:'Trip planning and itinerary'});await page.getByRole('button',{name:'Next →'}).click();await page.getByLabel('What is confusing or missing? *').fill('Synthetic draft to preserve while returning one step');await back();await page.getByRole('heading',{name:'Tell us about your experience'}).waitFor();await page.getByRole('button',{name:'Next →'}).click();assert.equal(await page.getByLabel('What is confusing or missing? *').inputValue(),'Synthetic draft to preserve while returning one step');
  await page.getByRole('button',{name:'Clear form'}).click();await nav('home');await text('Welcome, traveller!');
  await page.getByRole('button',{name:'Help and application tour'}).click();await page.getByRole('dialog',{name:'How can we help?'}).waitFor();await back();await page.getByRole('dialog',{name:'How can we help?'}).waitFor({state:'hidden'});await text('Welcome, traveller!');
  if(await page.locator('.home-plan > details:not([open])').count())await page.locator('.home-plan > details > summary').click();await page.getByRole('button',{name:/Try a sample trip/}).click();await text('Sample Goa getaway');await nav('trip');await page.getByRole('button',{name:'Next day'}).click();const day=await page.getByLabel('Select itinerary day').inputValue();await nav('explore');await text('Explore Goa');await back();await text('Sample Goa getaway');assert.equal(await page.getByLabel('Select itinerary day').inputValue(),day);
  for(const width of [320,360,390,768,1440]){await page.setViewportSize({width,height:840});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'page overflows at '+width);}
  await page.getByRole('button',{name:'Exit sample'}).click();await text('Welcome, traveller!');assert.equal(await page.getByText('Sample Goa getaway',{exact:true}).isVisible(),false);
  assert.deepEqual(errors,[]);assert.deepEqual(policy,[]);
  console.log('PR-010B.1 native browser history, nested guides, draft protection, wizard Back, dialogs, sample data and layout acceptance passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
