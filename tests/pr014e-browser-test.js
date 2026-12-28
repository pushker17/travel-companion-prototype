/* Real browser acceptance for PR-014E. Local static server and synthetic records only. */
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
  await page.locator('[data-action=entryGuest]').click();
  await page.evaluate(k=>{
   const day=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
   const mk=(id,n,time,area)=>({id,title:id==='a1'?'<img src=x onerror=alert(1)>':id,category:'food',status:'Planned',dayDate:day(n),startTime:time,durationMinutes:60,experience:{destination:'Pune',placeName:id,area}});
   localStorage.setItem(k,JSON.stringify({schemaVersion:1,trip:{id:'synthetic',name:'Synthetic Pune',destination:'Pune',startDate:day(1),endDate:day(2),dna:{buffer:'30',daily:'480'}},activities:[mk('a1',1,'10:00','Baner'),mk('b1',1,'14:00','Viman Nagar'),mk('a2',2,'10:00','Baner'),mk('b2',2,'14:00','Viman Nagar'),{id:'fixed',title:'Fixed appointment',category:'food',status:'Planned',dayDate:day(1),startTime:'12:00',durationMinutes:60}],savedPlaces:[],issues:[],retrospectives:[],memories:[],feedback:[],tripArchive:[],onboardingComplete:true}));
  },K);
  await page.reload();await page.locator('[data-action=entryRecover]').click();await page.locator('#mobileNav [data-page=trip]').click();
  await page.getByRole('button',{name:'All days',exact:true}).click();await page.getByRole('button',{name:'Optimise itinerary',exact:true}).click();
  const read=()=>page.evaluate(k=>localStorage.getItem(k),K),raw=await read();
  for(const id of ['a1','b1','a2','b2'])await page.locator('input[name=itineraryFlexible][value='+id+']').check();
  const preview=()=>page.getByRole('button',{name:'Compare suggested itinerary',exact:true}).click();
  const apply=()=>page.getByRole('button',{name:'Apply suggested itinerary',exact:true}).click();
  await preview();await page.getByRole('heading',{name:'Review suggested changes'}).waitFor();assert.equal(await read(),raw);assert.equal(await page.locator('#content img').count(),0);
  assert.match(await page.locator('#itineraryResult').innerText(),/4 → 2/);await apply();assert.equal(await read(),raw);
  await page.getByRole('button',{name:'Cancel comparison',exact:true}).click();assert.equal(await read(),raw);
  await preview();await page.locator('#itineraryEnd').fill('18:00');await apply();assert.match(await page.locator('#itineraryResult').innerText(),/Compare again/);assert.equal(await read(),raw);
  await page.locator('#itineraryEnd').fill('19:00');await preview();
  for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Overflow at '+width);}
  accept=true;await apply();await page.getByText(/Suggested itinerary applied/).waitFor();
  const after=JSON.parse(await read()),before=JSON.parse(raw);assert.equal(after.activities.length,before.activities.length);
  assert.deepEqual(after.activities.find(a=>a.id==='fixed'),before.activities.find(a=>a.id==='fixed'));
  for(const a of after.activities){const b=before.activities.find(x=>x.id===a.id);assert.deepEqual(a.experience,b.experience);}
  await page.reload();await page.locator('[data-action=entryRecover]').click();assert.equal(await read(),JSON.stringify(after));
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);assert.deepEqual(policy,[]);console.log('PR-014E browser passed: safe locality grouping, preview/cancel/stale rejection, user confirmation, fixed records, recovery, responsive layout and no unexpected requests.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
