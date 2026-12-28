/* Local candidate browser acceptance with synthetic saved data only.
   Requires Playwright + Chromium and a local static server. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const base=process.env.BASE_URL||'http://127.0.0.1:8765/',K='travelCompanion.pr004.v1';
 if(!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(base))throw Error('Use a local static server only.');
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],network=[],policy=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.text().includes('blocked an unexpected view'))errors.push(m.text())});
  page.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('data:'))network.push(r.url())});
  await page.exposeFunction('reportPolicy',m=>policy.push(m));await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>window.reportPolicy(e.violatedDirective)));page.on('dialog',d=>d.accept());
  const row=(id,title,dueDate,extra={})=>({id:'priority-'+id,title,category:'personal',dueDate,dueTime:'',recurrence:'once',importance:'normal',travelRelevant:true,notes:'Private synthetic note',archived:false,...extra});
  const original=JSON.stringify({schemaVersion:1,trip:{id:'synthetic',name:'Synthetic Goa',destination:'Goa',startDate:'2027-01-03',endDate:'2027-01-10'},activities:[{id:'visit',title:'Synthetic visit',status:'Planned',dayDate:'2027-01-07',startTime:'09:00',durationMinutes:90}],priorities:[
   row('before','Synthetic pre-trip','2027-01-02'),
   row('bill','Synthetic bill','2027-01-05',{category:'financial'}),
   row('family','<img src=x onerror=alert(1)>','2027-01-07',{category:'family',dueTime:'09:30'}),
   row('return','Synthetic return','2027-01-12'),
   row('private','Opted-out synthetic priority','2027-01-07',{travelRelevant:false}),
   row('done','Completed synthetic priority','2027-01-07',{occurrences:{completed:[{dueDate:'2027-01-07',dueTime:'',completedAt:'2027-01-07T09:00:00.000Z'}],snooze:null}})]});
  await page.goto(base);await page.evaluate(({k,v})=>localStorage.setItem(k,v),{k:K,v:original});await page.reload();await page.locator('[data-action=entryRecover]').click();
  const read=()=>page.evaluate(k=>localStorage.getItem(k),K),main=page.locator('#content'),btn=name=>page.getByRole('button',{name,exact:true});
  await btn('My trip').click();
  await main.getByText('Priorities around this trip · 4 occurrences',{exact:true}).click();
  await main.getByText('Before trip (1)',{exact:true}).click();await main.getByText('During trip (2)',{exact:true}).click();await main.getByText('After trip (1)',{exact:true}).click();
  for(const text of ['Synthetic pre-trip','Synthetic bill','<img src=x onerror=alert(1)>','Synthetic return'])assert.equal(await main.getByRole('heading',{name:text,exact:true,level:4}).isVisible(),true);
  assert.equal(await main.getByText('Possible time overlap with a planned activity:',{exact:false}).isVisible(),true);
  assert.doesNotMatch(await main.innerText(),/Opted-out synthetic priority|Completed synthetic priority|Private synthetic note/);
  assert.equal(await main.locator('img').count(),0);assert.equal(await read(),original);
  for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Overflow at '+width);}
  await main.getByRole('button',{name:'Manage in My Priorities',exact:true}).click();
  const bill=main.locator('article').filter({has:main.getByRole('heading',{name:'Synthetic bill',exact:true,level:3})});
  await bill.getByRole('button',{name:'Edit',exact:true}).click();await page.locator('#priorityTravel').click();await main.getByRole('button',{name:'Save priority',exact:true}).click();
  await btn('My trip').click();await main.getByText('Priorities around this trip · 3 occurrences',{exact:true}).click();
  assert.equal(await main.getByRole('heading',{name:'Synthetic bill',level:4,exact:true}).count(),0);
  await main.getByRole('button',{name:'Trip settings',exact:true}).click();
  await page.locator('#tripStartDate').fill('2027-01-11');await page.locator('#tripEndDate').fill('2027-01-15');await main.getByRole('button',{name:'Save trip preferences →',exact:true}).click();
  await main.getByText('Priorities around this trip · 3 occurrences',{exact:true}).click();await main.getByText('During trip (1)',{exact:true}).click();
  assert.equal(await main.getByRole('heading',{name:'Synthetic return',exact:true,level:4}).isVisible(),true);
  const changed=JSON.parse(await read());assert.deepEqual(changed.activities,JSON.parse(original).activities);
  const prior=JSON.parse(original).priorities;prior.find(p=>p.id==='priority-bill').travelRelevant=false;assert.deepEqual(changed.priorities,prior);
  assert.equal(Object.hasOwn(changed,'priorityTravel'),false);
  const beforeReload=await read();await page.reload();await page.locator('[data-action=entryGuest]').click();await btn('My trip').click();
  assert.equal(await main.getByText(/Priorities around this trip/).count(),0);assert.equal(await read(),beforeReload);
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);assert.deepEqual(policy,[]);
  console.log('PR-P03 browser passed: group boundaries, read-only view, opt-in, time overlap, escaped text, date recalculation, responsive widths and isolation.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
