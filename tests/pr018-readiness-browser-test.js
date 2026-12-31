/* Local staging only; sample records, never real saved trips or production. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const base=process.env.BASE_URL||'http://127.0.0.1:8765/',K='travelCompanion.pr004.v1';
 if(!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(base))throw Error('Local server only.');
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],network=[],policy=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('data:'))network.push(r.url())});
  await page.exposeFunction('reportPolicy',m=>policy.push(m));await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>window.reportPolicy(e.violatedDirective)));
  await page.goto(base);const main=page.locator('#content'),click=async a=>main.locator('[data-action="'+a+'"]').first().click(),save=async()=>main.getByRole('button',{name:'Save',exact:true}).click();
  await click('entryGuest');if(await main.locator('.home-plan > details:not([open])').count())await main.locator('.home-plan > details > summary').click();await main.getByRole('button',{name:/Try a sample trip/}).click();await click('readyOpen');
  await click('readyTemplates');assert.match(await main.innerText(),/0 of 7 checked/);await click('readyToggle');assert.match(await main.innerText(),/1 of 7 checked/);
  await click('readyAddPlace');await page.locator('#readyPlaceKind').selectOption('pharmacy');await page.locator('#readyPlaceLabel').fill('QA public pharmacy');await page.locator('#readyPlaceArea').fill('Market area');await save();
  assert.match(await main.innerText(),/QA public pharmacy/);assert.match(await main.innerText(),/Not independently checked in this record/);
  await main.getByRole('button',{name:'Family / group',exact:true}).click();await click('readyAddRole');await page.locator('#readyRoleLabel').fill('Navigator');await save();
  await click('readyAddTask');await page.locator('#readyTaskLabel').fill('QA return ride check');await page.locator('#readyPhase').selectOption('after');await page.locator('#readyRole').selectOption({label:'Navigator'});await save();
  const task=main.locator('article.readiness-line').filter({hasText:'QA return ride check'});assert.match(await task.innerText(),/Role: Navigator/);await task.getByRole('button',{name:'Mark checked',exact:true}).click();assert.match(await main.innerText(),/1 of 1 checked/);
  await click('readyCoordination');await page.locator('#readyMeeting').fill('QA public entrance');await page.locator('#readyMeetingTime').fill('16:30');await page.locator('#readyFallback').fill('Agree another public landmark');await page.locator('#readyNeed-rest').press('Space');await save();
  assert.match(await main.innerText(),/QA public entrance/);assert.match(await main.innerText(),/Rest breaks/);
  for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Readiness width '+width);}
  await main.getByRole('button',{name:'← My trip',exact:true}).click();assert.match(await main.innerText(),/Trip readiness/);await click('budgetOpen');await click('budgetSetup');
  await page.locator('#budgetCurrency').selectOption('INR');await page.locator('#budgetTotal').fill('40000');await page.locator('#budgetReserve').fill('2000');await save();
  assert.equal(await main.getByText('Budget limit',{exact:true}).count(),1,'no repeated detailed budget metrics');
  await click('budgetLink');assert.equal(await page.locator('#budgetCategory').inputValue(),'stay','hotel check-in default');await click('budgetCancel');
  page.once('dialog',d=>d.accept());await click('exitSample');assert.equal(await page.evaluate(k=>localStorage.getItem(k),K),null);
  assert.match(await main.innerText(),/Pilot release PR-022B\.3/);assert.deepEqual(errors,[]);assert.deepEqual(network,[]);assert.deepEqual(policy,[]);
  console.log('PR-018A/B local browser acceptance passed.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
