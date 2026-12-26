/* Requires Playwright and a working Chromium install. Start local static HTTP server. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
async function continueGuest(page){
 const saved=page.locator('[data-action=entryRecover]');
 if(await saved.isVisible())await saved.click();else await page.locator('[data-action=entryGuest]').click();
 await page.locator('html[data-entry-mode=no]').waitFor();
}
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  let accept=true;page.on('dialog',d=>accept?d.accept():d.dismiss());
  const goto=async section=>{
   if((await page.viewportSize()).width<=720){
    if(['review','memory','feedback'].includes(section)){await page.locator('#moreButton').click();await page.locator('#mobileMore [data-page="'+section+'"]').click();}
    else await page.locator('#mobileNav [data-page="'+section+'"]').click();
   }else {if(['review','memory','feedback'].includes(section)&&!await page.locator('#desktopMore').evaluate(el=>el.open))await page.locator('#desktopMore summary').click();await page.locator('#sideNav [data-page="'+section+'"]').click();}
  };
  await page.goto(process.env.BASE_URL||'http://127.0.0.1:8765');await continueGuest(page);
  await goto('feedback');
  await page.getByRole('button',{name:'Next →',exact:true}).click();
  assert.match(await page.locator('#feedbackMessage').innerText(),/rating/);
  const fillFeedback=async()=>{for(const [id,value] of Object.entries({fbRating:'4',fbCategory:'Trip planning',fbTraveller:'Family traveller',fbFeature:'Trip planning and itinerary'}))await page.locator('#'+id).selectOption(value);await page.getByRole('button',{name:'Next →',exact:true}).click();await page.locator('#fbUse').selectOption('Definitely');await page.locator('#fbMissing').fill('Please improve the trip plan.');};
  await fillFeedback();accept=false;await goto('home');assert.equal(await page.locator('#fbMissing').inputValue(),'Please improve the trip plan.');accept=true;
  await page.getByRole('button',{name:'Save feedback on this device'}).click();
  assert.equal(await page.locator('#fbMissing').inputValue(),'');assert.equal(await page.locator('#fbRating').inputValue(),'');await page.locator('#feedbackHistoryTab').click();await page.locator('#feedbackHistoryPanel details summary').first().click();assert.match(await page.locator('#feedbackHistoryPanel').innerText(),/Please improve the trip plan/);await page.locator('#feedbackFormTab').click();
  await fillFeedback();await page.getByRole('button',{name:'Save feedback on this device'}).click();assert.match(await page.locator('#feedbackMessage').innerText(),/Identical feedback/);
  await page.locator('#feedbackHistoryTab').click();await page.getByRole('button',{name:'Edit',exact:true}).click();await page.getByRole('button',{name:'Next →',exact:true}).click();await page.locator('#fbMissing').fill('Edited feedback is saved.');await page.getByRole('button',{name:'Save changes',exact:true}).click();await page.locator('#feedbackHistoryTab').click();assert.match(await page.locator('#feedbackHistoryPanel').innerText(),/Edited feedback/);
  await goto('review');assert.equal(await page.locator('#retroTrip').inputValue(),'');
  await page.locator('#retroTrip').selectOption({index:1});await page.locator('#retroRating').selectOption('5');await page.getByRole('button',{name:'Next →',exact:true}).click();await page.locator('#wentWell').fill('Family enjoyed the beach');await page.getByRole('button',{name:'Next →',exact:true}).click();await page.locator('#lesson').fill('Allow rest breaks');
  await page.getByRole('button',{name:'Save trip review'}).click();assert.equal(await page.locator('#wentWell').inputValue(),'');assert.match(await page.locator('#reviewMessage').innerText(),/awaiting approval/);
  await page.locator('#reviewHistoryTab').click();await page.locator('#reviewHistoryPanel details summary').first().click();await page.getByRole('button',{name:'Edit',exact:true}).click();await page.getByRole('button',{name:'Next →',exact:true}).click();await page.locator('#wentWell').fill('Updated reflection');await page.getByRole('button',{name:'Next →',exact:true}).click();await page.getByRole('button',{name:'Save changes',exact:true}).click();
  await goto('memory');assert.equal(await page.locator('.memory-item summary').filter({hasText:'Allow rest breaks'}).count(),1);assert.match(await page.locator('#content').innerText(),/Awaiting approval/);
  await page.reload();await continueGuest(page);await goto('review');await page.locator('#reviewHistoryTab').click();assert.match(await page.locator('#reviewHistoryPanel').innerText(),/Updated reflection/);assert.equal(await page.locator('#wentWell').inputValue(),'');
  for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:840});for(const section of ['home','trip','explore','help','review','memory','feedback']){await goto(section);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,section+' overflow at '+width);}}
  assert.deepEqual(errors,[]);console.log('PR-009 browser checks passed.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
