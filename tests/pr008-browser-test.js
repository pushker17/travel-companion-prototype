/* Requires local Playwright + Chromium and static server. BASE_URL defaults to port 8765. */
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
  page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.goto(process.env.BASE_URL||'http://127.0.0.1:8765');await continueGuest(page);
  await page.locator('#sideNav [data-page="explore"]').click();
  await page.getByRole('button',{name:'Destination guides',exact:true}).click();await page.locator('details.guide-directory > summary').click();await page.locator('details.guide-directory-group').filter({hasText:'North Goa'}).locator(':scope > summary').click();
  await page.getByRole('button',{name:'Read guide for Candolim Beach',exact:true}).click();
  await page.getByRole('heading',{name:'Know before you go'}).waitFor();
  await page.getByRole('button',{name:'Facilities & transport',exact:true}).click();
  assert.match(await page.locator('.essentials-grid').innerText(),/Parking/);
  assert.match(await page.locator('.essentials-grid').innerText(),/Current prices and spaces are unknown/);
  await page.getByRole('button',{name:'Nearby',exact:true}).click();
  await page.getByRole('button',{name:'Recommended for you',exact:true}).click();
  assert.match(await page.locator('#nearbyResults').innerText(),/Ranked using current trip interests only/);
  await page.getByRole('button',{name:'Discover something new',exact:true}).click();
  await page.getByRole('button',{name:'+ Add to itinerary',exact:true}).click();
  await page.locator('#guideTime').fill('15:30');
  await page.locator('#guideDuration').fill('75');
  await page.locator('#guidePlanner').getByRole('button',{name:'Add activity',exact:true}).click();
  assert.match(await page.locator('#content').innerText(),/Candolim Beach/);
  await page.reload();await continueGuest(page);await page.locator('#sideNav [data-page="trip"]').click();
  assert.match(await page.locator('#content').innerText(),/Candolim Beach/);
  for(const width of [320,390,768,1440]){
    await page.setViewportSize({width,height:840});
    await page.locator((width<=720?'#mobileNav':'#sideNav')+' [data-page="explore"]').click();
    await page.getByRole('button',{name:'Destination guides',exact:true}).click();await page.locator('details.guide-directory > summary').click();await page.locator('details.guide-directory-group').filter({hasText:'North Goa'}).locator(':scope > summary').click();
    await page.getByRole('button',{name:'Read guide for Candolim Beach',exact:true}).click();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Guide overflow at '+width);
  }
  assert.deepEqual(errors,[]);console.log('PR-008 real browser checks passed.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
