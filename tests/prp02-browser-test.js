/* Browser acceptance. Run against a local static server only, with synthetic data.
   Requires Playwright and Chromium. No live site or personal records. */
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
  page.on('dialog',d=>d.accept());
  const row={id:'priority-bill',title:'Synthetic bill',category:'financial',dueDate:'2024-01-31',dueTime:'09:30',recurrence:'monthly',importance:'high',travelRelevant:true,notes:'Generic',archived:false};
  const original=JSON.stringify({schemaVersion:1,trip:{id:'synthetic',name:'Synthetic trip',destination:'Pune'},activities:[{id:'a1',title:'Synthetic visit',status:'Planned'}],priorities:[row]});
  await page.goto(base);await page.evaluate(({k,v})=>localStorage.setItem(k,v),{k:K,v:original});await page.reload();
  const open=async()=>{await page.locator('[data-action=entryRecover]').click();await page.locator('#content [data-arg=priorities]').click();await page.getByRole('heading',{name:'My Priorities',exact:true}).waitFor();};
  const read=()=>page.evaluate(k=>localStorage.getItem(k),K);
  const expand=async()=>{const d=page.locator('.ux-priority-row > details').filter({visible:true}).first();if(!await d.evaluate(el=>el.open))await d.locator(':scope > summary').click();};
  const click=async(name)=>{if(['Archive','Restore','Delete'].includes(name))await expand();return page.getByRole('button',{name,exact:true}).click();};
  await open();assert.equal(await read(),original);
  await expand();await page.getByText('Snooze occurrence',{exact:true}).click();
  await page.locator('#prioritySnoozeDate-priority-bill').fill('2098-01-01');
  await page.locator('#prioritySnoozeTime-priority-bill').fill('09:00');await click('Save snooze');
  await page.getByText('Snoozed',{exact:true}).waitFor();
  const saved=JSON.parse(await read());assert.equal(saved.priorities[0].dueDate,row.dueDate);assert.equal(saved.priorities[0].occurrences.snooze.date,'2098-01-01');
  await expand();await page.getByText('Snooze occurrence',{exact:true}).click();await click('Clear snooze');
  await page.getByText('Snooze cleared.',{exact:true}).waitFor();
  await click('Mark complete');await page.getByText('Occurrence completed. Next scheduled occurrence: 2024-02-29.',{exact:true}).waitFor();
  await click('Mark complete');await page.getByText('Occurrence completed. Next scheduled occurrence: 2024-03-31.',{exact:true}).waitFor();
  await expand();await page.getByText('Completion history (2)',{exact:true}).click();
  assert.equal(await page.getByText('2024-02-29 · 09:30',{exact:true}).isVisible(),true);
  for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Overflow at '+width);}
  const before=JSON.parse(await read());await click('Edit');await page.locator('#priorityTitle').fill('Revised synthetic bill');await click('Save priority');
  assert.deepEqual(JSON.parse(await read()).priorities[0].occurrences,before.priorities[0].occurrences);
  await click('Archive');await page.getByText('Archived priorities (1)',{exact:true}).click();assert.equal(await page.getByRole('button',{name:'Mark complete',exact:true}).count(),0);await click('Restore');
  const reloadRaw=await read();await page.reload();await open();assert.equal(await read(),reloadRaw);await expand();assert.equal(await page.getByText('Completion history (2)',{exact:true}).isVisible(),true);
  assert.deepEqual(JSON.parse(reloadRaw).activities,JSON.parse(original).activities);
  assert.equal(JSON.parse(reloadRaw).trip.name,'Synthetic trip');
  await click('Delete');assert.equal(JSON.parse(await read()).priorities.length,0);
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);assert.deepEqual(policy,[]);
  console.log('PR-P02 browser passed: legacy recovery, completion/snooze/history, responsive layouts, reload, archive and isolation.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
