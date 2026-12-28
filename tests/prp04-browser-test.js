/* Local candidate browser acceptance with disposable synthetic data only.
   Requires Playwright + Chromium and local static server. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const base=process.env.BASE_URL||'http://127.0.0.1:8765/',K='travelCompanion.pr004.v1';
 if(!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(base))throw Error('Use a local static server only.');
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],network=[],policy=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('data:'))network.push(r.url())});
  await page.exposeFunction('reportPolicy',m=>policy.push(m));await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>window.reportPolicy(e.violatedDirective)));page.on('dialog',d=>d.accept());
  await page.goto(base);
  const [yesterday,today,tomorrow]=await page.evaluate(()=>[-1,0,1].map(offset=>{const d=new Date();d.setDate(d.getDate()+offset);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}));
  const row=(id,title,dueDate,extra={})=>({id:'priority-'+id,title,category:'personal',dueDate,dueTime:'',recurrence:'once',importance:'normal',travelRelevant:false,notes:'DO NOT SHOW PRIVATE NOTE',archived:false,...extra});
  const data={schemaVersion:1,trip:{id:'synthetic',name:'My new trip',destination:'',startDate:'',endDate:''},activities:[],priorities:[row('overdue','Synthetic overdue',yesterday),row('daily','Synthetic daily',yesterday,{recurrence:'daily'}),row('bill','Synthetic bill',today),row('escaped','<img src=x onerror=alert(1)>',today),row('future','Synthetic future',tomorrow)]};
  const raw=JSON.stringify(data);await page.evaluate(({k,v})=>localStorage.setItem(k,v),{k:K,v:raw});await page.reload();await page.locator('[data-action=entryRecover]').click();
  const read=()=>page.evaluate(k=>localStorage.getItem(k),K),panel=page.locator('.today-priorities'),action=(name,id)=>panel.locator('[data-action="'+name+'"]'+(id?'[data-arg="priority-'+id+'"]':''));
  const enterToday=()=>page.locator('#content').getByRole('button',{name:'Today’s priorities',exact:true}).click();
  await enterToday();await panel.getByText('Personal priorities today',{exact:true}).waitFor();
  assert.match(await page.locator('#content').innerText(),/No current trip day/);assert.doesNotMatch(await panel.innerText(),/Synthetic future|DO NOT SHOW PRIVATE NOTE/);
  assert.equal(await panel.locator('img').count(),0);assert.match(await panel.innerText(),/<img src=x onerror=alert\(1\)>/);assert.equal(await read(),raw);
  await action('priorityTodayDismiss','overdue').click();assert.equal(await action('priorityComplete','overdue').count(),0);assert.equal(await read(),raw);
  await action('priorityTodayRestore').click();assert.equal(await action('priorityComplete','overdue').count(),1);assert.equal(await read(),raw);
  await action('priorityTodayDismiss','overdue').click();await page.reload();await page.locator('[data-action=entryRecover]').click();await enterToday();assert.equal(await action('priorityComplete','overdue').count(),1);
  await action('priorityComplete','daily').click();assert.equal(await action('priorityComplete','daily').getAttribute('data-arg2'),today);
  await action('priorityComplete','overdue').click();assert.equal(await action('priorityComplete','overdue').count(),0);
  const bill=panel.locator('article').filter({hasText:'Synthetic bill'});
  await bill.locator('summary').click();await bill.locator('input[type=date]').fill(tomorrow);await bill.locator('input[type=time]').fill('09:00');await action('prioritySnooze','bill').click();assert.equal(await action('priorityComplete','bill').count(),0);
  assert.match(await panel.innerText(),/1 due reminder\(s\) snoozed/);
  const saved=JSON.parse(await read());assert.equal(saved.priorities.find(x=>x.id==='priority-overdue').occurrences.completed.length,1);
  assert.equal(saved.priorities.find(x=>x.id==='priority-bill').occurrences.snooze.date,tomorrow);assert.equal(saved.activities.length,0);assert.equal(saved.trip.destination,'');
  for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow at '+width);}
  const active={...saved,trip:{...saved.trip,name:'Synthetic Goa',destination:'Goa',startDate:yesterday,endDate:tomorrow},activities:[{id:'visit',title:'Synthetic activity',status:'Planned',dayDate:today,startTime:'12:00',durationMinutes:60}]};
  await page.evaluate(({k,v})=>localStorage.setItem(k,v),{k:K,v:JSON.stringify(active)});await page.reload();await page.locator('[data-action=entryRecover]').click();await enterToday();assert.match(await page.locator('#content').innerText(),/0 of 1 activity done today/);await panel.waitFor();assert.match(await page.locator('#content').innerText(),/Before you head out/);
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);assert.deepEqual(policy,[]);
  console.log('PR-P04 browser passed: local reminders, genuine controls, reload, snooze/completion, trip Today, responsive layout, policy and network.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
