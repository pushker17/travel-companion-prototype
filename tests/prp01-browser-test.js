/* Real browser acceptance for My Priorities. Local server, synthetic records only.
   Requires Playwright + Chromium. BASE_URL must be a local development server. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const base=process.env.BASE_URL||'http://127.0.0.1:8765/',K='travelCompanion.pr004.v1';
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],network=[],policy=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.text().includes('blocked an unexpected view'))errors.push(m.text())});
  page.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('data:'))network.push(r.url())});
  await page.exposeFunction('reportPolicy',m=>policy.push(m));await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>window.reportPolicy(e.violatedDirective)));
  let accept=false;page.on('dialog',d=>accept?d.accept():d.dismiss());
  await page.goto(base);
  const original=JSON.stringify({schemaVersion:1,trip:{id:'synthetic',name:'Synthetic trip',destination:'Pune',startDate:'2027-01-10',endDate:'2027-01-12'},activities:[{id:'a1',title:'Synthetic visit',status:'Planned',dayDate:'2027-01-10',startTime:'10:00',category:'food',durationMinutes:60}],savedPlaces:[],issues:[],retrospectives:[],memories:[],feedback:[],tripArchive:[]});
  await page.evaluate(({k,v})=>localStorage.setItem(k,v),{k:K,v:original});await page.reload();await page.locator('[data-action=entryRecover]').click();
  await page.locator('#content [data-arg=priorities]').click();
  await page.getByRole('heading',{name:'My Priorities',exact:true}).waitFor();
  await page.getByRole('button',{name:'+ Add priority',exact:true}).click();
  await page.locator('#priorityTitle').fill('<img src=x onerror=alert(1)>');
  await page.locator('#priorityCategory').selectOption('financial');
  await page.locator('#priorityDate').fill('2027-01-05');await page.locator('#priorityTime').fill('10:30');
  await page.locator('#priorityRecurrence').selectOption('monthly');await page.getByText('Optional details: importance, travel relevance and notes',{exact:true}).click();await page.locator('#priorityImportance').selectOption('high');
  assert.equal(await page.locator('#priorityTravel').isChecked(),false);await page.locator('#priorityTravel').check();
  await page.locator('#priorityNotes').fill('Synthetic note');
  await page.getByRole('button',{name:'Save priority',exact:true}).click();await page.getByText('Priority added.',{exact:true}).waitFor();
  const read=()=>page.evaluate(k=>localStorage.getItem(k),K);
  const saved=JSON.parse(await read());assert.equal(saved.priorities.length,1);assert.equal(saved.priorities[0].recurrence,'monthly');
  assert.deepEqual(saved.activities,JSON.parse(original).activities);assert.equal(saved.trip.name,'Synthetic trip');
  assert.equal(await page.locator('#content img').count(),0);
  for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Overflow at '+width);}
  await page.getByRole('button',{name:'Edit',exact:true}).click();await page.locator('#priorityTitle').fill('Synthetic revised bill');
  await page.getByRole('button',{name:'Save priority',exact:true}).click();await page.getByText('Priority updated.',{exact:true}).waitFor();
  await page.locator('.ux-priority-row > details > summary').filter({visible:true}).first().click();await page.getByRole('button',{name:'Archive',exact:true}).click();await page.getByText('Archived priorities (1)',{exact:true}).click();
  await page.locator('.ux-priority-row > details > summary').filter({visible:true}).first().click();await page.getByRole('button',{name:'Restore',exact:true}).click();await page.getByText('Priority restored.',{exact:true}).waitFor();
  await page.locator('.ux-priority-row > details > summary').filter({visible:true}).first().click();await page.getByRole('button',{name:'Delete',exact:true}).click();assert.equal(JSON.parse(await read()).priorities.length,1);
  const beforeReload=await read();await page.reload();await page.locator('[data-action=entryGuest]').click();await page.locator('#content [data-arg=priorities]').click();
  await page.getByText('No active priorities yet.',{exact:false}).waitFor();assert.equal(await read(),beforeReload);
  await page.reload();await page.locator('[data-action=entryRecover]').click();await page.locator('#content [data-arg=priorities]').click();
  await page.getByRole('heading',{name:'Synthetic revised bill',exact:true,level:3}).waitFor();accept=true;await page.locator('.ux-priority-row > details > summary').filter({visible:true}).first().click();await page.getByRole('button',{name:'Delete',exact:true}).click();await page.getByText('Priority deleted.',{exact:true}).waitFor();
  assert.equal(JSON.parse(await read()).priorities.length,0);
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);assert.deepEqual(policy,[]);
  console.log('PR-P01 browser passed: CRUD, local persistence/recovery, isolation, escape, responsiveness and no unexpected requests.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
