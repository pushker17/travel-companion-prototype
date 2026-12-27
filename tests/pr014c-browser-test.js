/* Real DOM/viewport check with synthetic locations; never use real guest records. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const base=process.env.BASE_URL||'http://127.0.0.1:8765/',K='travelCompanion.pr004.v1';
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],network=[],policy=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.text().includes('blocked an unexpected view'))errors.push(m.text())});
  page.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('data:'))network.push(r.url())});
  await page.exposeFunction('reportJourneyPolicy',m=>policy.push(m));await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>window.reportJourneyPolicy(e.violatedDirective)));
  let accept=true;page.on('dialog',d=>accept?d.accept():d.dismiss());
  const click=async name=>page.getByRole('button',{name,exact:true}).click(),raw=()=>page.evaluate(k=>localStorage.getItem(k),K);
  const nav=key=>page.locator('#mobileNav [data-page='+key+']').click();
  const expanded=()=>page.locator('details.journey-location-card > summary').click();
  const checkWidths=async()=>{for(const width of [320,360,390,768,1440]){await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Overflow at '+width);}await page.setViewportSize({width:390,height:844});};
  await page.goto(base);await page.locator('[data-action=entryGuest]').click();await nav('trip');await click('Trip settings');
  await page.locator('#tripName').fill('Synthetic Pune');await page.locator('#tripDestination').fill('Pune');await click('Save trip preferences →');
  await click('Journey locations');await page.locator('#journeyStayName').fill('<img src=x onerror=alert(1)>');await page.locator('#journeyStayArea').fill('Viman Nagar');await page.locator('#journeyArrivalType').selectOption('airport');await page.locator('#journeyArrivalName').fill('Synthetic airport');await page.locator('#journeyMode').selectOption('taxi');
  await page.getByText('Arrival to accommodation estimate (optional)',{exact:true}).click();await page.locator('#journeyKm').fill('7.25');await page.locator('#journeyMinutes').fill('30');
  await click('Save journey locations');assert.equal(await page.locator('#content img').count(),0);const saved=await raw();assert.equal(JSON.parse(saved).trip.journeyContext.transfer.minutes,30);await checkWidths();
  await page.locator('#journeyStayArea').fill('Unsaved area');accept=false;await nav('home');assert.equal(await page.locator('#journeyStayArea').inputValue(),'Unsaved area');assert.equal(await raw(),saved);accept=true;
  await click('Day view');await expanded();await page.getByText(/Your estimate · 7\.25 km · 30 min/).waitFor();await checkWidths();
  await click('Explore your area');await page.getByRole('heading',{name:'Explore around Viman Nagar',exact:true}).waitFor();await click('Food');assert.match(await page.locator('#content').innerText(),/Consider options in Viman Nagar/);
  await page.locator('#exploreDestination').fill('Jaipur');await page.locator('form[data-submit=searchExploreDestination] button').click();assert.doesNotMatch(await page.locator('#content').innerText(),/Viman Nagar|Synthetic airport/);assert.equal(await raw(),saved);
  await nav('trip');await click('Trip settings');await click('Journey locations');await page.locator('#journeyMode').selectOption('car');await click('Save journey locations');assert.equal(JSON.parse(await raw()).trip.journeyContext.transfer,undefined);
  const changed=await raw();await page.reload();await page.locator('[data-action=entryRecover]').click();await nav('trip');await expanded();assert.match(await page.locator('#content').innerText(),/Distance and travel time unknown/);assert.equal(await raw(),changed);
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);assert.deepEqual(policy,[]);
  console.log('PR-014C browser passed: form, CSP, escaped text, responsive layout, manual transfer, draft cancel, locality isolation, stale estimate clearing and recovery.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
