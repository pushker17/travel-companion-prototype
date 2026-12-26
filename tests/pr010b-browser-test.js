const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true}),errors=[],violations=[];
 page.on('dialog',d=>d.accept());page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.text().includes('blocked an unexpected view'))errors.push(m.text())});
 await page.exposeFunction('reportPolicyViolation',m=>violations.push(m));await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>window.reportPolicyViolation(e.violatedDirective)));
 await page.goto(process.env.BASE_URL||'http://127.0.0.1:8765/');
 await page.locator('[data-action=entryGuest]').click();
 await page.locator('#moreButton').click();await page.locator('#mobileMore [data-page=feedback]').click();
 await page.locator('[data-action=openPilot][data-arg=issue]').click();
 await page.locator('#pilotForm button[type=submit]').click();
 assert.notEqual((await page.locator('#pilotStatus').innerText()).trim(),'');
 assert.equal(await page.locator('#pilotPreviewPanel').isVisible(),false);
 await page.locator('#pilotSummary').fill('Test issue report');
 await page.locator('#pilotDetails').fill('Synthetic observation <b>literal</b> while using the app.');
 await page.locator('#pilotForm button[type=submit]').click();
 await page.locator('#pilotPreviewPanel').waitFor();
 assert.match(await page.locator('#pilotPreviewText').inputValue(),/<b>literal<\/b>/);
 const pending=page.waitForEvent('download');await page.locator('[data-action=downloadPilotReport]').click();const download=await pending;
 assert.match(fs.readFileSync(await download.path(),'utf8'),/PR-010B/);
 await page.locator('#pilotDetails').fill('Changed synthetic report, must preview again.');
 assert.equal(await page.locator('#pilotPreviewPanel').isVisible(),false);
 for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:840});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'overflow '+width);}
 await page.locator('[data-action=clearPilotDraft]').click();assert.equal(await page.locator('#pilotSummary').inputValue(),'');
 assert.deepEqual(errors,[]);assert.deepEqual(violations,[]);console.log('PR-010B browser smoke passed');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
