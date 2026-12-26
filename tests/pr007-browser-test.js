/* Run: node tests/pr007-browser-test.js (requires Playwright + Chromium).
   Start a static HTTP server from repository root and set BASE_URL if needed. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
async function continueGuest(page){
 const saved=page.locator('[data-action=entryRecover]');
 if(await saved.isVisible())await saved.click();else await page.locator('[data-action=entryGuest]').click();
 await page.locator('html[data-entry-mode=no]').waitFor();
}
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {}),headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',d=>d.accept());
 await page.addInitScript(()=>{const k='travelCompanion.pr004.v1';if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify({schemaVersion:1,trip:{id:'demo-goa-001',name:'Goa getaway',destination:'Goa',dates:'12–16 January',travellerType:'family',pace:'balanced',interests:['sightseeing','food','leisure'],travellerCount:4},activities:[{id:'act-1',title:'Visit Fort Aguada',status:'Completed',category:'sightseeing',startTime:'09:00'},{id:'act-2',title:'Family lunch',status:'Planned',category:'food',startTime:'13:00'},{id:'act-3',title:'Sunset at Candolim Beach',status:'Planned',category:'leisure',startTime:'17:00'}],savedPlaces:[],issues:[],retrospectives:[],memories:[],feedback:[],tripArchive:[]}));});
 await page.goto(process.env.BASE_URL||'http://127.0.0.1:8765');await continueGuest(page);
 await page.getByRole('heading',{name:'Where to next?'}).waitFor();
 const initial=await page.locator('#progressLabel').textContent();
 assert.match(initial,/1 of 3/);
 const names=['home','trip','explore','help','review','memory','feedback'];
 for(const name of names){
   if(['review','memory','feedback'].includes(name)&&!await page.locator('#desktopMore').evaluate(el=>el.open))await page.locator('#desktopMore summary').click();await page.locator('#sideNav [data-page="'+name+'"]').click();
   assert.ok((await page.locator('#content').innerText()).trim().length>100);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,name+' desktop width');
 }
 await page.locator('#sideNav [data-page="trip"]').click();
 await page.getByRole('button',{name:'Trip settings',exact:true}).click();
 await page.locator('#tripName').fill('PR007 test trip');
 await page.locator('#tripStartDate').fill('2027-01-10');
 await page.locator('#tripEndDate').fill('2027-01-12');
 await page.getByRole('button',{name:'Save trip preferences'}).click();
 await page.getByRole('button',{name:'Generate day-wise itinerary'}).click();
 assert.match(await page.locator('#content').innerText(),/of 9 done/);
 await page.locator('#sideNav [data-page="explore"]').click();
 await page.getByRole('button',{name:'Food',exact:true}).click();
 assert.equal(await page.locator('.recommend-card').count(),1);
 await page.locator('.recommend-card').first().getByRole('button',{name:'♡ Save',exact:true}).click();
 // The first matching Save here is the card's Save button.
 assert.match(await page.locator('#content').innerText(),/Saved places \(1\)/);
 await page.getByRole('button',{name:'Add to trip'}).first().click();
 await page.locator('#sideNav [data-page="help"]').click();
 await page.getByRole('button',{name:'Review my itinerary'}).click();
 assert.match(await page.locator('#assistantMessages').innerText(),/10 activities/);
 await page.getByRole('button',{name:'Use my travel memories'}).click();
 assert.match(await page.locator('#assistantMessages').innerText(),/History personalisation is off/);
 await page.locator('#assistantInput').fill('What if rain changes our plans?');
 await page.getByRole('button',{name:'Send',exact:true}).click();
 assert.match(await page.locator('#assistantMessages').innerText(),/live weather/);
 await page.reload();await continueGuest(page);
 assert.match(await page.locator('#content').innerText(),/PR007 test trip/);
 for(const width of [320,390,768]){
   await page.setViewportSize({width,height:840});
   for(const name of names){
     if(width<=720){
       if(['review','memory','feedback'].includes(name)){await page.locator('#moreButton').click();await page.locator('#mobileMore [data-page="'+name+'"]').click();}
       else await page.locator('#mobileNav [data-page="'+name+'"]').click();
     }else {if(['review','memory','feedback'].includes(name)&&!await page.locator('#desktopMore').evaluate(el=>el.open))await page.locator('#desktopMore summary').click();await page.locator('#sideNav [data-page="'+name+'"]').click();}
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,name+' at '+width+'px');
   }
 }
 assert.deepEqual(errors,[]);
 console.log('PR-007 browser tests passed: all seven routes at 1440/768/390/320 px, planner, Explore filter/save/add, assistant prompts and typed replies, refresh persistence, no page errors.');
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
