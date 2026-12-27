/* Synthetic staging UI test; requires Playwright and a working Chromium.
   The mocked broker does not use a live provider or actual personal records. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const base=process.env.BASE_URL||'http://127.0.0.1:8765/',broker='https://broker.example.test',code='synthetic_invite_test_only_1234567890';
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.text().includes('blocked an unexpected view'))errors.push(m.text())});
  const html=fs.readFileSync(__dirname+'/../index.html','utf8').replace('data-discovery-origin=""','data-discovery-origin="'+broker+'"').replace("connect-src 'none';",'connect-src '+broker+';');
  await page.route(base,route=>route.fulfill({contentType:'text/html',body:html}));
  await page.route(broker+'/**',route=>{
   const req=route.request(),headers={'Access-Control-Allow-Origin':new URL(base).origin,'Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'POST,OPTIONS'};
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
   requests.push(req.postDataJSON());const op=req.postDataJSON().op;
   const items=op==='regions'?[{id:'test_region',name:'Synthetic Pune',address:'',status:'UNKNOWN'}]:[{id:'test_venue',name:'<img src=x onerror=alert(1)>',address:'Synthetic address',status:'OPERATIONAL'}];
   return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify({provider:'Google Maps',checkedAt:'2026-12-27T00:00:00Z',items})});
  });
  page.on('dialog',d=>d.accept());
  await page.goto(base);await page.locator('[data-action=entryGuest]').click();await page.locator('#mobileNav [data-page=explore]').click();
  await page.locator('#exploreDestination').fill('Pune');await page.locator('form[data-submit=searchExploreDestination] button').click();
  await page.getByText('Live destination discovery',{exact:true}).click();await page.locator('#discoveryInvite').fill(code);
  await page.getByRole('button',{name:'Find city or area',exact:true}).click();await page.getByRole('button',{name:'Synthetic Pune',exact:true}).click();
  await page.getByRole('button',{name:'Find matching places',exact:true}).click();await page.getByText('<img src=x onerror=alert(1)>',{exact:true}).waitFor();assert.equal(await page.locator('#discoveryPanel img').count(),0);
  assert.equal(await page.evaluate(()=>localStorage.getItem('travelCompanion.pr004.v1')),null);assert.ok(requests.every(x=>!JSON.stringify(x).includes(code)));
  for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'overflow '+width);}
  await page.setViewportSize({width:390,height:844});await page.locator('#mobileNav [data-page=home]').click();await page.locator('#mobileNav [data-page=explore]').click();await page.getByText('Live destination discovery',{exact:true}).click();assert.equal(await page.locator('#discoveryInvite').inputValue(),'');assert.deepEqual(errors,[]);
  console.log('PR-014B browser: synthetic live discovery, escaping, no storage writes, transient session and responsive layout passed.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
