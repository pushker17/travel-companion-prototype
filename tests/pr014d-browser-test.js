/* Real browser acceptance for PR-014D; synthetic trip only. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const base=process.env.BASE_URL||'http://127.0.0.1:8765/',K='travelCompanion.pr004.v1';
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],network=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.text().includes('blocked an unexpected view'))errors.push(m.text())});page.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('data:'))network.push(r.url())});page.on('dialog',d=>d.accept());
  await page.goto(base);await page.locator('[data-action=entryGuest]').click();
  await page.evaluate(k=>{const x={schemaVersion:1,trip:{id:'synthetic',name:'Synthetic Pune',destination:'Pune',interests:['food'],dna:{diet:'jain',visit:'60',cost:'budget'}},activities:[],savedPlaces:[],issues:[],retrospectives:[],memories:[],feedback:[],tripArchive:[],onboardingComplete:true};localStorage.setItem(k,JSON.stringify(x));},K);
  await page.reload();await page.locator('[data-action=entryRecover]').click();await page.locator('#mobileNav [data-page=explore]').click();await page.getByRole('button',{name:'Food',exact:true}).click();
  await page.getByText(/Check Jain food options directly with the venue/).first().waitFor();await page.getByText('Practical checks for this trip',{exact:true}).click();
  assert.match(await page.locator('#content').innerText(),/Actual costs not verified/);const before=await page.evaluate(k=>localStorage.getItem(k),K);
  await page.locator('#exploreDestination').fill('Jaipur');await page.locator('form[data-submit=searchExploreDestination] button').click();
  assert.equal(await page.getByText('Practical checks for this trip',{exact:true}).count(),0);assert.equal(await page.evaluate(k=>localStorage.getItem(k),K),before);
  for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Overflow at '+width);}
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);console.log('PR-014D browser passed: dietary suitability reminders, city isolation, unchanged saved records, viewport and no unexpected requests.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
