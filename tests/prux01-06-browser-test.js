/* Real-browser acceptance for the combined candidate; synthetic local data only.
   Serve the candidate at localhost, never write these fixtures to production. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const base=process.env.BASE_URL||'http://127.0.0.1:8765/',K='travelCompanion.pr004.v1';
 if(!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(base))throw Error('Local server only.');
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[],network=[],policy=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('data:'))network.push(r.url())});page.on('dialog',d=>d.accept());
  await page.exposeFunction('reportPolicy',m=>policy.push(m));await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>window.reportPolicy(e.violatedDirective)));
  await page.goto(base);const [yesterday,today,tomorrow]=await page.evaluate(()=>[-1,0,1].map(offset=>{const d=new Date();d.setDate(d.getDate()+offset);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}));
  const row=(id,title,dueDate,more={})=>({id:'priority-'+id,title,category:'personal',dueDate,dueTime:'',recurrence:'once',importance:'normal',travelRelevant:false,notes:'PRIVATE QA',archived:false,...more});
  const raw=JSON.stringify({schemaVersion:1,trip:{id:'qa-trip',name:'QA Goa',destination:'Goa',startDate:yesterday,endDate:tomorrow},activities:[{id:'am',title:'QA morning',status:'Planned',dayDate:today,startTime:'09:00',durationMinutes:60},{id:'pm',title:'QA afternoon',status:'Completed',dayDate:today,startTime:'15:00',durationMinutes:60}],priorities:[row('overdue','QA overdue',yesterday),row('bill','QA bill',today,{dueTime:'12:00',recurrence:'monthly'}),row('escape','<img src=x onerror=alert(1)>',today),row('future','QA future',tomorrow)]});
  await page.evaluate(({k,v})=>localStorage.setItem(k,v),{k:K,v:raw});await page.reload();await page.locator('[data-action=entryRecover]').click();
  const main=page.locator('#content'),read=()=>page.evaluate(k=>localStorage.getItem(k),K),btn=(name)=>main.getByRole('button',{name,exact:true});
  assert.match(await main.innerText(),/Your commitments at a glance/);assert.doesNotMatch(await main.innerText(),/QA overdue|PRIVATE QA/);
  await btn('Today’s priorities').click();const agenda=page.locator('.ux-agenda'),bill=agenda.locator('article').filter({hasText:'QA bill'});
  assert.match(await agenda.innerText(),/Daily agenda/);assert.equal(await agenda.locator('img').count(),0);
  const agendaText=await agenda.innerText();assert.ok(agendaText.indexOf('QA overdue')<agendaText.indexOf('QA morning'));assert.ok(agendaText.indexOf('QA morning')<agendaText.indexOf('QA bill'));assert.ok(agendaText.indexOf('QA bill')<agendaText.indexOf('QA afternoon'));assert.doesNotMatch(agendaText,/QA future|PRIVATE QA/);
  await btn('Personal').click();assert.doesNotMatch(await main.innerText(),/QA morning/);await btn('Travel').click();assert.doesNotMatch(await main.innerText(),/QA bill/);await btn('All').click();assert.equal(await read(),raw);
  await bill.getByText('Snooze occurrence',{exact:true}).click();await bill.locator('input[type=date]').fill(tomorrow);await bill.locator('input[type=time]').fill('09:00');await bill.getByRole('button',{name:'Save snooze'}).click();
  assert.match(await agenda.innerText(),/Occurrence snoozed/);await btn('Manage in My Priorities').click();
  const managed=main.locator('.ux-priority-row').filter({hasText:'QA bill'});
  await managed.locator(':scope > details > summary').click();await managed.getByText('Snooze occurrence',{exact:true}).click();await managed.getByRole('button',{name:'Clear snooze'}).click();
  await btn('Today’s priorities').click();assert.doesNotMatch(await agenda.innerText(),/Occurrence snoozed/);assert.match(await agenda.innerText(),/QA bill/);
  await btn('Manage in My Priorities').click();await btn('+ Add priority').click();
  assert.equal(await page.locator('#priorityNotes').isVisible(),false);await main.getByText('Optional details: importance, travel relevance and notes',{exact:true}).click();assert.equal(await page.locator('#priorityNotes').isVisible(),true);await btn('Cancel').click();
  const nav=async(p)=>{if(page.viewportSize().width<=720){const direct=page.locator('#mobileNav [data-page="'+p+'"]');if(await direct.count())await direct.click();else {await page.locator('#moreButton').click();await page.locator('#mobileMore [data-page="'+p+'"]').click();}}else{const link=page.locator('#sideNav [data-page="'+p+'"]');if(!await link.isVisible())await page.locator('#desktopMore > summary').click();await link.click();}};
  await nav('trip');assert.match(await main.innerText(),/Planning warnings/);
  await nav('explore');await main.getByText('More activity filters',{exact:true}).click();await btn('Nature').click();assert.equal(await btn('Nature').getAttribute('aria-pressed'),'true');
  await nav('review');await page.locator('#retroTrip').selectOption('qa-trip');await page.locator('#retroRating').selectOption('5');await btn('Quick review · one page').click();assert.equal(await page.locator('#wentWell').isVisible(),true);await page.locator('#wentWell').fill('QA enjoyed the trip');await btn('Guided review').click();await btn('Quick review · one page').click();assert.equal(await page.locator('#wentWell').inputValue(),'QA enjoyed the trip');await btn('Save trip review').click();
  assert.equal(JSON.parse(await read()).retrospectives.length,1);
  for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:844});for(const p of ['home','today','trip','explore','priorities','review']){await nav(p);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),p+' overflow at '+width);}}
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);assert.deepEqual(policy,[]);console.log('UX browser passed: glance, agenda filters, snooze message, disclosure, quick review, navigation, responsive widths and no policy or network errors.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
