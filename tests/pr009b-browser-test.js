/* Run with Playwright + Chromium from repository root while python3 -m http.server 8765 is running. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
async function continueGuest(page){
 const saved=page.locator('[data-action=entryRecover]');
 if(await saved.isVisible())await saved.click();else await page.locator('[data-action=entryGuest]').click();
 await page.locator('html[data-entry-mode=no]').waitFor();
}
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));let accept=true;page.on('dialog',d=>accept?d.accept():d.dismiss());
  const button=name=>page.getByRole('button',{name,exact:true}),K='travelCompanion.pr004.v1',U='travelCompanion.ui.v1';
  const bytes=()=>page.evaluate(k=>localStorage.getItem(k),K);
  const nav=async p=>{
   const more=['review','memory','feedback'].includes(p);
   if(page.viewportSize().width<=720){if(more){await page.locator('#moreButton').click();await page.locator('#mobileMore [data-page="'+p+'"]').click();}else await page.locator('#mobileNav [data-page="'+p+'"]').click();}
   else{if(more&&!await page.locator('#desktopMore').evaluate(el=>el.open))await page.locator('#desktopMore summary').click();await page.locator('#sideNav [data-page="'+p+'"]').click();}
  };
  await page.goto(process.env.BASE_URL||'http://127.0.0.1:8765');await continueGuest(page);
  await page.getByRole('heading',{name:'Welcome, traveller!'}).waitFor();
  assert.equal(await bytes(),null);
  if(await page.locator('.home-plan > details:not([open])').count())await page.locator('.home-plan > details > summary').click();await page.getByRole('button',{name:/Try a sample trip/}).click();
  assert.match(await page.locator('.sample-banner').innerText(),/temporary/);
  await nav('trip');assert.equal(await page.locator('#focusedDay').count(),1);
  await page.locator('#daySelect').selectOption('1');
  await page.locator('#focusedDay .activity').first().getByRole('button',{name:'Done',exact:true}).click();
  assert.equal(await bytes(),null);
  await button('Exit sample').click();assert.equal(await bytes(),null);assert.equal(await page.locator('.sample-banner').count(),0);
  await button('Take a quick tour').click();
  await page.getByRole('heading',{name:'Start with what you want to do'}).waitFor();
  await button('Next →').click();await page.getByRole('heading',{name:'Plan one day at a time'}).waitFor();
  await button('Pause').click();await page.reload();await continueGuest(page);await button('Resume guided tour').click();assert.match(await page.locator('.coach').innerText(),/2 of 6/);await button('Skip tour').click();
  assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).tourStatus,U),'skipped');
  await nav('home');if(await page.locator('.home-plan > details:not([open])').count())await page.locator('.home-plan > details > summary').click();await page.locator('[data-action=chooseIntent][data-arg=plan]').click();
  await page.locator('#tripName').fill('Real family trip');await page.locator('#tripDestination').fill('Goa');
  await page.locator('#tripStartDate').fill('2027-01-10');await page.locator('#tripEndDate').fill('2027-02-09');await button('Save trip preferences →').click();
  await button('Day view').click();assert.equal(await page.locator('#daySelect option').count(),31);
  await page.locator('#daySelect').selectOption('19');assert.match(await page.locator('#focusedDay').innerText(),/Day 20/);
  await button('+ Add activity').click();assert.equal(await page.locator('#newDayDate').inputValue(),'2027-01-29');
  await page.locator('#newActivity').fill('Real activity on day 20');await page.locator('#newStartTime').fill('12:00');await page.locator('#tripSettingsView').getByRole('button',{name:'Add activity',exact:true}).last().click();
  assert.match(await page.locator('#focusedDay').innerText(),/Real activity on day 20/);
  await button('Previous day').click();assert.doesNotMatch(await page.locator('#focusedDay').innerText(),/Real activity on day 20/);
  await button('All days').click();assert.equal(await page.locator('.day-summary').count(),31);assert.equal(await page.locator('#focusedDay').count(),0);
  await page.locator('.day-summary').nth(19).click();await page.reload();await continueGuest(page);await nav('trip');assert.equal(await page.locator('#daySelect').inputValue(),'19');
  await nav('explore');await button('Destination guides').click();await page.locator('details.guide-directory > summary').click();await page.locator('details.guide-directory-group').filter({hasText:'North Goa'}).locator(':scope > summary').click();await button('Read guide for Candolim Beach').click();
  assert.match(await page.locator('.guide-status-overview').innerText(),/not verified/);
  await button('Nearby').click();assert.equal(await page.locator('#nearbyResults').count(),1);assert.equal(await page.locator('.insight-grid').count(),0);
  await button('Facilities & transport').click();assert.match(await page.locator('.essentials-grid').innerText(),/Parking/);
  await button('Sources').click();assert.match(await page.locator('.guide-tab-content').innerText(),/Publication dates vary/);
  await nav('review');await page.locator('#retroTrip').selectOption({index:1});await page.locator('#retroRating').selectOption('5');await button('Next →').click();await page.locator('#wentWell').fill('Enjoyed planning');await button('Next →').click();await page.locator('#lesson').fill('Allow rest breaks');
  await page.locator('#reviewHistoryTab').click();await page.locator('#reviewFormTab').click();assert.equal(await page.locator('#lesson').inputValue(),'Allow rest breaks');
  await button('Save trip review').click();assert.match(await page.locator('#reviewMessage').innerText(),/awaiting approval/);
  await nav('feedback');for(const [id,v] of Object.entries({fbRating:'5',fbCategory:'Trip planning',fbTraveller:'Family traveller',fbFeature:'Trip planning and itinerary'}))await page.locator('#'+id).selectOption(v);
  await button('Next →').click();await page.locator('#fbMissing').fill('Make it easy to find my itinerary.');await page.locator('#fbUse').selectOption('Definitely');
  await page.getByRole('button',{name:'Help and application tour'}).click();assert.equal(await page.locator('#helpCenter').evaluate(el=>el.open),true);await page.keyboard.press('Escape');assert.equal(await page.locator('#fbMissing').inputValue(),'Make it easy to find my itinerary.');
  await button('Save feedback on this device').click();assert.match(await page.locator('#feedbackMessage').innerText(),/Feedback saved/);
  const real=await bytes();await nav('home');if(await page.locator('.home-plan > details:not([open])').count())await page.locator('.home-plan > details > summary').click();await button('Try a sample trip').click();await nav('trip');await page.locator('#daySelect').selectOption('1');await page.locator('#focusedDay .activity').first().getByRole('button',{name:'Done',exact:true}).click();
  assert.equal(await bytes(),real);await button('Exit sample').click();assert.equal(await bytes(),real);assert.match(await page.locator('#content').innerText(),/Real family trip/);
  for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:844});
   for(const mode of ['classic','comfort','solo']){
    await page.getByRole('button',{name:'Appearance and accessibility'}).click();await page.locator('#uiMode').selectOption(mode);await page.locator('#uiTheme').selectOption(mode==='classic'?'light':'dark');await button('Done').click();
    for(const route of ['home','trip','explore','help','review','memory','feedback']){await nav(route);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,route+' overflow at '+width+' '+mode);}
   }
  }
  assert.deepEqual(errors,[]);console.log('PR-009B browser acceptance passed.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
