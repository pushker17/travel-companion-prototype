/* Requires Playwright and working Chromium. Serve extracted repository via HTTP. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
async function continueGuest(page){
 const saved=page.locator('[data-action=entryRecover]');
 if(await saved.isVisible())await saved.click();else await page.locator('[data-action=entryGuest]').click();
 await page.locator('html[data-entry-mode=no]').waitFor();
}
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  const goto=async section=>{
   if(page.viewportSize().width<=720){
    if(['review','memory','feedback'].includes(section)){await page.locator('#moreButton').click();await page.locator('#mobileMore [data-page="'+section+'"]').click();}
    else await page.locator('#mobileNav [data-page="'+section+'"]').click();
   }else {if(['review','memory','feedback'].includes(section)&&!await page.locator('#desktopMore').evaluate(el=>el.open))await page.locator('#desktopMore summary').click();await page.locator('#sideNav [data-page="'+section+'"]').click();}
  };
  await page.addInitScript(()=>{const k='travelCompanion.pr004.v1';if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify({schemaVersion:1,trip:{id:'demo-goa-001',name:'Goa getaway',destination:'Goa',dates:'12–16 January',travellerType:'family',pace:'balanced',interests:['sightseeing','food','leisure'],travellerCount:4},activities:[{id:'act-1',title:'Visit Fort Aguada',status:'Completed',category:'sightseeing',startTime:'09:00'},{id:'act-2',title:'Family lunch',status:'Planned',category:'food',startTime:'13:00'},{id:'act-3',title:'Sunset at Candolim Beach',status:'Planned',category:'leisure',startTime:'17:00'}],savedPlaces:[],issues:[],retrospectives:[],memories:[],feedback:[],tripArchive:[]}));});
  await page.goto(process.env.BASE_URL||'http://127.0.0.1:8765');await continueGuest(page);
  await goto('trip');await page.getByRole('button',{name:'Trip settings',exact:true}).click();await page.locator('#tripStartDate').fill('2027-01-10');await page.locator('#tripEndDate').fill('2027-01-21');await page.getByRole('button',{name:'Save trip preferences'}).click();await page.getByRole('button',{name:'Day view',exact:true}).click();
  assert.equal(await page.locator('#daySelect option').count(),12);assert.equal(await page.locator('#focusedDay').count(),1);
  await page.locator('#daySelect').selectOption('8');assert.equal(await page.locator('#daySelect').inputValue(),'8');
  await page.reload();await continueGuest(page);await goto('trip');assert.equal(await page.locator('#daySelect').inputValue(),'8');
  await page.getByRole('button',{name:'All days',exact:true}).click();assert.equal(await page.locator('.day-summary').count(),12);assert.equal(await page.locator('#focusedDay').count(),0);
  await page.locator('.day-summary').first().click();
  const guide=page.locator('#focusedDay').getByRole('button',{name:'View guide'}).first();await guide.scrollIntoViewIfNeeded();const backY=await page.evaluate(()=>scrollY);await guide.click();assert.match(await page.locator('.guide-breadcrumb').innerText(),/My Trip/);await page.locator('.guide-breadcrumb button').click();assert.ok(Math.abs(await page.evaluate(()=>scrollY)-backY)<150,'trip scroll is restored');
  await goto('explore');await page.getByRole('button',{name:'Destination guides',exact:true}).click();await page.locator('details.guide-directory > summary').click();await page.locator('details.guide-directory-group').filter({hasText:'North Goa'}).locator(':scope > summary').click();await page.getByRole('button',{name:'Read guide for Candolim Beach',exact:true}).click();
  assert.match(await page.locator('.guide-status-overview').innerText(),/not verified/);await page.getByRole('button',{name:'Facilities & transport',exact:true}).click();assert.match(await page.locator('.essentials-grid').innerText(),/Parking/);
  await page.getByRole('button',{name:'Nearby',exact:true}).click();await page.getByRole('button',{name:'Recommended for you'}).click();
  await goto('feedback');for(const [id,v] of Object.entries({fbRating:'4',fbCategory:'Trip planning',fbTraveller:'Family traveller',fbFeature:'Trip planning and itinerary'}))await page.locator('#'+id).selectOption(v);await page.getByRole('button',{name:'Next →',exact:true}).click();await page.locator('#fbMissing').fill('Unsaved draft remains');
  await page.locator('#feedbackHistoryTab').click();await page.locator('#feedbackFormTab').click();assert.equal(await page.locator('#fbMissing').inputValue(),'Unsaved draft remains');
  const original=await page.evaluate(()=>localStorage.getItem('travelCompanion.pr004.v1'));
  const settings=async()=>page.getByRole('button',{name:'Appearance and accessibility'}).click();
  await settings();await page.locator('#uiMode').selectOption('comfort');await page.locator('#uiTheme').selectOption('dark');await page.locator('#uiMotion').check();await page.getByRole('button',{name:'Done',exact:true}).click();
  assert.equal(await page.locator('#fbMissing').inputValue(),'Unsaved draft remains');
  assert.equal(await page.locator('html').getAttribute('data-text'),'large');assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
  assert.equal(await page.evaluate(()=>localStorage.getItem('travelCompanion.pr004.v1')),original);
  await page.getByRole('button',{name:'Clear form',exact:true}).click();await page.reload();await continueGuest(page);assert.equal(await page.locator('html').getAttribute('data-mode'),'comfort');
  for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:840});
   for(const mode of ['classic','family','solo','comfort','adventure']){
    await settings();await page.locator('#uiMode').selectOption(mode);await page.locator('#uiTheme').selectOption('dark');await page.getByRole('button',{name:'Done',exact:true}).click();
    for(const section of ['home','trip','explore','help','review','memory','feedback']){await goto(section);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,mode+' '+section+' overflow '+width);}
   }
  }
  await settings();await page.getByRole('button',{name:'Restore original appearance'}).click();await page.getByRole('button',{name:'Done',exact:true}).click();assert.equal(await page.locator('html').getAttribute('data-mode'),'classic');assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
  assert.deepEqual(errors,[]);console.log('PR-009A browser acceptance passed.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
