/* Run only against a local staging server; isolated Playwright context. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const base=process.env.BASE_URL||'http://127.0.0.1:8765/',K='travelCompanion.pr004.v1';
 if(!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(base))throw Error('Local server only.');
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],network=[],policy=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('data:'))network.push(r.url())});
  await page.exposeFunction('reportPolicy',m=>policy.push(m));await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>window.reportPolicy(e.violatedDirective)));
  await page.goto(base);const main=page.locator('#content'),click=async a=>main.locator('[data-action="'+a+'"]').first().click();
  await click('entryGuest');await main.getByRole('button',{name:/Try a sample trip/}).click();await click('budgetOpen');await click('budgetSetup');
  await page.locator('#budgetCurrency').selectOption('INR');await page.locator('#budgetTotal').fill('40000');await page.locator('#budgetReserve').fill('2000');await main.getByRole('button',{name:'Save',exact:true}).click();
  await main.locator('.journey-budget-calculation > summary').click();assert.match(await main.innerText(),/INR\s*40,000\.00/);await main.locator('.journey-budget-calculation > summary').click();assert.match(await main.innerText(),/Forecast is incomplete/);
  await click('budgetExpense');await click('budgetAdd');await page.locator('#budgetLabel').fill('QA hotel');await page.locator('#budgetCategory').selectOption('stay');await page.locator('#budgetEstimate').fill('14000');await page.locator('#budgetPaid').fill('4000');await page.locator('#budgetRefund').fill('1000');
  await main.getByText('Optional price comparison basis',{exact:true}).click();await page.locator('#budgetParty').fill('2');await page.locator('#budgetRooms').fill('1');await page.locator('#budgetNights').fill('2');await page.locator('#budgetBasis').check();await main.getByRole('button',{name:'Save',exact:true}).click();
  assert.match(await main.innerText(),/INR\s*3,000\.00/);await main.locator('.budget-category.budget-category--stay > summary').click();await click('budgetCompare');await page.locator('#budgetOptionLabel').fill('Lower price');await page.locator('#budgetOptionAmount').fill('10000');await page.locator('#budgetConfirmBasis').check();await main.getByRole('button',{name:'Save',exact:true}).click();
  await main.locator('.budget-category.budget-category--stay > summary').click();await main.getByText(/Compare 1 saved price option/).click();assert.match(await main.innerText(),/Cheaper by INR\s*4,000\.00/);
  for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Budget width '+width);}
  page.once('dialog',d=>d.accept());await click('exitSample');assert.equal(await page.evaluate(k=>localStorage.getItem(k),K),null);
  assert.match(await main.innerText(),/Pilot release PR-021D\.4/);assert.deepEqual(errors,[]);assert.deepEqual(network,[]);assert.deepEqual(policy,[]);
  console.log('PR-017A–D local browser acceptance passed.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
