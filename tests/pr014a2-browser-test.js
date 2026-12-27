/* Synthetic isolated Chromium acceptance. Serve root with python3 -m http.server 8765. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],policy=[],network=[];
 const base=process.env.BASE_URL||'http://127.0.0.1:8765/',K='travelCompanion.pr004.v1';
 let confirmDelete=true;
 page.on('dialog',d=>d.type()==='prompt'?d.accept(confirmDelete?'DELETE':'NO'):d.accept());
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.text().includes('blocked an unexpected view'))errors.push(m.text())});
 page.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('data:'))network.push(r.url())});
 await page.exposeFunction('reportPolicyViolation',m=>policy.push(m));await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>window.reportPolicyViolation(e.violatedDirective)));
 const heading=async name=>page.getByRole('heading',{name,exact:true}).first().waitFor();
 const button=async name=>page.getByRole('button',{name,exact:true}).click();
 const nav=async key=>{if(['journeys','review','memory','privacy'].includes(key)){await page.locator('#moreButton').click();await page.locator('#mobileMore [data-page='+key+']').click();}else await page.locator('#mobileNav [data-page='+key+']').click()};
 const data=()=>page.evaluate(k=>localStorage.getItem(k),K);
 const expandManage=()=>page.locator('details').filter({has:page.locator('summary',{hasText:'Manage journey'})}).locator(':scope > summary').click();
 async function search(value){await page.locator('#exploreDestination').fill(value);await page.locator('form[data-submit=searchExploreDestination] button').click();}
 await page.goto(base);await page.locator('[data-action=entryGuest]').click();await heading('Welcome, traveller!');
 await page.getByText('More sample journeys',{exact:true}).click();await button('Jaipur');await heading('Sample Jaipur journey');assert.equal(await data(),null);
 await button('Exit sample');await heading('Welcome, traveller!');
 await nav('trip');await button('Trip settings');await page.locator('#tripName').fill('Synthetic Udaipur');await page.locator('#tripDestination').fill('Udaipur');await page.locator('#tripStartDate').fill('2027-04-01');await page.locator('#tripEndDate').fill('2027-04-03');await button('Save trip preferences →');
 await nav('home');assert.equal(await page.locator('#content [data-action=enterSample],#content [data-action=chooseSample]').count(),0);
 const saved=await data();assert.equal(JSON.parse(saved).onboardingComplete,true);
 await nav('explore');await heading('Explore Udaipur');assert.equal(await page.locator('#content [data-action=selectExploreRegion][data-arg=goa]').count(),0);
 await search('Jaipur');await heading('Explore Jaipur');assert.ok(await page.locator('.guide-card').count()>0);assert.equal(await page.getByRole('button',{name:'Read guide for Candolim Beach'}).count(),0);
 await search('South Goa');await heading('Explore South Goa');assert.equal(await page.locator('.guide-card').count(),0);
 await search('Pune');await heading('Explore Pune');await button('Food');assert.equal(await page.locator('.guide-card').count(),0);assert.match(await page.locator('#content').innerText(),/General activity, not a specific venue/);
 await search('<img src=x onerror=alert(1)>');await heading('Explore <img src=x onerror=alert(1)>');assert.equal(await page.locator('#content img').count(),0);
 await button('My trip');await heading('Explore Udaipur');assert.equal(await data(),saved);
 for(const width of [320,360,390,768,1440]){await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Explore overflow at '+width)}
 await page.setViewportSize({width:390,height:844});
 await nav('trip');await expandManage();await button('Postpone trip');await heading('My journeys');assert.equal(JSON.parse(await data()).tripArchive[0].trip.lifecycle,'postponed');
 await button('View trip');await button('Resume trip');await heading('Synthetic Udaipur');assert.equal(JSON.parse(await data()).trip.destination,'Udaipur');assert.equal(JSON.parse(await data()).trip.lifecycle,undefined);
 await expandManage();await button('Complete trip');await heading('My journeys');assert.equal(JSON.parse(await data()).tripArchive[0].trip.lifecycle,'completed');await button('View trip');await expandManage();await button('Cancel trip');await heading('My journeys');assert.equal(JSON.parse(await data()).tripArchive[0].trip.lifecycle,'cancelled');
 for(const width of [320,360,390,768,1440]){await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Journey overflow at '+width)}
 await page.setViewportSize({width:390,height:844});
 await button('View trip');await expandManage();confirmDelete=false;await button('Delete trip');assert.equal(JSON.parse(await data()).tripArchive.length,1);confirmDelete=true;await button('Delete trip');await heading('My journeys');assert.equal(JSON.parse(await data()).tripArchive.length,0);
 const after=await data();await nav('home');await heading('Welcome back, traveller!');assert.equal(await page.locator('#content [data-action=enterSample],#content [data-action=chooseSample]').count(),0);
 await page.getByRole('button',{name:'Help and application tour'}).click();await button('Sample Lonavala');await heading('Sample Lonavala region journey');assert.equal(await data(),after);await button('Exit sample');
 await page.reload();await page.locator('[data-action=entryRecover]').click();await heading('Welcome back, traveller!');assert.equal(await data(),after);
 assert.deepEqual(errors,[]);assert.deepEqual(policy,[]);assert.deepEqual(network,[]);
 console.log('PR-014A.2 browser passed: onboarding, sample isolation, custom browse, escaping, responsive layout, lifecycle, typed deletion, recovery, CSP and network checks.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
