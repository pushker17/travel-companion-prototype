// Requires Playwright + Chromium, plus python3 -m http.server 8765 at root.
// Run on localhost (a secure context for Web Crypto) or your HTTPS preview.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises');
async function continueGuest(page){
 const saved=page.locator('[data-action=entryRecover]');
 if(await saved.isVisible())await saved.click();else await page.locator('[data-action=entryGuest]').click();
 await page.locator('html[data-entry-mode=no]').waitFor();
}
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});
  const K='travelCompanion.pr004.v1',U='travelCompanion.ui.v1',errors=[],violations=[];
  let accept=true;page.on('dialog',d=>accept?d.accept():d.dismiss());page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.text().includes('blocked an unexpected view'))errors.push(m.text());});
  await page.exposeFunction('reportPolicyViolation',v=>violations.push(v));
  await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>window.reportPolicyViolation(e.violatedDirective)));
  const base=process.env.BASE_URL||'http://127.0.0.1:8765',button=name=>page.getByRole('button',{name,exact:true});
  const read=()=>page.evaluate(k=>localStorage.getItem(k),K);
  const nav=async p=>{
   const extra=['review','memory','feedback','privacy'].includes(p),mobile=page.viewportSize().width<=720;
   if(extra&&mobile){await page.locator('#moreButton').click();await page.locator('#mobileMore [data-page="'+p+'"]').click();}
   else if(mobile)await page.locator('#mobileNav [data-page="'+p+'"]').click();
   else {if(extra&&!await page.locator('#desktopMore').evaluate(e=>e.open))await page.locator('#desktopMore summary').click();await page.locator('#sideNav [data-page="'+p+'"]').click();}
   assert.doesNotMatch(await page.locator('#content').innerText(),/could not be displayed safely/);
  };
  await page.goto(base);await continueGuest(page);await page.getByRole('heading',{name:'Welcome, traveller!'}).waitFor();
  await button('Privacy & Security').last().click();await page.getByRole('heading',{name:'Privacy & Security'}).waitFor();
  assert.equal(await page.locator('#historyConsent').isChecked(),false);assert.equal(await read(),null);
  // Synthetic fixture is isolated from real information and contains literal HTML-like text.
  const fixture={schemaVersion:1,trip:{id:'browser-test',name:'<em id=fixture-marker>Sample & trip</em>',destination:'Goa',travellerType:'family',pace:'balanced',interests:['food','leisure'],travellerCount:2},
   activities:[{id:'a',title:'Fort Aguada',category:'sightseeing',status:'Completed',guideKey:'aguada'}],savedPlaces:[],issues:[],retrospectives:[],memories:[{id:'m',text:'I enjoyed seafood and beaches.',approved:true}],feedback:[{id:'f',rating:'5'}],tripArchive:[]};
  await page.evaluate(([key,value])=>localStorage.setItem(key,JSON.stringify(value)),[K,fixture]);await page.reload();await continueGuest(page);
  await nav('trip');assert.match(await page.locator('#content').innerText(),/<em id=fixture-marker>Sample & trip<\/em>/);assert.equal(await page.locator('#fixture-marker').count(),0);
  await nav('help');await button('♡ Use my travel memories').click();assert.match(await page.locator('#assistantMessages').innerText(),/History personalisation is off/);
  await nav('privacy');await page.locator('#historyConsent').check();await nav('help');await button('♡ Use my travel memories').click();assert.match(await page.locator('#assistantMessages').innerText(),/I enjoyed seafood and beaches/);
  await nav('privacy');await page.locator('#historyConsent').uncheck();
  await nav('explore');await button('Destination guides').click();await page.locator('details.guide-directory > summary').click();await page.locator('details.guide-directory-group').filter({hasText:'North Goa'}).locator(':scope > summary').click();await button('Read guide for Candolim Beach').click();await button('Nearby').click();await button('Recommended for you').click();assert.match(await page.locator('#nearbyResults').innerText(),/current trip interests only/);
  await nav('privacy');const actual=await read();await button('Start a temporary session').click();assert.match(await page.locator('.sample-banner').innerText(),/Temporary session/);
  await nav('explore');await button('Destination guides').click();await page.locator('details.guide-directory > summary').click();await page.locator('details.guide-directory-group').filter({hasText:'North Goa'}).locator(':scope > summary').click();await page.locator('.recommend-card').first().getByRole('button',{name:/Save/}).click();
  assert.equal(await read(),actual);await nav('privacy');assert.equal(await button('Download backup').isDisabled(),true);await button('Exit temporary session').click();assert.equal(await read(),actual);
  await nav('privacy');await button('Download backup').click();await page.locator('#backupPassword').fill('example recovery phrase');await page.locator('#backupConfirm').fill('example recovery phrase');
  const downloaded=page.waitForEvent('download');await button('Encrypt and download').click();const file=await downloaded,raw=await fs.readFile(await file.path(),'utf8');
  assert.doesNotMatch(raw,/Sample & trip|example recovery phrase/);
  const {decryptBackup}=await import('../tools/decrypt-backup.mjs');assert.equal((await decryptBackup(JSON.parse(raw),'example recovery phrase')).trip.id,'browser-test');
  await button('Download backup').click();await page.locator('#backupPassword').fill('temporary unused phrase');await page.keyboard.press('Escape');assert.equal(await page.locator('#backupPassword').inputValue(),'');
  accept=false;await button('Delete feedback').click();assert.equal(await read(),actual);accept=true;await button('Delete feedback').click();assert.equal(JSON.parse(await read()).feedback.length,0);assert.equal(JSON.parse(await read()).memories.length,1);
  for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:850});
   for(const route of ['home','trip','explore','help','review','memory','feedback','privacy']){
    await nav(route);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,route+' overflow at '+width);
   }
  }
  await page.locator('#eraseConfirm').fill('delete');await button('Delete all local app data').click();assert.ok(await read());
  await page.locator('#eraseConfirm').fill('DELETE');await button('Delete all local app data').click();
  assert.equal(await read(),null);assert.equal(await page.evaluate(key=>localStorage.getItem(key),U),null);
  assert.deepEqual(errors,[]);assert.deepEqual(violations,[]);
  console.log('PR-009C browser acceptance passed: CSP navigation, literal text, consent, temporary session, encrypted download/recovery, cancel, deletion, responsive routes.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
