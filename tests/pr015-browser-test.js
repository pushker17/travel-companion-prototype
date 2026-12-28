/* Local real-browser acceptance only. Never seed fixtures into production. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const base=process.env.BASE_URL||'http://127.0.0.1:8765/',K='travelCompanion.pr004.v1';
 if(!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(base))throw Error('Local server only.');
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[],network=[],policy=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('data:'))network.push(r.url())});
  await page.exposeFunction('reportPolicy',m=>policy.push(m));await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>window.reportPolicy(e.violatedDirective)));
  await page.goto(base);
  // Use the browser local date and a consistent synthetic clock, before the target activity.
  const today=await page.evaluate(()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')});
  await page.clock.install({time:new Date(today+'T09:00:00')});
  const raw=JSON.stringify({schemaVersion:1,trip:{id:'qa-trip',name:'QA trip',destination:'Goa',startDate:today,endDate:today,dna:{buffer:'30',visit:'60',daily:'360'}},activities:[{id:'target',title:'QA visit',dayDate:today,startTime:'10:00',durationMinutes:60,status:'Planned'}],priorities:[{id:'priority-qa',title:'PRIVATE QA PRIORITY',category:'personal',dueDate:today,dueTime:'10:45',recurrence:'once',importance:'normal',travelRelevant:true,notes:'PRIVATE QA NOTE',archived:false}],issues:[{id:'qa-issue',tripId:'qa-trip',category:'Transport delay',status:'Unresolved',notes:'PRIVATE QA ISSUE'}]});
  await page.evaluate(({k,v})=>localStorage.setItem(k,v),{k:K,v:raw});await page.reload();await page.locator('[data-action=entryRecover]').click();
  const main=page.locator('#content'),read=()=>page.evaluate(k=>localStorage.getItem(k),K),btn=n=>main.getByRole('button',{name:n,exact:true});
  assert.match(await main.innerText(),/Companion check-in/);assert.doesNotMatch(await main.innerText(),/PRIVATE QA/);
  await page.locator('#sideNav [data-page=today]').click();
  await main.getByText('Has something changed? Compare Plan B',{exact:true}).click();await btn('Running 30 min late').click();
  assert.equal(await page.locator('#planBReason').inputValue(),'delay30');assert.match(await main.innerText(),/Possible priority overlap/);assert.doesNotMatch(await main.innerText(),/PRIVATE QA/);assert.equal(await read(),raw);
  const move=main.getByRole('button',{name:'Review move',exact:true});
  page.once('dialog',d=>d.dismiss());await move.click();assert.equal(await read(),raw);
  page.once('dialog',d=>d.accept());await move.click();const changed=JSON.parse(await read());assert.equal(changed.activities[0].startTime,'10:30');assert.deepEqual(changed.priorities,JSON.parse(raw).priorities);
  await page.locator('#sideNav [data-page=help]').click();assert.match(await main.innerText(),/Companion check-in/);await btn('Check trip priorities').click();assert.match(await main.locator('#assistantMessages').innerText(),/1 during/);
  for(const width of [320,390,768,1280]){
   await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Ask Companion width '+width);
  }
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);assert.deepEqual(policy,[]);console.log('PR-015 browser acceptance passed.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
