/* Browser acceptance with SIMULATED Supabase transport, not real provider validation.
   Start python3 -m http.server 8765 from repository root.
   Requires Playwright + a working Chromium. Never use actual account credentials. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync(__dirname+'/../index.html','utf8'),origin='https://abcdefghijklmnopqrst.supabase.co',base=process.env.BASE_URL||'http://127.0.0.1:8765/';
async function continueGuest(page){
 const saved=page.locator('[data-action=entryRecover]');
 if(await saved.isVisible())await saved.click();else await page.locator('[data-action=entryGuest]').click();
 await page.locator('html[data-entry-mode=no]').waitFor();
}
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],violations=[];
  let acceptDialogs=true;page.on('dialog',d=>acceptDialogs?d.accept():d.dismiss());page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.text().includes('blocked an unexpected view'))errors.push(m.text());});
  await page.exposeFunction('reportPolicyViolation',m=>violations.push(m));await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>window.reportPolicyViolation(e.violatedDirective)));
  const K='travelCompanion.pr004.v1',cfg={url:origin,publishableKey:'sb_publishable_browser_test_key',allowNewAccounts:false};
  let row=null;
  await page.route(base,route=>route.fulfill({contentType:'text/html',body:src.replace("connect-src 'none';",'connect-src '+origin+';')}));
  await page.route('**/js/account-config.js?v=014a',route=>route.fulfill({contentType:'application/javascript',body:'const TC_ACCOUNT_CONFIG='+JSON.stringify(cfg)+';'}));
  await page.route(origin+'/**',async route=>{
   const req=route.request(),path=req.url().slice(origin.length),body=req.postDataJSON()||{},headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'apikey, authorization, content-type'};
   if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers});return;}
   let status=200,data={};
   if(path==='/auth/v1/verify')data={access_token:'test-access-token',refresh_token:'test-refresh-token',expires_in:3600,user:{id:'11111111-1111-4111-8111-111111111111',email:'pilot@example.test'}};
   else if(path.startsWith('/rest/v1/tc_workspaces'))data=row?[row]:[];
   else if(path==='/rest/v1/rpc/tc_write_workspace'){if(body.p_expected_revision!==(row?.revision||0)){status=409;data={message:'TC_REVISION_CONFLICT'};}else {row={revision:(row?.revision||0)+1,data:body.p_data,history_consent:body.p_history_consent,updated_at:new Date().toISOString()};data={revision:row.revision,updated_at:row.updated_at};}}
   await route.fulfill({status,headers,contentType:'application/json',body:JSON.stringify(data)});
  });
  const nav=async p=>{
   const extra=['review','memory','feedback','privacy','account','journeys'].includes(p),mobile=page.viewportSize().width<=720;
   if(extra&&mobile){await page.locator('#moreButton').click();await page.locator('#mobileMore [data-page="'+p+'"]').click();}
   else if(mobile)await page.locator('#mobileNav [data-page="'+p+'"]').click();
   else{if(extra&&!await page.locator('#desktopMore').evaluate(e=>e.open))await page.locator('#desktopMore summary').click();await page.locator('#sideNav [data-page="'+p+'"]').click();}
   assert.doesNotMatch(await page.locator('#content').innerText(),/could not be displayed safely/);
  };
  await page.goto(base);
  const landing=page.locator('#content');
  await page.getByRole('heading',{name:'Your journey starts here.'}).waitFor();
  assert.equal(await page.locator('.mobilebar').isVisible(),false);
  await continueGuest(page);await page.getByRole('heading',{name:'Welcome, traveller!'}).waitFor();
  assert.equal(await page.locator('.mobilebar').isVisible(),true);
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),K),null);
  if(await page.locator('.home-plan > details:not([open])').count())await page.locator('.home-plan > details > summary').click();await page.locator('[data-action=chooseIntent][data-arg=plan]').click();await page.locator('#tripName').waitFor({state:'visible'});
  const sample={schemaVersion:1,trip:{id:'test-guest',name:'Guest sample trip',destination:'Goa'},activities:[],savedPlaces:[],issues:[],retrospectives:[],memories:[],feedback:[],tripArchive:[{trip:{id:'old-trip',name:'Earlier trip',destination:'Goa',startDate:'2020-01-01',endDate:'2020-01-02'},activities:[]}]};
  await page.evaluate(([k,value])=>localStorage.setItem(k,JSON.stringify(value)),[K,sample]);await page.reload();await page.getByRole('heading',{name:'Your journey starts here.'}).waitFor();
  assert.doesNotMatch(await landing.innerText(),/Guest sample trip|Earlier trip/);
  await page.locator('[data-action=entryGuest]').click();
  assert.match(await landing.innerText(),/No trips planned yet/);
  assert.doesNotMatch(await landing.innerText(),/Guest sample trip|Earlier trip/);
  assert.match(await landing.innerText(),/Fresh guest · Temporary session/);
  const stored=await page.evaluate(k=>localStorage.getItem(k),K);
  if(await page.locator('.home-plan > details:not([open])').count())await page.locator('.home-plan > details > summary').click();await page.getByRole('button',{name:/Try a sample trip/}).click();
  assert.match(await landing.innerText(),/Sample Goa getaway/);
  await page.getByRole('button',{name:'Exit sample',exact:true}).click();
  assert.match(await landing.innerText(),/No trips planned yet/);
  for(const width of [320,390,768,1440]){
    await page.setViewportSize({width,height:850});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'fresh guest width '+width);
  }
  acceptDialogs=false;await page.getByRole('button',{name:'Recover saved guest trips',exact:true}).click();
  assert.match(await landing.innerText(),/No trips planned yet/);assert.equal(await page.evaluate(k=>localStorage.getItem(k),K),stored);
  acceptDialogs=true;await page.getByRole('button',{name:'Exit temporary session',exact:true}).click();
  assert.doesNotMatch(await landing.innerText(),/Guest sample trip|Earlier trip/);
  await page.getByRole('button',{name:'Recover saved guest trips',exact:true}).click();assert.match(await landing.innerText(),/Guest sample trip/);
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),K),stored);
  await page.locator('[data-action=selectJourneyCategory][data-arg=past]').click();
  await page.getByRole('button',{name:'View trip',exact:true}).click();assert.match(await landing.innerText(),/Earlier trip/);
  assert.equal(JSON.parse(await page.evaluate(k=>localStorage.getItem(k),K)).trip.name,'Guest sample trip');
  await nav('home');await page.getByRole('button',{name:'Return to welcome',exact:true}).click();
  await page.locator('[data-action=entryLogin]').click();await page.locator('#accountEmail').fill('pilot@example.test');await page.getByRole('button',{name:'Send sign-in code'}).click();
  await page.locator('#accountCode').fill('123456');await page.getByRole('button',{name:'Verify and sign in'}).click();await page.getByRole('heading',{name:'Welcome, traveller!'}).waitFor();await nav('account');await page.getByText('Signed in as',{exact:false}).waitFor();
  assert.equal(row,null,'sign-in must not upload guest data');
  await page.locator('#accountCopyButton').click();assert.equal(row,null);await page.locator('#accountSaveButton').click();
  await page.getByText('Saved to your account.',{exact:true}).first().waitFor();assert.equal(row.data.trip.name,'Guest sample trip');
  for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:850});
   for(const p of ['home','trip','explore','help','review','memory','feedback','privacy','account','journeys']){await nav(p);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,p+' at '+width);}
  }
  await page.locator('#accountEraseConfirm').fill('DELETE ACCOUNT DATA');await page.locator('#accountDeleteButton').click();await page.getByText('Account travel data removed from the active workspace.',{exact:false}).first().waitFor();assert.equal(row.data,null);
  await page.locator('#accountLogoutButton').click();await page.getByText('Signed out. Choose how you would like to continue.',{exact:true}).waitFor();
  assert.equal(JSON.parse(await page.evaluate(k=>localStorage.getItem(k),K)).trip.name,'Guest sample trip');
  assert.deepEqual(errors,[]);assert.deepEqual(violations,[]);
  console.log('PR-010A.1 browser acceptance passed with simulated provider.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
