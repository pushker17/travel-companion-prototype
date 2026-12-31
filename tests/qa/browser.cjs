/* Real-browser workflows: never use a production origin or a persistent profile. */
'use strict';
const assert=require('node:assert/strict');
const K='travelCompanion.pr004.v1',cases=[],test=(id,kind,area,title,fn)=>cases.push({id,kind,area,title,fn});
const fixture=()=>({schemaVersion:1,trip:{id:'qa-trip',name:'QA Goa',destination:'Goa',startDate:'2027-01-10',endDate:'2027-01-12'},activities:[{id:'qa-hotel',title:'Hotel check-in',category:'activity',status:'Planned',dayDate:'2027-01-10',startTime:'10:00',durationMinutes:60}],priorities:[{id:'priority-qa',title:'QA family call',category:'family',dueDate:'2027-01-11',dueTime:'09:00',recurrence:'monthly',importance:'normal',travelRelevant:true,notes:'QA private note',archived:false}],savedPlaces:[{id:'qa-saved',name:'QA saved place'}],issues:[],retrospectives:[],memories:[],feedback:[],tripArchive:[]});
function helpers(page){const main=page.locator('#content'),btn=name=>main.getByRole('button',{name,exact:true}),act=(action,arg)=>main.locator('[data-action="'+action+'"]'+(arg===undefined?'':'[data-arg="'+arg+'"]')).first(),raw=()=>page.evaluate(k=>localStorage.getItem(k),K),saved=async()=>JSON.parse(await raw()),fill=async o=>{for(const [id,v] of Object.entries(o))await page.locator('#'+id).fill(v)},sel=async o=>{for(const [id,v] of Object.entries(o))await page.locator('#'+id).selectOption(v)},txt=()=>main.innerText();let nextDialog=null;const unexpected=[];
 page.on('dialog',async d=>{const ex=nextDialog;nextDialog=null;if(!ex||d.type()!==ex.type||!ex.pattern.test(d.message())){unexpected.push(d.type()+': '+d.message());await d.dismiss();return}if(ex.accept)await d.accept();else await d.dismiss()});
 const dialog=async(type,pattern,accept,fn)=>{assert.equal(nextDialog,null);nextDialog={type,pattern,accept};await fn();assert.equal(nextDialog,null,'expected dialog was not displayed');};
 const nav=async p=>{if(page.viewportSize().width<=720){const direct=page.locator('#mobileNav [data-page="'+p+'"]');if(await direct.count())await direct.click();else{await page.locator('#moreButton').click();await page.locator('#mobileMore [data-page="'+p+'"]').click()}}else{const link=page.locator('#sideNav [data-page="'+p+'"]');if(!await link.isVisible())await page.locator('#desktopMore > summary').click();await link.click()}};
 const seed=async(v=fixture())=>{const data=typeof v==='string'?v:JSON.stringify(v);await page.evaluate(({k,data})=>localStorage.setItem(k,data),{k:K,data});await page.reload();await act('entryRecover').click();return data};
 const sample=async()=>{await act('entryGuest').click();await main.locator('.home-plan > details > summary').click();await main.getByRole('button',{name:/Try a sample trip/}).click();assert.match(await txt(),/Sample trip · practice mode/)};
 const openBudget=async()=>{await nav('trip');await act('budgetOpen').click()};
 const setupBudget=async(total='40000',reserve='2000')=>{await openBudget();await act('budgetSetup').click();await sel({budgetCurrency:'INR'});await fill({budgetTotal:total,budgetReserve:reserve})};
 const budget=async()=>{await setupBudget();await btn('Save').click();assert.equal((await saved()).trip.budgetPlan.total,4000000);const d=main.locator('.journey-budget-summary');assert.match(await d.innerText(),/40,000\.00/)};
 const openReady=async()=>{await nav('trip');await act('readyOpen').click()};
 const ready=async()=>{await openReady();await act('readyTemplates').click();assert.match(await txt(),/0 of 7 checked/);await act('readyToggle').click();assert.match(await txt(),/1 of 7 checked/)};
 const verify=()=>{assert.deepEqual(unexpected,[],'unexpected application dialogs');assert.equal(nextDialog,null)};
 return {page,main,btn,act,raw,saved,fill,sel,txt,dialog,nav,seed,sample,openBudget,setupBudget,budget,openReady,ready,verify};
}
test('E2E-001','positive','Guest / persistence','Explicit recovery in blank temporary session and preservation',async h=>{const raw=JSON.stringify(fixture());await h.page.evaluate(({k,raw})=>localStorage.setItem(k,raw),{k:K,raw});await h.page.reload();await h.act('entryGuest').click();assert.doesNotMatch(await h.txt(),/QA Goa/);await h.dialog('confirm',/Recover saved guest trips/i,true,()=>h.act('entryRecover').click());assert.match(await h.txt(),/QA Goa/);assert.equal(await h.raw(),raw)});
test('E2E-002','positive','Trip / itinerary','Save changed trip and create an activity through UI; verify storage after reload',async h=>{await h.seed();await h.nav('trip');await h.act('setTripView','settings').click();await h.fill({tripName:'QA updated Goa'});await h.act('savePlannerProfile').click();assert.equal((await h.saved()).trip.name,'QA updated Goa');await h.act('setTripView','day').click();await h.act('openManualForDay').click();await h.fill({newActivity:'QA lunch',newStartTime:'12:00',newDuration:'60'});await h.sel({newCategory:'food'});await h.act('addPlannedActivity').click();assert.ok((await h.saved()).activities.some(a=>a.title==='QA lunch'));await h.page.reload();await h.act('entryRecover').click();await h.nav('trip');assert.match(await h.txt(),/QA updated Goa/);assert.ok((await h.saved()).activities.some(a=>a.title==='QA lunch'))});
test('E2E-003','negative','Trip','Reverse dates are rejected with original storage preserved',async h=>{const raw=await h.seed();await h.nav('trip');await h.act('setTripView','settings').click();await h.fill({tripEndDate:'2027-01-09'});await h.dialog('alert',/End date must be on or after/i,true,()=>h.act('savePlannerProfile').click());assert.equal(await h.raw(),raw)});
test('E2E-004','positive','Today / Explore / Ask / preferences','Existing screens and current trip context remain reachable',async h=>{const raw=await h.seed();await h.nav('today');assert.match(await h.txt(),/Daily agenda/);await h.nav('explore');assert.match(await h.txt(),/Current-trip essentials/);await h.nav('help');assert.match(await h.txt(),/Ask Companion/);await h.nav('memory');assert.match(await h.txt(),/My travel preferences/);await h.nav('feedback');assert.match(await h.txt(),/Help improve this app/);assert.equal(await h.raw(),raw)});
test('E2E-005','positive','Budget','Set ledger, verify one metric, linked categories, deposits and refund',async h=>{await h.seed();await h.budget();assert.equal(await h.main.getByText('Budget limit',{exact:true}).count(),1);assert.equal(await h.main.getByText('Spent so far',{exact:true}).count(),1);await h.act('budgetLink').click();assert.equal(await h.page.locator('#budgetCategory').inputValue(),'stay');await h.fill({budgetEstimate:'14000',budgetPaid:'4000',budgetRefund:'1000'});await h.btn('Save').click();assert.match(await h.txt(),/3,000\.00/);assert.match(await h.txt(),/14,000\.00/);const p=(await h.saved()).trip.budgetPlan;assert.equal(p.entries[0].paid-p.entries[0].refund,300000);assert.equal(p.entries[0].category,'stay')});
test('E2E-006','negative','Budget','Reserve greater than allocation and refund above payment do not save',async h=>{const raw=await h.seed();await h.setupBudget('100','101');await h.dialog('alert',/positive total and a valid reserve/i,true,()=>h.btn('Save').click());assert.equal(await h.raw(),raw);await h.fill({budgetTotal:'40000',budgetReserve:'2000'});await h.btn('Save').click();const before=await h.raw();await h.act('budgetExpense').click();await h.act('budgetAdd').click();await h.fill({budgetLabel:'QA bad refund',budgetEstimate:'100',budgetPaid:'10',budgetRefund:'11'});await h.dialog('alert',/Refund cannot exceed/i,true,()=>h.btn('Save').click());assert.equal(await h.raw(),before)});
test('E2E-007','positive','Readiness / group','Public essentials, role, assigned task, group arrangements',async h=>{await h.seed();await h.ready();await h.act('readyAddPlace').click();await h.sel({readyPlaceKind:'pharmacy'});await h.fill({readyPlaceLabel:'QA public pharmacy',readyPlaceArea:'Market area'});await h.btn('Save').click();assert.match(await h.txt(),/Not independently checked in this record/);await h.btn('Family / group').click();await h.act('readyAddRole').click();await h.fill({readyRoleLabel:'Navigator'});await h.btn('Save').click();await h.act('readyAddTask').click();await h.fill({readyTaskLabel:'QA return ride'});await h.sel({readyPhase:'after'});await h.page.locator('#readyRole').selectOption({label:'Navigator'});await h.btn('Save').click();await h.act('readyToggle').click();await h.act('readyCoordination').click();await h.fill({readyMeeting:'QA public entrance',readyMeetingDate:'2027-01-11',readyMeetingTime:'16:30',readyFallback:'Agree public alternate'});await h.page.locator('#readyNeed-rest').check();await h.btn('Save').click();assert.match(await h.txt(),/Role: Navigator · Checked/);assert.match(await h.txt(),/Rest breaks/);await h.nav('home');await h.main.locator('.journey-hub > details > summary').click();assert.match(await h.txt(),/2 of 8 checks done/);await h.nav('today');assert.match(await h.txt(),/2 of 8 checks done/)});
test('E2E-008','negative','Readiness','Duplicate public reference and out-of-range group meeting rejected',async h=>{await h.seed();await h.openReady();const place=async()=>{await h.act('readyAddPlace').click();await h.sel({readyPlaceKind:'pharmacy'});await h.fill({readyPlaceLabel:'QA public pharmacy',readyPlaceArea:'Market area'})};await place();await h.btn('Save').click();const raw=await h.raw();await place();await h.dialog('alert',/already saved/i,true,()=>h.btn('Save').click());assert.equal(await h.raw(),raw);await h.btn('Cancel').click();await h.btn('Family / group').click();await h.act('readyCoordination').click();await h.fill({readyMeeting:'QA landmark',readyMeetingDate:'2027-01-13',readyMeetingTime:'16:30'});await h.dialog('alert',/within the saved trip dates/i,true,()=>h.btn('Save').click());assert.equal(await h.raw(),raw)});
test('E2E-009','positive','Priorities','New monthly priority saves, complete occurrence and verify next date',async h=>{await h.seed();await h.nav('priorities');await h.btn('+ Add priority').click();await h.fill({priorityTitle:'QA recurring bill',priorityDate:'2027-01-11',priorityTime:'08:00'});await h.sel({priorityCategory:'financial',priorityRecurrence:'monthly'});await h.btn('Save priority').click();let p=(await h.saved()).priorities.find(x=>x.title==='QA recurring bill');assert.ok(p);const row=h.main.locator('.ux-priority-row').filter({hasText:'QA recurring bill'});if(!await row.locator('[data-action=priorityComplete]').isVisible())await row.locator(':scope > details > summary').click();await row.locator('[data-action=priorityComplete]').click();p=(await h.saved()).priorities.find(x=>x.id===p.id);assert.equal(p.occurrences.completed.length,1);assert.equal(p.occurrences.completed[0].dueDate,'2027-01-11');assert.match(await row.innerText(),/2027-02-11|11 Feb|Feb 11/)});
test('E2E-010','negative','Priorities','Empty required title/date cannot create an entry',async h=>{const raw=await h.seed();await h.nav('priorities');await h.btn('+ Add priority').click();await h.btn('Save priority').click();assert.match(await h.page.locator('#priorityError').innerText(),/Enter a title/);assert.equal(await h.raw(),raw)});
test('E2E-011','positive','Lifecycle / privacy','Archive, view, resume and reload trip with budget/readiness/priorities intact',async h=>{await h.seed();await h.budget();await h.ready();const before=await h.saved();await h.nav('trip');await h.main.getByText('Manage journey',{exact:true}).click();await h.dialog('confirm',/archive/i,true,()=>h.btn('Archive trip').click());assert.deepEqual((await h.saved()).tripArchive[0].trip.budgetPlan,before.trip.budgetPlan);await h.btn('View trip').first().click();assert.match(await h.txt(),/1 of 7 checks done/);await h.dialog('confirm',/archived trip/i,true,()=>h.btn('Resume trip').click());await h.page.reload();await h.act('entryRecover').click();const after=await h.saved();assert.deepEqual(after.trip.budgetPlan,before.trip.budgetPlan);assert.deepEqual(after.trip.readinessPlan,before.trip.readinessPlan);assert.deepEqual(after.priorities,before.priorities)});
test('E2E-012','negative','Storage / security','Sample mode cannot overwrite a saved workspace; privacy deletion disabled',async h=>{const raw=JSON.stringify(fixture());await h.page.evaluate(({k,raw})=>localStorage.setItem(k,raw),{k:K,raw});await h.page.reload();await h.sample();await h.ready();await h.nav('privacy');assert.equal(await h.btn('Delete all local app data').isDisabled(),true);assert.equal(await h.btn('Download backup').isDisabled(),true);assert.equal(await h.raw(),raw);await h.dialog('confirm',/sample/i,true,()=>h.btn('Exit sample').click());assert.equal(await h.raw(),raw)});
test('E2E-013','negative','Security','Escaped user text never executes or reveals private notes on the dashboard',async h=>{const f=fixture();f.priorities[0].title='<img src=x onerror=alert(1)>';f.trip.name='<svg onload=alert(1)>';await h.seed(f);assert.doesNotMatch(await h.txt(),/QA private note/);assert.equal(await h.main.locator('svg[onload]').count(),0);await h.nav('priorities');assert.match(await h.txt(),/<img src=x onerror=alert\(1\)>/);assert.equal(await h.main.locator('img[onerror]').count(),0)});
test('E2E-014','positive','Responsive / navigation','No horizontal overflow on primary screens at 320, 390, 768, 1280 pixels',async h=>{await h.seed();for(const width of [320,390,768,1280]){await h.page.setViewportSize({width,height:844});for(const p of ['home','today','trip','explore','help','priorities','journeys','review','memory','feedback','privacy','account']){await h.nav(p);assert.ok(await h.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),p+' overflow at '+width);assert.ok(await h.main.locator('h2').first().isVisible(),p+' has no visible main heading')}}});
test('E2E-015','negative','Privacy / offline','Account and discovery remain paused, CSP blocks outbound connections',async h=>{await h.sample();await h.nav('privacy');await h.main.getByText('Connected services · paused',{exact:true}).click();assert.match(await h.txt(),/Live routes, weather, prices and AI\s+Not connected/);const csp=await h.page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');assert.match(csp,/connect-src 'none'/);assert.match(csp,/script-src-attr 'none'/)});
test('E2E-016','positive','Retrospective','Save a trip review through quick review; persist history',async h=>{await h.seed();await h.nav('review');await h.page.locator('#retroTrip').selectOption('qa-trip');await h.page.locator('#retroRating').selectOption('5');await h.btn('Quick review · one page').click();await h.fill({wentWell:'QA enjoyed the trip'});await h.btn('Save trip review').click();assert.equal((await h.saved()).retrospectives.length,1);assert.match(JSON.stringify((await h.saved()).retrospectives[0]),/QA enjoyed the trip/)});
test('E2E-017','positive','Plan B','Alternative planning is preview-only until explicit acceptance',async h=>{const raw=await h.seed();await h.nav('trip');await h.act('openPlanBSlot').click();assert.match(await h.txt(),/Plan B · Change your plan/);assert.match(await h.txt(),/Nothing changes until you confirm a choice/);assert.equal(await h.raw(),raw)});
test('E2E-018','negative','Storage','Corrupt saved workspace is quarantined and remains byte-for-byte unchanged',async h=>{const raw='{corrupt QA data';await h.seed(raw);await h.nav('trip');await h.act('setTripView','settings').click();await h.fill({tripName:'QA overwrite attempt'});await h.dialog('alert',/Existing browser data could not be read/i,true,()=>h.act('savePlannerProfile').click());assert.equal(await h.raw(),raw)});
test('E2E-019','negative','Privacy','Cancelling permanent budget deletion leaves all records intact',async h=>{await h.seed();await h.budget();const raw=await h.raw();await h.nav('privacy');await h.dialog('confirm',/Permanently delete/i,false,()=>h.btn('Delete trip budgets (including archived)').click());assert.equal(await h.raw(),raw)});
test('E2E-020','negative','Trip / DST','Reject a 32-calendar-day trip across spring DST in New York',async h=>{const raw=await h.seed();await h.nav('trip');await h.act('setTripView','settings').click();await h.fill({tripStartDate:'2027-03-01',tripEndDate:'2027-04-01'});await h.dialog('alert',/up to 31 days/i,true,()=>h.act('savePlannerProfile').click());assert.equal(await h.raw(),raw)});
test('E2E-021','negative','Itinerary / DST','Reject automatic itinerary generation for a 15-calendar-day saved trip across spring DST',async h=>{await h.seed();await h.nav('trip');await h.act('setTripView','settings').click();await h.fill({tripStartDate:'2027-03-08',tripEndDate:'2027-03-22'});await h.act('savePlannerProfile').click();const raw=await h.raw();await h.dialog('alert',/up to 14 days/i,true,()=>h.act('generateItinerary').click());assert.equal(await h.raw(),raw)});
const {simple,textPdf,formatB}=require('./pdf-fixtures.cjs');
async function openPdf(h,buffer=textPdf(simple),name='synthetic.pdf'){
 await h.nav('trip');await h.act('setTripView','settings').click();await h.act('pdfImportOpen').click();
 await h.page.locator('#pdfImportFile').setInputFiles({name,mimeType:'application/pdf',buffer});
 await h.page.waitForFunction(()=>document.getElementById('pdfTripName')||document.querySelector('#pdfImportRegion [role=alert]'),{},{timeout:25000});
}
async function expectPdf(h,buffer=textPdf(simple)){await openPdf(h,buffer);assert.ok(await h.page.locator('#pdfTripName').isVisible(),await h.page.locator('#pdfImportRegion').innerText());}
test('E2E-022','positive','PDF / persistence','Import and review real text PDF; old trip, budget, readiness and priorities preserved; quote estimate once',async h=>{
 const req=[];h.page.on('request',r=>req.push(r.url()));await h.seed();await h.budget();await h.ready();const old=await h.saved(),raw=await h.raw();
 await h.nav('trip');await h.act('setTripView','settings').click();assert.equal(req.filter(x=>/pdf-import|pdf\.min|pdf\.worker/.test(x)).length,0);
 await h.act('pdfImportOpen').click();assert.equal(req.filter(x=>/pdf-import|pdf\.min|pdf\.worker/.test(x)).length,0);await h.page.locator('#pdfImportFile').setInputFiles({name:'qa.pdf',mimeType:'application/pdf',buffer:textPdf(simple)});
 await h.page.waitForFunction(()=>document.getElementById('pdfTripName')||document.querySelector('#pdfImportRegion [role=alert]'),{},{timeout:25000});assert.ok(await h.page.locator('#pdfTripName').isVisible(),await h.page.locator('#pdfImportRegion').innerText());
 assert.equal(await h.page.locator('#pdfDestination').inputValue(),'QA Island');assert.equal(await h.page.locator('#pdfStart').inputValue(),'2027-03-10');assert.equal(await h.page.locator('#pdfEnd').inputValue(),'2027-03-12');assert.equal(await h.page.locator('#pdfTravellerCount').inputValue(),'3');assert.equal(await h.page.locator('.pdf-import-item').count(),3);assert.equal(await h.raw(),raw);
 await h.page.locator('.pdf-import-item').nth(1).locator('summary').click();await h.fill({'pdfTitle-1':'Reviewed QA Museum'});await h.main.getByText('Optional quoted package cost',{exact:false}).click();await h.page.locator('#pdfIncludeQuote').check();await h.fill({pdfBudgetTotal:'40000'});
 await h.dialog('confirm',/Create this new trip from the reviewed PDF/i,true,()=>h.act('pdfImportCreate').click());
 const saved=await h.saved();assert.equal(saved.trip.destination,'QA Island');assert.ok(saved.activities.some(a=>a.title==='Reviewed QA Museum'&&a.dayDate==='2027-03-11'&&a.durationMinutes===120));assert.equal(saved.activities.find(a=>a.dayDate==='2027-03-12').durationMinutes,null);
 assert.deepEqual(saved.tripArchive.at(-1).trip,old.trip);assert.deepEqual(saved.tripArchive.at(-1).activities,old.activities);for(const k of ['priorities','savedPlaces','issues','retrospectives','memories','feedback'])assert.deepEqual(saved[k],old[k]);
 assert.equal(saved.trip.budgetPlan.entries.length,1);assert.equal(saved.trip.budgetPlan.entries[0].estimate,2500000);assert.equal(saved.trip.budgetPlan.entries[0].paid,null);assert.equal(saved.trip.budgetPlan.total,4000000);assert.doesNotMatch(await h.raw(),/qa\.pdf|%PDF-/i);
 await h.page.reload();await h.act('entryRecover').click();await h.nav('trip');assert.match(await h.txt(),/QA Island/);assert.equal((await h.saved()).tripArchive.at(-1).trip.id,old.trip.id);
});
test('E2E-023','negative','PDF / cancellation','Preview/cancel and rejected create make no writes or archive changes',async h=>{const raw=await h.seed();await expectPdf(h);await h.fill({pdfTripName:'Changed draft'});await h.dialog('confirm',/Create this new trip/i,false,()=>h.act('pdfImportCreate').click());assert.equal(await h.raw(),raw);await h.btn('Cancel import').click();assert.equal(await h.raw(),raw);assert.equal(await h.page.locator('#tripName').inputValue(),'QA Goa')});
test('E2E-024','negative','PDF / validation','Reject reversed dates, duplicate items, and existing destination/date duplicate',async h=>{const raw=await h.seed();await expectPdf(h);await h.fill({pdfEnd:'2027-03-09'});await h.act('pdfImportCreate').click();assert.match(await h.page.locator('#pdfImportError').innerText(),/valid trip dates/);assert.equal(await h.raw(),raw);await h.page.locator('.pdf-import-item').nth(1).locator('summary').click();await h.fill({pdfEnd:'2027-03-12','pdfTitle-1':'Airport transfer','pdfDay-1':'1'});await h.act('pdfImportCreate').click();assert.match(await h.page.locator('#pdfImportError').innerText(),/Duplicate item/);assert.equal(await h.raw(),raw);await h.fill({'pdfTitle-1':'Museum','pdfDay-1':'2',pdfDestination:'Goa',pdfStart:'2027-01-10',pdfEnd:'2027-01-12'});await h.act('pdfImportCreate').click();assert.match(await h.page.locator('#pdfImportError').innerText(),/already exists/);assert.equal(await h.raw(),raw)});
test('E2E-025','negative','PDF / unsupported','Reject non-PDF, oversized, image-only and over-page-limit documents without data writes',async h=>{
 const raw=await h.seed();await openPdf(h,Buffer.from('not a PDF at all'));assert.match(await h.page.locator('#pdfImportRegion [role=alert]').innerText(),/not a valid PDF/);assert.equal(await h.raw(),raw);
 for(const [buffer,re] of [[Buffer.alloc(10*1024*1024+1),/no larger than 10 MB/],[textPdf([[]]),/No usable text/],[textPdf(Array.from({length:33},()=>['A page'])),/32-page limit/]]){
  await h.page.locator('#pdfImportFile').setInputFiles({name:'qa.pdf',mimeType:'application/pdf',buffer},{timeout:30000});await h.page.waitForFunction(()=>!!document.querySelector('#pdfImportRegion [role=alert]'),{},{timeout:25000});assert.match(await h.page.locator('#pdfImportRegion [role=alert]').innerText(),re);assert.equal(await h.raw(),raw);
 }
});
test('E2E-026','negative','PDF / stale workspace','Concurrent local storage change prevents stale import confirmation',async h=>{await h.seed();await expectPdf(h);const changed=JSON.parse(await h.raw());changed.trip.name='Another tab changed trip';const raw=JSON.stringify(changed);await h.page.evaluate(({k,raw})=>localStorage.setItem(k,raw),{k:K,raw});await h.act('pdfImportCreate').click();assert.match(await h.page.locator('#pdfImportError').innerText(),/workspace changed/);assert.equal(await h.raw(),raw)});
test('E2E-027','positive','PDF / responsive and privacy','Text classified as data, no script execution, preview fits 320/390 px and navigation discard guarded',async h=>{
 const raw=await h.seed();const pages=JSON.parse(JSON.stringify(simple));pages[1][1]='<img src=x onerror=alert(1)>';await expectPdf(h,textPdf(pages));assert.equal(await h.page.locator('#pdfTitle-1').inputValue(),'<img src=x onerror=alert(1)>');assert.equal(await h.main.locator('img[onerror]').count(),0);
 for(const width of [320,390,768,1280]){await h.page.setViewportSize({width,height:844});assert.ok(await h.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'PDF preview overflow at '+width)}
 await h.dialog('confirm',/Discard the unsaved PDF itinerary/i,false,()=>h.nav('home'));assert.ok(await h.page.locator('#pdfTripName').isVisible());await h.dialog('confirm',/Discard the unsaved PDF itinerary/i,true,()=>h.nav('home'));assert.equal(await h.raw(),raw);
});
test('E2E-028','negative','PDF / storage rollback','Blocked storage write leaves both old record list and editable preview intact',async h=>{
 const raw=await h.seed();await expectPdf(h);await h.page.evaluate(k=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(key,v){if(key===k)throw Error('synthetic quota failure');return original.call(this,key,v)}},K);
 // Accept explicit creation; the existing storage guard raises a second alert.
 const dialog=[];h.page.removeAllListeners('dialog');h.page.on('dialog',async d=>{dialog.push([d.type(),d.message()]);await d.accept()});await h.act('pdfImportCreate').click();assert.equal(dialog.length,2);assert.match(dialog[0][1],/Create this new trip/);assert.match(dialog[1][1],/Unable to save/);assert.equal(await h.raw(),raw);assert.match(await h.page.locator('#pdfImportError').innerText(),/previous records and this preview are unchanged/);
});

test('E2E-029','negative','PDF / password and corruption','Password-protected and corrupt PDF cannot create or change trips',async h=>{
 const raw=await h.seed();const {encryptedPdf}=require('./pdf-fixtures.cjs');await openPdf(h,encryptedPdf());assert.match(await h.page.locator('#pdfImportRegion [role=alert]').innerText(),/Password-protected PDFs/);assert.equal(await h.raw(),raw);
 await h.page.locator('#pdfImportFile').setInputFiles({name:'bad.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.7\ninvalid and incomplete document')});await h.page.waitForFunction(()=>document.querySelector('#pdfImportRegion [role=alert]'),{},{timeout:25000});assert.match(await h.page.locator('#pdfImportRegion [role=alert]').innerText(),/could not be read safely/);assert.equal(await h.raw(),raw);
});
test('E2E-030','positive','PDF / alternative layout','Second quoted layout extracts dates, activity and source pages and flags return direction',async h=>{
 const raw=await h.seed();await expectPdf(h,textPdf(formatB));assert.equal(await h.page.locator('#pdfStart').inputValue(),'2027-03-10');assert.equal(await h.page.locator('#pdfEnd').inputValue(),'2027-03-12');assert.equal(await h.page.locator('#pdfTravellerCount').inputValue(),'3');assert.match(await h.page.locator('#pdfImportRegion').innerText(),/Return-transfer details repeat the arrival direction/);
 assert.match(await h.page.locator('#pdfImportRegion').innerText(),/Example Tour/);assert.equal(await h.raw(),raw);await h.act('pdfImportCancel').click();assert.equal(await h.raw(),raw);
});
test('E2E-031','negative','PDF / sample isolation','Import in sample practice does not modify real stored records',async h=>{
 const raw=JSON.stringify(fixture());await h.page.evaluate(({k,raw})=>localStorage.setItem(k,raw),{k:K,raw});await h.page.reload();await h.sample();await expectPdf(h);await h.dialog('confirm',/Create this new trip/i,true,()=>h.act('pdfImportCreate').click());assert.match(await h.txt(),/Sample trip · practice mode/);assert.equal(await h.raw(),raw);await h.dialog('confirm',/sample/i,true,()=>h.act('exitSample').click());assert.equal(await h.raw(),raw);
});

const UI='travelCompanion.ui.v1';
async function cueSettings(h){await h.nav('today');await h.act('proactiveManage').click();assert.ok(await h.page.locator('#proactiveSettings').isVisible());}
async function cueEnable(h){await cueSettings(h);await h.page.locator('#proactive-enabled').check();assert.ok(await h.page.locator('#proactive-enabled').isChecked());}
const cueRegion=h=>h.page.locator('#proactiveRegion');
test('E2E-032','positive','Proactive / explicit consent','Default off, enable, persist across reload, cross-tab opt-out preserves existing records',async h=>{
 const raw=await h.seed();assert.equal(await cueRegion(h).isVisible(),false);await cueEnable(h);await h.nav('home');assert.match(await cueRegion(h).innerText(),/Review overdue commitments/);assert.doesNotMatch(await cueRegion(h).innerText(),/QA family call|QA private note/);assert.equal(await h.raw(),raw);
 await h.page.reload();await h.act('entryRecover').click();assert.ok(await cueRegion(h).isVisible());
 const other=await h.page.context().newPage();try{await other.goto(h.page.url());await other.evaluate(k=>{const v=JSON.parse(localStorage.getItem(k));v.proactive.enabled=false;localStorage.setItem(k,JSON.stringify(v))},UI);await cueRegion(h).waitFor({state:'hidden'});}finally{await other.close()}
 assert.equal(await h.raw(),raw);
 await cueSettings(h);assert.equal(await h.page.locator('#proactive-enabled').isChecked(),false);
});
test('E2E-033','positive','Proactive / compact cues','Four bounded categories, filters, no overflow and navigation through existing screens',async h=>{
 await h.seed();await h.budget();await h.ready();const raw=await h.raw();await cueEnable(h);await h.nav('home');assert.equal(await cueRegion(h).locator('[data-action="proactiveOpen"]').count(),4);
 for(const width of [320,390,768,1280]){await h.page.setViewportSize({width,height:840});assert.ok(await h.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow at '+width)}
 await h.nav('today');await h.act('uxAgendaFilter','personal').click();assert.equal(await cueRegion(h).locator('[data-action="proactiveOpen"]').count(),1);assert.equal(await cueRegion(h).locator('[data-action="proactiveOpen"]').getAttribute('data-arg'),'priorities');
 await h.act('uxAgendaFilter','travel').click();assert.equal(await cueRegion(h).locator('[data-action="proactiveOpen"]').count(),3);const budgetCue=cueRegion(h).locator('[data-action="proactiveOpen"][data-arg="budget"]');if(!await budgetCue.isVisible())await cueRegion(h).locator('.journey-secondary-cues > summary').click();await budgetCue.click();
 const budgetPage=h.main.locator('.budget-page');assert.ok(await budgetPage.getByRole('heading',{name:'Trip budget',exact:true}).isVisible(),'budget cue must open the budget page');
 const detail=budgetPage.locator('.journey-budget-summary');assert.equal(await budgetPage.locator('.journey-budget-calculation').count(),0);const total=detail.locator('.budget-metric').filter({hasText:/^Budget limit/});assert.equal(await total.count(),1);assert.equal(await total.locator('small').innerText(),'Budget limit');assert.ok(await total.isVisible());assert.match(await total.locator('b').innerText(),/INR\s*40,000\.00/);assert.equal(await h.raw(),raw);
});
test('E2E-034','positive','Proactive / hide and restore','Category controls and session pause/restore do not complete or reschedule commitments',async h=>{
 const raw=await h.seed();await cueEnable(h);await h.page.locator('#proactive-trip').uncheck();await h.nav('today');assert.equal(await cueRegion(h).locator('[data-action="proactiveOpen"]').count(),1);
 const meta=await h.page.evaluate(k=>localStorage.getItem(k),UI);await h.act('proactivePause').click();assert.match(await cueRegion(h).innerText(),/hidden today/);assert.equal(await h.raw(),raw);assert.equal(await h.page.evaluate(k=>localStorage.getItem(k),UI),meta);
 await h.act('proactiveResume').click();assert.match(await cueRegion(h).innerText(),/Review overdue commitments/);await h.act('proactiveOpen','priorities').click();assert.match(await h.txt(),/My Priorities/);assert.equal(await h.raw(),raw);
});
test('E2E-035','negative','Proactive / sample isolation','Existing guest consent and records never transfer into sample; sample consent never overwrites real metadata',async h=>{
 const raw=JSON.stringify(fixture()),meta=JSON.stringify({proactive:{enabled:true,priorities:true,trip:true,readiness:true,budget:true},theme:'dark'});
 await h.page.evaluate(({k,raw,ui,meta})=>{localStorage.setItem(k,raw);localStorage.setItem(ui,meta)},{k:K,raw,ui:UI,meta});await h.page.reload();await h.sample();await cueSettings(h);assert.equal(await h.page.locator('#proactive-enabled').isChecked(),false);await h.page.locator('#proactive-enabled').check();assert.equal(await h.page.evaluate(k=>localStorage.getItem(k),UI),meta);assert.equal(await h.raw(),raw);
 await h.dialog('confirm',/sample/i,true,()=>h.act('exitSample').click());assert.equal(await h.raw(),raw);assert.equal(await h.page.evaluate(k=>localStorage.getItem(k),UI),meta);
});
test('E2E-036','negative','Proactive / failed preference save','Failed UI metadata write leaves trip unchanged and cues off; recover on explicit retry',async h=>{
 const raw=await h.seed();await cueSettings(h);await h.page.evaluate(k=>{const original=Storage.prototype.setItem;window.qaRestoreSetItem=()=>{Storage.prototype.setItem=original};Storage.prototype.setItem=function(key,value){if(key===k)throw Error('synthetic quota');return original.call(this,key,value)}},UI);
 await h.page.locator('#proactive-enabled').click();assert.match(await h.page.locator('#proactivePrivacyControls').innerText(),/could not be saved/);assert.equal(await h.page.locator('#proactive-enabled').isChecked(),false);assert.equal(await h.raw(),raw);
 await h.page.evaluate(()=>window.qaRestoreSetItem());await h.page.locator('#proactive-enabled').check();await h.nav('home');assert.ok(await cueRegion(h).isVisible());assert.equal(await h.raw(),raw);
});
test('E2E-037','negative','Proactive / stale storage','External record change removes stale cues without overwriting newer saved records',async h=>{
 await h.seed();await cueEnable(h);await h.nav('home');assert.ok(await cueRegion(h).isVisible());const changed=JSON.stringify({...fixture(),trip:{...fixture().trip,name:'Another tab updated QA trip'}});
 const other=await h.page.context().newPage();try{await other.goto(h.page.url());await other.evaluate(({k,changed})=>localStorage.setItem(k,changed),{k:K,changed});await cueRegion(h).waitFor({state:'hidden'});}finally{await other.close()}
 assert.equal(await h.raw(),changed);
});

/* PR-020A/B: real service-worker loading, isolated GitHub Pages-style subpath. */
const platformStatus=h=>h.page.locator('#platformStatus');
async function openPlatform(h){
 await h.page.getByRole('button',{name:'Help and application tour',exact:true}).click();
 const panel=h.page.locator('#platformPanel');
 if(!(await panel.getAttribute('open')!==null))await panel.locator('summary').click();
 await platformStatus(h).waitFor({state:'visible'});
}
async function closePlatform(h){await h.page.locator('#helpCenter').getByRole('button',{name:'Close',exact:true}).click();await h.page.locator('#helpCenter').waitFor({state:'hidden'})}
async function waitStatus(h,re,timeout=30000){await h.page.waitForFunction(({source,flags})=>new RegExp(source,flags).test(document.querySelector('#platformStatus')?.textContent||''),{source:re.source,flags:re.flags},{timeout});}
const cachePrefix='travel-companion-public-shell:';
async function offlineCache(h){
 return h.page.evaluate(async prefix=>{
  const base=new URL('./',location.href).href;
  const names=(await caches.keys()).filter(n=>n.startsWith(prefix+base+':'));
  const urls=[];for(const n of names)for(const k of await (await caches.open(n)).keys())urls.push(k.url);
  return {names,urls:urls.sort(),base};
 },cachePrefix);
}
async function preparePlatform(h){
 await openPlatform(h);await waitStatus(h,/Offline access is not prepared/);await h.page.locator('#platformPrepare').click();
 await waitStatus(h,/Offline package ready on this browser/);await h.page.waitForFunction(()=>!!navigator.serviceWorker.controller,{}, {timeout:30000});
}
test('E2E-038','positive','Platform / opt-in & accessibility','Default no worker or offline cache; manifest, Help controls, keyboard access and responsive layouts',async h=>{
 const raw=await h.seed();assert.equal((await offlineCache(h)).names.length,0);assert.equal(await h.page.evaluate(async()=>!!(await navigator.serviceWorker.getRegistration(location.href))),false);
 await openPlatform(h);await waitStatus(h,/Offline access is not prepared/);
 assert.match(await h.page.locator('#platformPanel').innerText(),/installation does not transfer your trips/);
 assert.equal(await h.page.locator('link[rel=manifest]').getAttribute('href'),'manifest.webmanifest?v=pr022b4');
 for(const width of [320,390,768,1280]){
  await h.page.setViewportSize({width,height:820});
  const geometry=await h.page.locator('#helpCenter').evaluate(el=>({within:el.getBoundingClientRect().left>=0&&el.getBoundingClientRect().right<=innerWidth+1,overflow:el.scrollWidth>el.clientWidth+1}));
  assert.equal(geometry.within,true,'dialog outside viewport '+width);assert.equal(geometry.overflow,false,'dialog overflow '+width);
 }
 const summary=h.page.locator('#platformPanel summary');await summary.focus();
 await h.page.evaluate(()=>{window.qaPlatformToggle=0;document.querySelector('#platformPanel').addEventListener('toggle',()=>window.qaPlatformToggle++);});
 await h.page.keyboard.press('Enter');await h.page.waitForFunction(()=>window.qaPlatformToggle>=1&&!document.querySelector('#platformPanel').open);
 assert.equal(await h.page.locator('#platformPanel').getAttribute('open'),null);
 await h.page.keyboard.press('Enter');await h.page.waitForFunction(()=>window.qaPlatformToggle>=2&&document.querySelector('#platformPanel').open);
 assert.notEqual(await h.page.locator('#platformPanel').getAttribute('open'),null);
 // Reopening intentionally disables controls pending the asynchronous cache check.
 await waitStatus(h,/Offline access is not prepared/);
 await h.page.waitForFunction(()=>{const panel=document.querySelector('#platformPanel'),button=document.querySelector('#platformPrepare');return !!(panel?.open&&button&&button.isConnected&&!button.disabled&&button.getClientRects().length);});
 assert.equal(await h.page.locator('#platformPrepare').isVisible(),true);assert.equal(await h.raw(),raw);
 await closePlatform(h);assert.equal((await offlineCache(h)).names.length,0);
});
test('E2E-039','positive','Offline / saved workspace','Explicit static shell preparation; offline full reload, recovery, navigation and existing data retention',async h=>{
 await h.seed();await h.budget();await h.ready();await cueEnable(h);const raw=await h.raw(),meta=await h.page.evaluate(k=>localStorage.getItem(k),UI);
 await preparePlatform(h);
 const {base,names,urls}=await offlineCache(h);assert.ok(base.endsWith('/travel-companion-prototype/'));assert.deepEqual(names,[cachePrefix+base+':pr022b4']);assert.equal(urls.length,10);assert.ok(urls.every(u=>u.startsWith(base)));assert.ok(urls.some(u=>u.endsWith('/index.html')));
 assert.ok(urls.every(u=>!/pdf-import|vendor|api\/|backup|private/i.test(u)));
 assert.equal(await h.raw(),raw);assert.equal(await h.page.evaluate(k=>localStorage.getItem(k),UI),meta);
 await closePlatform(h);
 // Browsers may report online while a navigation actually falls back to cache.
 await h.page.addInitScript(()=>Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>true}));
 await h.page.context().setOffline(true);
 await h.page.reload({waitUntil:'domcontentloaded'});await h.act('entryRecover').waitFor();assert.match(await h.txt(),/Pilot release PR-022B\.4/);
 assert.equal(await h.page.evaluate(()=>navigator.onLine),true);
 assert.equal(await h.page.locator('html').getAttribute('data-offline-shell'),'true');
 await h.page.locator('#platformConnectivity').waitFor({state:'visible'});
 assert.match(await h.page.locator('#platformConnectivity').innerText(),/Opened from offline files/);
 await h.act('entryRecover').click();assert.match(await h.txt(),/QA Goa/);assert.equal(await h.raw(),raw);
 for(const p of ['today','trip','explore','help','priorities','journeys','review','privacy','home']){await h.nav(p);assert.ok(await h.main.locator('h2').first().isVisible(),p+' offline');}
 assert.match(await h.txt(),/QA Goa/);assert.equal(await h.raw(),raw);
 // Explicit offline local edits remain local and survive reopening.
 await h.nav('trip');await h.act('setTripView','settings').click();await h.fill({tripName:'QA offline name'});await h.act('savePlannerProfile').click();
 assert.equal((await h.saved()).trip.name,'QA offline name');
 const after=await h.raw();await h.page.context().setOffline(false);await h.page.reload();await h.act('entryRecover').click();assert.equal(await h.raw(),after);
 assert.equal(await h.page.locator('html').getAttribute('data-offline-shell'),null);assert.equal(await h.page.locator('#platformConnectivity').isVisible(),false);
 assert.deepEqual((await h.saved()).priorities,JSON.parse(raw).priorities);
});
test('E2E-040','positive','Offline / removal','Remove only app public cache and registration; unrelated cache, saved records and preferences untouched',async h=>{
 const raw=await h.seed();await h.page.evaluate(async()=>{await caches.open('other-project-cache');await caches.open('travel-companion-public-shell:'+location.origin+'/other-project/:older')});
 const meta=await h.page.evaluate(k=>localStorage.getItem(k),UI);await preparePlatform(h);
 await h.page.locator('#platformRemove').click();await waitStatus(h,/Public offline files removed/);
 assert.equal((await offlineCache(h)).names.length,0);assert.equal(await h.raw(),raw);assert.equal(await h.page.evaluate(k=>localStorage.getItem(k),UI),meta);
 assert.ok((await h.page.evaluate(()=>caches.keys())).includes('other-project-cache'));assert.ok((await h.page.evaluate(()=>caches.keys())).some(n=>n.endsWith('/other-project/:older')));
 assert.equal(await h.page.locator('#platformPrepare').isDisabled(),true);await closePlatform(h);
 await h.page.reload();await h.act('entryRecover').click();assert.equal(await h.raw(),raw);assert.equal(await h.page.evaluate(()=>!!navigator.serviceWorker.controller),false);
});
test('E2E-041','negative','Offline / scope','No fallback for query variants, private-like paths or another project; fixed cache entries unchanged',async h=>{
 const raw=await h.seed();await preparePlatform(h);const before=await offlineCache(h);await closePlatform(h);
 await h.page.context().setOffline(true);
 for(const target of [before.base+'?private=synthetic',before.base+'api/private-qa',new URL('/other-project/',before.base).href]){
  const other=await h.page.context().newPage();try{await assert.rejects(other.goto(target,{timeout:7000}),/ERR_|Navigation|Timeout/);}finally{await other.close();}
 }
 assert.deepEqual(await offlineCache(h),before);assert.equal(await h.raw(),raw);await h.page.context().setOffline(false);
});
test('E2E-042','negative','Offline / eviction','Missing cached asset is not reported ready and cannot overwrite other records',async h=>{
 const raw=await h.seed();await preparePlatform(h);await h.page.evaluate(async prefix=>{const n=(await caches.keys()).find(k=>k.startsWith(prefix+new URL('./',location.href).href+':'));const c=await caches.open(n);const key=(await c.keys()).find(k=>k.url.includes('styles.css'));await c.delete(key);},cachePrefix);
 await closePlatform(h);await openPlatform(h);await waitStatus(h,/Offline files are incomplete/);assert.equal(await h.page.locator('#platformPrepare').isDisabled(),true);assert.equal(await h.page.locator('#platformRemove').isVisible(),true);assert.equal(await h.raw(),raw);
 await h.page.locator('#platformRemove').click();await waitStatus(h,/Public offline files removed/);assert.equal((await offlineCache(h)).names.length,0);
});
test('E2E-043','negative','Offline / disconnected before setup','No preparation while already offline; reconnect enables opt-in without any automatic registration',async h=>{
 const raw=await h.seed();await h.page.context().setOffline(true);await openPlatform(h);await waitStatus(h,/Device reports offline/);
 assert.equal(await h.page.locator('#platformPrepare').isDisabled(),true);assert.equal(await h.page.locator('#platformConnectivity').isVisible(),true);assert.equal((await offlineCache(h)).names.length,0);
 await h.page.context().setOffline(false);await waitStatus(h,/Offline access is not prepared/);assert.equal(await h.page.locator('#platformPrepare').isEnabled(),true);assert.equal(await h.raw(),raw);
 assert.equal(await h.page.evaluate(async()=>!!(await navigator.serviceWorker.getRegistration(location.href))),false);
});
test('E2E-044','negative','Offline / PDF boundary','PDF parser remains lazy and online; offline import reports reconnect without mutating trips',async h=>{
 const raw=await h.seed();await preparePlatform(h);await closePlatform(h);
 await h.page.addInitScript(()=>Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>true}));
 await h.page.context().setOffline(true);await h.page.reload();await h.act('entryRecover').click();
 assert.equal(await h.page.evaluate(()=>navigator.onLine),true);
 await h.nav('trip');await h.act('setTripView','settings').click();await h.act('pdfImportOpen').click();assert.match(await h.page.locator('#pdfImportRegion').innerText(),/offline app package does not include new PDF imports/);
 await h.page.locator('#pdfImportFile').setInputFiles({name:'offline-qa.pdf',mimeType:'application/pdf',buffer:textPdf(simple)});
 await h.page.waitForFunction(()=>!!document.querySelector('#pdfImportRegion [role=alert]'),{},{timeout:25000});
 assert.match(await h.page.locator('#pdfImportRegion [role=alert]').innerText(),/Reconnect and retry/);assert.equal(await h.raw(),raw);
 await h.page.context().setOffline(false);await h.act('pdfImportCancel').click();await h.page.reload();await h.act('entryRecover').click();
 // A partial parser load must also produce a useful hint, not a corrupt-PDF claim.
 const vendor='**/js/vendor/pdfjs-5.6.205/pdf.min.mjs';await h.page.route(vendor,route=>route.abort('failed'));
 await h.nav('trip');await h.act('setTripView','settings').click();await h.act('pdfImportOpen').click();
 await h.page.locator('#pdfImportFile').setInputFiles({name:'offline-qa.pdf',mimeType:'application/pdf',buffer:textPdf(simple)});
 await h.page.waitForFunction(()=>!!document.querySelector('#pdfImportRegion [role=alert]'),{},{timeout:25000});
 assert.match(await h.page.locator('#pdfImportRegion [role=alert]').innerText(),/Reconnect and retry/);assert.equal(await h.raw(),raw);
 await h.page.unroute(vendor);await h.act('pdfImportCancel').click();await h.page.reload();await h.act('entryRecover').click();await expectPdf(h);await h.act('pdfImportCancel').click();assert.equal(await h.raw(),raw);
});
test('E2E-045','negative','Platform / browser fallback','Unavailable service worker API gracefully preserves the full online experience',async h=>{
 await h.page.addInitScript(()=>Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:undefined}));await h.page.reload();
 const raw=await h.seed();await openPlatform(h);await waitStatus(h,/Offline preparation is not available/);assert.equal(await h.page.locator('#platformPrepare').isDisabled(),true);assert.equal(await h.page.locator('#platformRemove').isVisible(),false);
 await closePlatform(h);await h.nav('priorities');assert.match(await h.txt(),/QA family call/);assert.equal(await h.raw(),raw);
});

/* PR-021C: user-facing Ask and Plan B use one ledger and chronological plan. */
test('E2E-046','positive','Companion / budget','Ask and cost-related Plan B report the same saved net spend and projection, with no record writes',async h=>{
 const f=fixture();f.trip.budgetPlan={version:1,currency:'INR',total:4000000,originalTotal:4000000,reserve:200000,entries:[{id:'qa-cost',label:'Synthetic package',category:'misc',date:'',link:'',anchor:'',estimate:4200000,paid:500000,refund:0,status:'open',basis:null}],options:[],baseline:null,reference:false};
 const raw=await h.seed(f);await h.nav('help');await h.fill({assistantInput:'How much budget do I have left?'});await h.btn('Send').click();const msg=await h.main.locator('.assistant-message').last().innerText();assert.match(msg,/Recorded balance: INR\s*35,000\.00 remaining/);assert.match(msg,/Projected balance: INR\s*2,000\.00 over allocation/);
 await h.act('openPlanB').click();await h.sel({planBReason:'budget'});assert.match(await h.txt(),/Recorded net spend: INR\s*5,000\.00/);assert.match(await h.txt(),/Alternative prices and savings are unknown/);assert.equal(await h.raw(),raw);
});
test('E2E-047','positive','Companion / chronology and focus','Past activity is not upcoming; explicitly requested focus respects saved priority status',async h=>{
 const f=fixture();f.activities.push({id:'qa-lunch',title:'Today lunch',category:'food',status:'Planned',dayDate:'2027-01-11',startTime:'12:00',durationMinutes:60},{id:'qa-future',title:'Tomorrow early',category:'activity',status:'Planned',dayDate:'2027-01-12',startTime:'08:00',durationMinutes:60});
 const raw=await h.seed(f);await h.nav('help');await h.act('quickAssistant','Review my itinerary and tell me what to watch for.').click();const msg=await h.main.locator('.assistant-message').last().innerText();assert.match(msg,/Today lunch.*2027-01-11 at 12:00/);assert.doesNotMatch(msg,/Hotel check-in/);
 await h.act('contextAssistant','focus').click();const focus=await h.main.locator('.assistant-message').last().innerText();assert.match(focus,/Review overdue commitments/);assert.doesNotMatch(focus,/QA family call|QA private note/);assert.equal(await h.raw(),raw);
});


/* PR-021C — verify the disclosure interaction and first-viewport acceptance in the real browser. */
test('E2E-048','positive','Simplified Home / Today','Ranked cue and next activity visible at 412 x 839; secondary cues reachable; no writes',async h=>{
 const f=fixture();f.activities.push({id:'qa-next',title:'QA lunch',category:'food',status:'Planned',dayDate:'2027-01-11',startTime:'12:00',durationMinutes:60});
 await h.seed(f);await h.budget();await h.ready();await cueEnable(h);const raw=await h.raw();
 await h.page.setViewportSize({width:412,height:839});await h.nav('home');
 const first=cueRegion(h).locator('[data-action="proactiveOpen"]').first(),more=cueRegion(h).locator('.journey-secondary-cues');
 assert.ok(await first.isVisible());assert.equal(await first.getAttribute('data-arg'),'priorities');assert.equal(await more.getAttribute('open'),null);
 const mainCue=cueRegion(h).locator('.next-item').first(),activity=h.main.locator('.today-home-next');
 const firstViewport=async (loc,label)=>{const b=await loc.evaluate(el=>{const r=el.getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:innerHeight}});assert.ok(b.top>=0&&b.bottom<=b.height-65,label+': '+JSON.stringify(b));};
 assert.ok(await activity.evaluate(el=>!!el.closest('.journey-hero')&&!!(el.compareDocumentPosition(document.querySelector('.home-plan'))&Node.DOCUMENT_POSITION_FOLLOWING)),'Active Home next activity belongs to the priority hero above planning');
 await firstViewport(mainCue,'Home ranked cue');await firstViewport(activity,'Home next activity');
 await more.locator('summary').click();assert.ok(await more.locator('[data-action="proactiveOpen"]').first().isVisible());
 await h.nav('today');await firstViewport(cueRegion(h).locator('.next-item').first(),'Today ranked cue');await firstViewport(h.main.locator('.today-name'),'Today next activity');
 assert.match(await h.txt(),/QA lunch/);
 await h.act('uxAgendaFilter','personal').click();assert.equal(await h.main.locator('.today-next').count(),0);
 await h.act('uxAgendaFilter','travel').click();assert.ok(await h.main.locator('.today-next').isVisible());assert.equal(await h.raw(),raw);
});
test('E2E-049','positive','First trip / PDF','Fresh guest sees import and manual details before optional budget and readiness, with no stored records changed',async h=>{
 const before=await h.raw();await h.page.setViewportSize({width:412,height:839});await h.act('entryGuest').click();await h.main.locator('.home-plan > details > summary').click();await h.act('chooseIntent','plan').click();
 const pdf=h.act('pdfImportOpen'),name=h.page.locator('#tripName');
 const rect=await pdf.evaluate(e=>{const b=e.getBoundingClientRect();return {top:b.top,bottom:b.bottom,height:innerHeight}});
 assert.ok(rect.top>=0&&rect.bottom<=rect.height-65,JSON.stringify(rect));
 assert.ok(await name.isVisible());assert.ok(await pdf.evaluate(e=>!!(e.compareDocumentPosition(document.querySelector('.budget-summary'))&Node.DOCUMENT_POSITION_FOLLOWING)));
 await pdf.click();assert.ok(await h.page.locator('#pdfImportRegion').isVisible());await h.act('pdfImportCancel').click();assert.ok(await name.isVisible());assert.equal(await h.raw(),before);
});
test('E2E-050','positive','Compact Budget / review','Single summary and expandable details retain editable costs, review and responsive behavior',async h=>{
 await h.seed();await h.budget();const raw=await h.raw();
 assert.equal(await h.main.getByText('Budget limit',{exact:true}).count(),1);assert.equal(await h.main.getByText('Spent so far',{exact:true}).count(),1);
 for(const cls of ['budget-advanced']){
  const d=h.main.locator('.'+cls);assert.equal(await d.getAttribute('open'),null);await d.locator(':scope > summary').click();assert.notEqual(await d.getAttribute('open'),null);
 }
 for(const width of [320,390,412,768,1280]){await h.page.setViewportSize({width,height:839});assert.ok(await h.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Budget overflow at '+width);}
 await h.nav('review');assert.ok(await h.page.locator('#retroTrip').isVisible());const review=h.main.locator('.journey-review-summary');assert.equal(await review.getAttribute('open'),null);const summary=review.locator(':scope > summary');assert.equal(await summary.count(),1);await summary.click();assert.notEqual(await review.getAttribute('open'),null);assert.ok(await h.page.locator('#uxReviewGlance').isVisible());assert.equal(await h.raw(),raw);
});

/* PR-021D: synthetic whole-party prices with both a package total and an item breakdown. */
const {itemisedBudget,packageOnlyBudget,mismatchedBudget}=require('./pdf-fixtures.cjs');
test('E2E-051','positive','PDF / itemised budget','Prefill categories and total; edit amount/category and confirm trip, preserve prior data',async h=>{
 const raw=await h.seed();await expectPdf(h,textPdf(itemisedBudget));assert.equal(await h.page.locator('#pdfBudgetTotal').inputValue(),'300.00');
 assert.match(await h.page.locator('#pdfBudgetEstimateSummary').innerText(),/300\.00/);
 await h.page.locator('.pdf-budget-cost').nth(0).locator(':scope > summary').click();await h.fill({'pdfCostAmount-0':'125'});await h.sel({'pdfCostCategory-0':'misc'});
 assert.equal(await h.page.locator('#pdfBudgetTotal').inputValue(),'325.00');assert.match(await h.page.locator('#pdfBudgetComparison').innerText(),/25\.00/);assert.equal(await h.raw(),raw);
 await h.page.locator('#pdfBudgetAck').check();await h.dialog('confirm',/Create this new trip from the reviewed PDF/i,true,()=>h.act('pdfImportCreate').click());
 const s=await h.saved();assert.equal(s.trip.budgetPlan.entries.length,2);assert.equal(s.trip.budgetPlan.total,32500);assert.equal(s.trip.budgetPlan.entries[0].category,'misc');assert.equal(s.trip.budgetPlan.entries[0].paid,null);assert.equal(s.trip.budgetPlan.entries.reduce((n,e)=>n+e.estimate,0),32500);assert.match(s.trip.pdfImportFingerprint,/^[a-f0-9]{64}$/);assert.equal(s.tripArchive.at(-1).trip.name,'QA Goa');
 await h.page.reload();await h.act('entryRecover').click();await h.openBudget();assert.match(await h.txt(),/325\.00/);
});
test('E2E-052','positive','PDF / package only','Total-only quote populates exactly one cost; no invented split; user can skip budget',async h=>{
 const raw=await h.seed();await expectPdf(h,textPdf(packageOnlyBudget));await h.page.locator('.pdf-budget-review > summary').click();assert.equal(await h.page.locator('#pdfBudgetTotal').inputValue(),'450.00');assert.equal(await h.page.locator('.pdf-budget-cost').count(),0);
 await h.page.locator('#pdfIncludeQuote').uncheck();await h.dialog('confirm',/No budget will be created/i,false,()=>h.act('pdfImportCreate').click());assert.equal(await h.raw(),raw);
 await h.page.locator('#pdfIncludeQuote').check();await h.dialog('confirm',/Create this new trip/i,true,()=>h.act('pdfImportCreate').click());const p=(await h.saved()).trip.budgetPlan;assert.equal(p.total,45000);assert.equal(p.entries.length,1);assert.equal(p.entries[0].category,'misc');assert.equal(p.entries[0].estimate,45000);
});
test('E2E-053','negative','PDF / reconciliation','Mismatched values require explicit acknowledgement or alternate package mode, no write on validation failure',async h=>{
 const raw=await h.seed();await expectPdf(h,textPdf(mismatchedBudget));assert.match(await h.page.locator('#pdfBudgetComparison').innerText(),/differ/);await h.act('pdfImportCreate').click();assert.match(await h.page.locator('#pdfImportError').innerText(),/Review the difference/);assert.equal(await h.raw(),raw);
 await h.sel({pdfBudgetMode:'package'});assert.equal(await h.page.locator('#pdfBudgetTotal').inputValue(),'301.00');await h.dialog('confirm',/Create this new trip/i,true,()=>h.act('pdfImportCreate').click());const p=(await h.saved()).trip.budgetPlan;assert.equal(p.entries.length,1);assert.equal(p.entries[0].estimate,30100);
});
test('E2E-054','negative','PDF / repeat file','Exact file re-import with renamed file and edited trip details is rejected',async h=>{
 await h.seed();const bytes=textPdf(packageOnlyBudget);await expectPdf(h,bytes);await h.dialog('confirm',/Create this new trip/i,true,()=>h.act('pdfImportCreate').click());const raw=await h.raw();await openPdf(h,bytes,'renamed-proposal.pdf');await h.fill({pdfTripName:'Different name',pdfDestination:'Different island',pdfStart:'2027-04-10',pdfEnd:'2027-04-12'});await h.act('pdfImportCreate').click();assert.match(await h.page.locator('#pdfImportError').innerText(),/already been imported/);assert.equal(await h.raw(),raw);
});
test('E2E-055','positive','PDF / mobile review','Grouped editable budget stays within narrow viewport and cancellation preserves records',async h=>{
 const raw=await h.seed();await h.page.setViewportSize({width:320,height:839});await expectPdf(h,textPdf(itemisedBudget));await h.page.locator('.pdf-budget-cost').first().locator(':scope > summary').click();await h.page.locator('.pdf-budget-review').getByText('Category totals',{exact:true}).click();assert.ok(await h.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await h.act('pdfImportCancel').click();assert.equal(await h.raw(),raw);
});

/* PR-023A.1: exclusive loopback-only synthetic preview, real application UI and HTTP gateway. */
async function openMock(h){
 const raw=await h.seed();await h.nav('explore');await h.main.getByText('Live destination discovery',{exact:true}).click();await h.fill({discoveryInvite:h.preview.issueInvite()});return raw;
}
test('E2E-056','positive','Mock / search','Synthetic search and details via actual UI and HTTP; no saved-data changes',async h=>{
 const raw=await openMock(h),panel=h.page.locator('#discoveryPanel');assert.match(await panel.innerText(),/LOCAL MOCK PREVIEW/);
 await h.dialog('confirm',/Start a local synthetic Mappls preview/i,true,()=>h.act('discoveryFindRegions').click());
 await h.act('discoverySelectRegion','mock_region_goa').click();await h.act('discoveryFindPlaces').click();
 await h.act('discoveryMockDetails').waitFor();assert.match(await panel.innerText(),/Synthetic test data — not Mappls results/);
 assert.equal(await panel.locator('[data-action=discoverySaveRegion], [data-action=discoverySaveAnchor], [data-action=discoveryPlanVisit]').count(),0);
 await h.act('discoveryMockDetails').click();await panel.getByText(/Synthetic results only/).waitFor();
 assert.equal(await panel.locator('[data-action=discoveryMockDetails]').count(),0);assert.equal(await h.raw(),raw);
 assert.equal(await h.page.evaluate(async()=>('caches' in window?(await caches.keys()).length:0)),0);
 await h.act('discoveryDisconnect').click();await panel.locator('#discoveryInvite').waitFor();assert.equal(await h.raw(),raw);
});
test('E2E-057','negative','Mock / consent','Declining preview sends no session exchange or discovery request',async h=>{
 const raw=await openMock(h),requests=[];h.page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/v1/'))requests.push(r.url());});
 await h.dialog('confirm',/Start a local synthetic Mappls preview/i,false,()=>h.act('discoveryFindRegions').click());
 await h.page.locator('#discoveryPanel').getByText('Preview not started.',{exact:true}).waitFor();assert.deepEqual(requests,[]);assert.equal(await h.raw(),raw);
});
test('E2E-058','positive','Mock / mobile','Narrow viewport renders synthetic results; leaving Explore clears session and retains data',async h=>{
 await h.page.setViewportSize({width:320,height:839});const raw=await openMock(h);
 await h.dialog('confirm',/Start a local synthetic Mappls preview/i,true,()=>h.act('discoveryFindRegions').click());await h.act('discoverySelectRegion','mock_region_goa').click();await h.act('discoveryFindPlaces').click();await h.act('discoveryMockDetails').waitFor();
 assert.ok(await h.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await h.nav('privacy');await h.nav('explore');await h.main.getByText('Live destination discovery',{exact:true}).click();assert.equal(await h.page.locator('#discoveryInvite').count(),1);assert.equal(await h.act('discoveryMockDetails').count(),0);assert.equal(await h.raw(),raw);
});

/* PR-021D.1 synthetic quote + review and mobile UI. */
test('E2E-059','positive','PDF / tax','Supplier subtotal and TCS-inclusive quote separated; discrepancy acknowledged, no payment fabricated',async h=>{
 const raw=await h.seed();const pdf=[['Travel Dates Mar 10, 2027 - Mar 12, 2027','Destination QA Island','Number of Travellers 3','Price Quote','1 Hotels INR 100.00','2 Activities INR 200.00','3 Total INR 299.00','Note:','Your total amount including TCS is INR 305.00.','Day 1: QA Tour']];
 await expectPdf(h,textPdf(pdf));assert.equal(await h.page.locator('#pdfBudgetTotal').inputValue(),'305.00');assert.match(await h.page.locator('#pdfBudgetComparison').innerText(),/1\.00.*305\.00/);
 await h.page.locator('#pdfBudgetAck').check();await h.dialog('confirm',/Create this new trip/i,true,()=>h.act('pdfImportCreate').click());const p=(await h.saved()).trip.budgetPlan;assert.equal(p.total,30500);assert.equal(p.baseline.known,30600);assert.ok(p.entries.every(e=>e.paid===null));assert.equal(p.entries.length,3);assert.notEqual(await h.raw(),raw);
 await h.openBudget();await h.main.locator('.budget-advanced > summary').click();assert.match(await h.txt(),/305\.00/);assert.match(await h.txt(),/Budget breakdown/);assert.equal(await h.main.locator('.budget-category').count(),6);assert.equal(await h.main.locator('.budget-category[open]').count(),0);
 await h.nav('explore');assert.equal(await h.main.locator('.budget-summary').count(),0);
});
test('E2E-060','positive','Legacy package / mobile','Old PDF budget reconciled explicitly in place, category coverage survives refresh',async h=>{
 const f=fixture();f.trip.pdfImportFingerprint='b'.repeat(64);f.trip.budgetPlan={version:1,currency:'INR',total:30000,originalTotal:30000,reserve:0,entries:[{id:'hotel-cost',label:'Hotels',category:'stay',date:'',link:'',anchor:'',estimate:30000,paid:10000,refund:0,status:'open',basis:null}],options:[],baseline:null,reference:false};
 await h.seed(f);await h.openBudget();await h.main.locator('.budget-advanced > summary').click();await h.act('budgetPackage').click();await h.fill({packageBase:'299',packageInclusive:'305'});await h.sel({'packageCover-0':'hotel-cost'});await h.page.locator('#packageAddTcs').check();await h.page.locator('#packageSetLimit').check();
 await h.dialog('confirm',/estimated TCS cost/i,true,()=>h.btn('Save').click());const p=(await h.saved()).trip.budgetPlan;assert.equal(p.entries.length,2);assert.deepEqual(p.entries[0],f.trip.budgetPlan.entries[0]);assert.equal(p.packageReview.coverage.length,1);assert.equal(p.baseline.known,30600);
 await h.page.reload();await h.act('entryRecover').click();await h.openBudget();await h.main.locator('.budget-advanced > summary').click();assert.match(await h.txt(),/1 itinerary item\(s\) covered/);for(const width of [320,390,768,1280]){await h.page.setViewportSize({width,height:839});assert.ok(await h.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
});
test('E2E-061','positive','Explore / budget UX','Explore discovery and saved places remain available without displaying budget',async h=>{
 const raw=await h.seed();await h.budget();const before=await h.raw();await h.nav('explore');assert.equal(await h.main.locator('.budget-summary').count(),0);assert.ok(await h.main.locator('#exploreDestination').isVisible());assert.ok(await h.main.getByRole('button',{name:/Saved places/}).isVisible());await h.nav('trip');assert.ok(await h.act('budgetOpen').isVisible());assert.equal(await h.raw(),before);assert.notEqual(raw,before);
});

/* PR-021D.2 — isolated synthetic payment and compact-category workflows. */
const settleFixture=(legacy=false)=>{const f=fixture();f.trip.budgetPlan={version:1,currency:'INR',total:300000,originalTotal:300000,reserve:0,entries:[{id:'flight-total',label:'QA flights',category:'transport',date:'',link:'',anchor:'',estimate:200000,paid:null,refund:0,status:'open',basis:null}],options:[],baseline:null,reference:false};if(legacy)f.trip.budgetPlan.entries.push({id:'legacy-paid',label:'QA outbound',category:'transport',date:'2027-01-10',link:'',anchor:'',estimate:80000,paid:80000,refund:0,status:'settled',basis:null});return f;};
const openTransport=h=>h.main.locator('.budget-category.budget-category--transport > summary').click();
const enterPayment=async(h,label,amount)=>{await h.act('budgetExpense').click();await h.act('budgetPay').click();await h.sel({budgetPaymentParent:'flight-total'});await h.fill({budgetPaymentLabel:label,budgetPaymentAmount:amount,budgetPaymentDate:'2027-01-10'});};
test('E2E-062','positive','Settlement / mobile','Record partial payment, add extra cost, verify compact totals and persistence',async h=>{
 await h.seed(settleFixture());await h.openBudget();assert.equal(await h.main.locator('.budget-category').count(),6);assert.equal(await h.main.locator('.budget-category[open]').count(),0);await enterPayment(h,'QA first payment','800');await h.dialog('confirm',/Record .* against QA flights/i,true,()=>h.btn('Save').click());let p=(await h.saved()).trip.budgetPlan;assert.equal(p.entries.length,2);assert.equal(p.settlements[0].estimateId,'flight-total');assert.match(await h.txt(),/2,000\.00/);assert.match(await h.txt(),/1,200\.00/);await h.act('budgetExpense').click();await h.act('budgetAdd').click();await h.sel({budgetCategory:'transport'});await h.fill({budgetLabel:'QA extra car',budgetEstimate:'150',budgetPaid:'0',budgetRefund:'0'});await h.btn('Save').click();assert.match(await h.txt(),/2,150\.00/);assert.match(await h.txt(),/1,350\.00/);await openTransport(h);assert.match(await h.txt(),/QA first payment/);assert.match(await h.txt(),/QA extra car/);for(const width of [320,390,768,1280]){await h.page.setViewportSize({width,height:839});assert.ok(await h.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}const saved=await h.raw();await h.page.reload();await h.act('entryRecover').click();await h.openBudget();assert.match(await h.txt(),/2,150\.00/);assert.equal(await h.raw(),saved);assert.equal(await h.main.locator('.budget-category[open]').count(),0);
});
test('E2E-063','positive','Legacy settlement','Reclassify existing payment with explicit confirmation, preserve original rows and prevent parent deletion',async h=>{
 const f=settleFixture(true);await h.seed(f);await h.openBudget();assert.match(await h.txt(),/2,800\.00/);await openTransport(h);await h.act('budgetReclass','legacy-paid').click();await h.sel({budgetPaymentParent:'flight-total'});await h.dialog('confirm',/Count QA outbound as a payment/i,true,()=>h.btn('Save').click());const after=await h.saved();assert.deepEqual(after.trip.budgetPlan.entries,f.trip.budgetPlan.entries);assert.match(await h.txt(),/2,000\.00/);assert.match(await h.txt(),/1,200\.00/);await openTransport(h);await h.dialog('alert',/estimate has linked payments/i,true,()=>h.act('budgetDeleteEntry','flight-total').click());assert.deepEqual((await h.saved()).trip.budgetPlan,after.trip.budgetPlan);
});
test('E2E-064','negative','Settlement','Duplicate and cancelled payments make no writes; revise existing estimate separately',async h=>{
 await h.seed(settleFixture());await h.openBudget();await enterPayment(h,'QA first payment','800');await h.dialog('confirm',/Record .* against QA flights/i,true,()=>h.btn('Save').click());const raw=await h.raw();await enterPayment(h,'QA first payment','800');await h.dialog('alert',/matching payment record already exists/i,true,()=>h.btn('Save').click());assert.equal(await h.raw(),raw);await h.btn('Cancel').click();await enterPayment(h,'QA next payment','400');await h.dialog('confirm',/Record .* against QA flights/i,false,()=>h.btn('Save').click());assert.equal(await h.raw(),raw);await h.btn('Cancel').click();await h.act('budgetExpense').click();await h.act('budgetRevise').click();await h.sel({budgetPaymentParent:'flight-total'});await h.fill({budgetRevisedEstimate:'2400'});await h.dialog('confirm',/Revise the estimate/i,true,()=>h.btn('Save').click());assert.match(await h.txt(),/2,400\.00/);assert.match(await h.txt(),/1,600\.00/);assert.equal((await h.saved()).trip.budgetPlan.entries[1].paid,80000);
});

/* PR-021D.3 — payment state repair, actual markup safety and saved data. */
const partialFixture=(paid=80000,status='settled')=>{const f=settleFixture();Object.assign(f.trip.budgetPlan.entries[0],{paid,status});return f;};
test('E2E-065','positive','Payment status / mobile','Legacy settled partial shows original category estimate and actual outstanding, no writes on reload',async h=>{
 await h.seed(partialFixture());const raw=await h.raw();await h.openBudget();const category=h.main.locator('.budget-category--transport');assert.match(await category.locator('summary').innerText(),/2,000\.00/);await openTransport(h);assert.match(await category.innerText(),/Partially paid/);assert.match(await category.innerText(),/Outstanding INR\s1,200\.00/);assert.match(await category.innerText(),/Previously marked settled/);for(const width of [320,390,768,1280]){await h.page.setViewportSize({width,height:839});assert.ok(await h.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}assert.equal(await h.raw(),raw);await h.page.reload();await h.act('entryRecover').click();await h.openBudget();await openTransport(h);assert.match(await category.innerText(),/Partially paid/);assert.equal(await h.raw(),raw);
});
test('E2E-066','positive','Payment status / final cost','Explicitly confirm a lower final cost, preserve original estimate, decline safely then persist confirmation',async h=>{
 const f=partialFixture();await h.seed(f);await h.openBudget();await openTransport(h);const raw=await h.raw();await h.dialog('confirm',/Confirm final cost for QA flights/i,false,()=>h.act('budgetConfirmFinalCost','flight-total').click());assert.equal(await h.raw(),raw);await h.dialog('confirm',/Confirm final cost for QA flights/i,true,()=>h.act('budgetConfirmFinalCost','flight-total').click());const p=(await h.saved()).trip.budgetPlan;assert.deepEqual(p.entries,f.trip.budgetPlan.entries);assert.equal(p.finalCosts[0].paid,80000);await openTransport(h);assert.match(await h.txt(),/Fully paid/);assert.match(await h.txt(),/Final cost INR\s800\.00/);assert.match(await h.txt(),/Estimated INR\s2,000\.00/);const saved=await h.raw();await h.page.reload();await h.act('entryRecover').click();await h.openBudget();await openTransport(h);assert.match(await h.txt(),/Fully paid/);assert.equal(await h.raw(),saved);
});
test('E2E-067','positive','Payment status / extra expenses','Direct actual entry automatically shows partial, more payment becomes fully paid, extra transport stays separate',async h=>{
 await h.seed(partialFixture(0,'open'));await h.openBudget();await openTransport(h);assert.match(await h.txt(),/Not paid/);await h.act('budgetEdit','flight-total').click();assert.equal(await h.page.locator('#budgetStatus').inputValue(),'open');await h.fill({budgetPaid:'800'});await h.btn('Save').click();await openTransport(h);assert.match(await h.txt(),/Partially paid/);assert.match(await h.txt(),/1,200\.00/);await h.act('budgetPay','flight-total').click();await h.fill({budgetPaymentLabel:'QA balance',budgetPaymentAmount:'1200',budgetPaymentDate:'2027-01-10'});await h.dialog('confirm',/Record .* against QA flights/i,true,()=>h.btn('Save').click());await openTransport(h);assert.match(await h.txt(),/Fully paid/);await h.act('budgetExpense').click();await h.act('budgetAdd').click();await h.sel({budgetCategory:'transport'});await h.fill({budgetLabel:'QA taxi',budgetEstimate:'150',budgetPaid:'0',budgetRefund:'0'});await h.btn('Save').click();assert.match(await h.txt(),/2,150\.00/);await openTransport(h);assert.match(await h.txt(),/QA taxi/);assert.match(await h.txt(),/Outstanding estimate INR\s150\.00/);
});
test('E2E-068','negative','Payment status / security','Legacy ambiguous status edit defaults to automatic, confirmation is explicit and cancelled edits preserve bytes',async h=>{
 await h.seed(partialFixture());await h.openBudget();await openTransport(h);const raw=await h.raw();await h.act('budgetEdit','flight-total').click();assert.equal(await h.page.locator('#budgetStatus').inputValue(),'open');await h.sel({budgetStatus:'settled'});await h.dialog('confirm',/Confirm final cost for QA flights/i,false,()=>h.btn('Save').click());assert.equal(await h.raw(),raw);await h.btn('Cancel').click();await openTransport(h);assert.match(await h.txt(),/Partially paid/);assert.equal(await h.raw(),raw);
});
/* PR-021D.4 — real responsive rendering and contextual review. */
test('E2E-069','positive','Travel costs / mobile','Five key figures, no extra analytical cards; edit controls and payments remain available',async h=>{
 await h.seed(partialFixture());const raw=await h.raw();await h.openBudget();const primary=h.main.locator('.journey-budget-summary > .budget-metrics');
 assert.deepEqual(await primary.locator('small').allTextContents(),['Budget limit','Estimated trip cost','Spent so far','Estimated amount to pay','Budget comparison']);
 assert.match(await primary.innerText(),/2,000\.00/);assert.match(await primary.innerText(),/800\.00/);assert.match(await primary.innerText(),/1,200\.00/);
 assert.equal(await h.main.locator('.journey-budget-review').count(),0);
 assert.equal(await h.main.locator('.journey-budget-calculation,.journey-budget-breakdown').count(),0);assert.match(await primary.innerText(),/Pending cost review/);
 await h.main.locator('.budget-advanced > summary').click();await h.main.locator('.budget-management details > summary').click();assert.ok(await h.act('budgetBaseline').isVisible());assert.ok(await h.act('budgetRemove').isVisible());await openTransport(h);assert.ok(await h.act('budgetPay','flight-total').isVisible());assert.equal(await h.raw(),raw);
});
test('E2E-070','positive','Travel costs / responsive','Real mobile amounts do not break digits; no overflow in budget or trip-review cards',async h=>{
 const f=partialFixture(12345678,'open');f.trip.budgetPlan.entries[0].estimate=87654321;f.trip.budgetPlan.total=99999999;f.trip.budgetPlan.originalTotal=99999999;await h.seed(f);await h.openBudget();const raw=await h.raw();
 await h.main.locator('.budget-advanced > summary').click();await openTransport(h);
 const check=async()=>{for(const width of [320,360,390,412,768,1280]){await h.page.setViewportSize({width,height:839});const result=await h.page.evaluate(()=>{const amounts=[...document.querySelectorAll('.budget-metric b')].filter(e=>e.getClientRects().length);return {overflow:document.documentElement.scrollWidth>innerWidth+1,split:amounts.some(e=>{const n=e.firstChild;if(!n||n.nodeType!==3)return false;const match=/[\d,]+\.\d{2}/.exec(n.textContent);if(!match)return false;const range=document.createRange();range.setStart(n,match.index);range.setEnd(n,match.index+match[0].length);return range.getClientRects().length>1})}});assert.deepEqual(result,{overflow:false,split:false},'viewport '+width)}};
 await check();await h.nav('review');await h.main.locator('.journey-review-summary > summary').click();await h.main.locator('.journey-budget-review > summary').click();assert.match(await h.txt(),/Your trip is not closed/);await check();assert.equal(await h.raw(),raw);
});
test('E2E-071','positive','Travel cost review','Completed and settled shows final trip cost and where spent; no final comparison on budget page',async h=>{
 const f=partialFixture(200000,'settled');f.activities=[];f.trip.lifecycle='completed';await h.seed(f);const raw=await h.raw();await h.openBudget();assert.deepEqual(await h.main.locator('.journey-budget-summary > .budget-metrics small').allTextContents(),['Budget limit','Total trip cost','Saved vs budget']);assert.equal(await h.main.getByText('Under original budget',{exact:true}).count(),0);
 await h.nav('review');await h.main.locator('.journey-review-summary > summary').click();assert.match(await h.txt(),/Under original budget/);await h.main.locator('.trip-cost-review').getByText('Where you spent',{exact:true}).click();assert.match(await h.txt(),/Transport[\s\S]*Paid INR\s*2,000\.00/);assert.equal(await h.raw(),raw);
});
/* PR-021D.5 — final consolidation and accessible edit flow. */
test('E2E-072','positive','Consolidated budget','Current limit and projected difference visible, edit limit safely across mobile widths',async h=>{
 const f=partialFixture(80000,'open');f.activities=[];f.trip.budgetPlan.total=250000;await h.seed(f);await h.openBudget();const raw=await h.raw();const primary=h.main.locator('.journey-budget-summary > .budget-metrics');
 assert.match(await primary.innerText(),/Expected under budget[\s\S]*500\.00/);assert.doesNotMatch(await primary.innerText(),/Saved vs budget/);
 const manage=h.main.locator('.budget-advanced');assert.equal(await manage.getAttribute('open'),null);assert.equal(await h.act('budgetSetup').isVisible(),false);await manage.locator(':scope > summary').click();assert.ok(await h.act('budgetSetup').isVisible());for(const width of [320,390,768,1280]){await h.page.setViewportSize({width,height:839});assert.ok(await h.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))}
 await h.act('budgetSetup').click();await h.fill({budgetTotal:'1500'});await h.btn('Cancel').click();assert.equal(await h.raw(),raw);await manage.locator(':scope > summary').click();await h.act('budgetSetup').click();await h.fill({budgetTotal:'1500'});await h.btn('Save').click();assert.match(await primary.innerText(),/Expected over budget[\s\S]*500\.00/);assert.deepEqual((await h.saved()).trip.budgetPlan.entries,f.trip.budgetPlan.entries);
});
test('E2E-073','negative','Consolidated budget','Missing payment or costs do not promise savings; no hidden duplicate analysis or package action',async h=>{
 await h.seed(partialFixture(null,'open'));const raw=await h.raw();await h.openBudget();const primary=h.main.locator('.journey-budget-summary');assert.match(await primary.innerText(),/Pending cost review/);assert.doesNotMatch(await primary.innerText(),/Expected under budget|Saved vs budget/);assert.equal(await h.main.locator('.journey-budget-calculation,.journey-budget-breakdown').count(),0);assert.equal(await h.raw(),raw);
});
test('E2E-074','positive','Consolidated budget / final','Closed settled trip compares current limit on budget and original limit in review',async h=>{
 const f=partialFixture(200000,'settled');f.activities=[];f.trip.lifecycle='completed';f.trip.budgetPlan.total=190000;await h.seed(f);const raw=await h.raw();await h.openBudget();assert.match(await h.main.locator('.journey-budget-summary').innerText(),/Above budget[\s\S]*100\.00/);await h.nav('review');await h.main.locator('.journey-review-summary > summary').click();assert.match(await h.txt(),/Under original budget[\s\S]*1,000\.00/);assert.equal(await h.raw(),raw);
});

/* PR-022A: pilot reporting is existing UI, not a new navigation surface. */
test('E2E-075','positive','Pilot readiness / privacy','Existing report preview at phone width stays local; changed draft invalidates preview and leaving can be cancelled',async h=>{
 await h.seed();const raw=await h.raw();await h.page.setViewportSize({width:390,height:839});await h.nav('feedback');await h.act('openPilot','issue').click();
 await h.sel({pilotKind:'issue',pilotScreen:'trip'});await h.fill({pilotSummary:'QA pilot task',pilotDetails:'Synthetic navigation observation'});
 const optional=h.main.locator('.pilot-extra');const device=h.page.locator('#pilotDevice'),severity=h.page.locator('#pilotSeverity');
 assert.equal(await optional.getAttribute('open'),null);assert.equal(await device.isVisible(),false);assert.equal(await severity.isVisible(),false);
 await optional.locator(':scope > summary').click();
 assert.ok(await device.isVisible());assert.ok(await severity.isVisible());await h.sel({pilotDevice:'android',pilotSeverity:'major'});
 await h.btn('Review report').click();const report=h.page.locator('#pilotPreviewText');assert.ok(await report.isVisible());assert.match(await report.inputValue(),/Synthetic navigation observation/);assert.match(await report.inputValue(),/Device: Android phone\/tablet/);assert.match(await report.inputValue(),/Impact: Task difficult or incorrect/);assert.doesNotMatch(await report.inputValue(),/QA Goa|qa-trip|QA private note/);assert.equal(await h.raw(),raw);
 await h.fill({pilotDetails:'Updated synthetic report'});assert.equal(await h.page.locator('#pilotPreviewPanel').isVisible(),false);assert.equal(await h.raw(),raw);
 await h.dialog('confirm',/Leave this unsent pilot report/i,false,()=>h.nav('home'));assert.match(await h.txt(),/Pilot help & reports/);
 await h.dialog('confirm',/Leave this unsent pilot report/i,true,()=>h.nav('home'));assert.doesNotMatch(await h.txt(),/Pilot help & reports/);assert.equal(await h.raw(),raw);
});

/* PR-022B: the exact fictional operator-kit exercise through the existing mobile UI. */
test('E2E-076','positive','Pilot exercise / PDF-budget','Fictional PDF review, partial payment, separate taxi and persistence use unchanged trip and budget UI',async h=>{
 const {pilotPdf,expected}=require('./pr022b-trip-fixture.cjs');
 const before=await h.seed();await h.page.setViewportSize({width:390,height:839});await expectPdf(h,pilotPdf());
 assert.equal(await h.page.locator('#pdfDestination').inputValue(),expected.destination);assert.equal(await h.page.locator('#pdfStart').inputValue(),expected.start);assert.equal(await h.page.locator('#pdfEnd').inputValue(),expected.end);assert.equal(await h.page.locator('#pdfTravellerCount').inputValue(),expected.travellers);
 assert.equal(await h.page.locator('#pdfBudgetTotal').inputValue(),'18000.00');assert.equal(await h.raw(),before);
 await h.dialog('confirm',/Create this new trip from the reviewed PDF/i,true,()=>h.act('pdfImportCreate').click());
 let saved=await h.saved(),p=saved.trip.budgetPlan;
 assert.equal(p.total,expected.trip);assert.equal(p.entries.length,3);assert.deepEqual(Object.fromEntries(p.entries.map(e=>[e.category,e.estimate])),expected.totals);assert.ok(p.entries.every(e=>e.paid===null));
 assert.equal(saved.tripArchive.at(-1).trip.name,'QA Goa');assert.equal(saved.tripArchive.at(-1).trip.id,'qa-trip');
 const parent=p.entries.find(e=>e.category==='transport');assert.ok(parent);
 await h.openBudget();await h.act('budgetExpense').click();await h.act('budgetPay').click();await h.sel({budgetPaymentParent:parent.id});await h.fill({budgetPaymentLabel:'Pilot partial transfer payment',budgetPaymentAmount:'4000',budgetPaymentDate:expected.start});
 await h.dialog('confirm',/Record .* against Transfers/i,true,()=>h.btn('Save').click());p=(await h.saved()).trip.budgetPlan;
 assert.equal(p.settlements.length,1);assert.equal(p.settlements[0].estimateId,parent.id);assert.equal(p.entries.find(e=>e.id===parent.id).estimate,expected.totals.transport);assert.equal(p.entries.find(e=>e.id===p.settlements[0].paymentId).paid,expected.partial);
 const primary=h.main.locator('.journey-budget-summary > .budget-metrics');
 assert.match(await primary.innerText(),/Estimated trip cost[\s\S]*18,000\.00/);assert.match(await primary.innerText(),/Estimated amount to pay[\s\S]*14,000\.00/);
 await h.act('budgetExpense').click();await h.act('budgetAdd').click();await h.sel({budgetCategory:'transport'});await h.fill({budgetLabel:'Extra taxi',budgetEstimate:'500',budgetPaid:'0',budgetRefund:'0'});await h.btn('Save').click();
 p=(await h.saved()).trip.budgetPlan;assert.equal(p.total,expected.trip);assert.equal(p.entries.find(e=>e.label==='Extra taxi').estimate,expected.extra);assert.equal(p.settlements.length,1);
 assert.match(await primary.innerText(),/Estimated trip cost[\s\S]*18,500\.00/);assert.match(await primary.innerText(),/Estimated amount to pay[\s\S]*14,500\.00/);
 await openTransport(h);assert.match(await h.main.locator('.budget-category--transport').innerText(),/Outstanding estimate INR\s*6,500\.00/);
 const raw=await h.raw();await h.nav('explore');assert.equal(await h.main.locator('.budget-summary').count(),0);await h.page.reload();await h.act('entryRecover').click();await h.openBudget();assert.match(await primary.innerText(),/18,500\.00/);assert.equal(await h.raw(),raw);
});

/* PR-022B.1: phone lifecycle acceptance, using only fictional data. */
function pastJourneyFixture(){const f=fixture();f.trip.startDate='2027-01-05';f.trip.endDate='2027-01-10';f.activities[0].dayDate='2027-01-05';f.activities[0].status='Completed';return f;}
test('E2E-077','positive','TC-001 / Returning Home','My journeys is collapsed on return; keyboard expansion and direct history work at phone and desktop widths',async h=>{
 const raw=await h.seed();for(const width of [320,390,768,1280]){await h.page.setViewportSize({width,height:820});await h.nav('home');const detail=h.main.locator('.journey-hub > details');assert.equal(await detail.getAttribute('open'),null);const summary=detail.locator(':scope > summary');await summary.scrollIntoViewIfNeeded();await summary.focus();await h.page.keyboard.press('Enter');assert.notEqual(await detail.getAttribute('open'),null);assert.equal(await detail.locator('.journey-category').count(),1);assert.equal(await h.act('openJourneys').isVisible(),true);await h.nav('trip');await h.nav('home');assert.equal(await detail.getAttribute('open'),null);assert.equal(await h.main.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true,'Home horizontal overflow at '+width);}
 await h.act('openJourneys').click();assert.match(await h.txt(),/QA Goa/);assert.equal(await h.raw(),raw);
});
test('E2E-078','positive','TC-003 / Post-trip review','No ended-journey hero; review cue appears through day seven, expires on day eight, saved history remains',async h=>{
 await h.page.setViewportSize({width:390,height:820});const raw=await h.seed(pastJourneyFixture());assert.equal(await h.main.locator('.journey-hero').count(),0);assert.match(await h.txt(),/How was your trip\?/);await h.act('reviewJourney','-1').click();assert.equal(await h.page.locator('#retroTrip').inputValue(),'qa-trip');
 // Selecting a trip for review creates an unsaved draft. Exercise the actual
 // discard protection before checking the day-seven Home cue.
 assert.match(await h.txt(),/Review your trip/);await h.page.clock.setFixedTime(new Date('2027-01-17T04:45:00Z'));
 await h.dialog('confirm',/Discard unsaved changes/i,false,()=>h.nav('home'));assert.match(await h.txt(),/Review your trip/);assert.equal(await h.raw(),raw);
 await h.dialog('confirm',/Discard unsaved changes/i,true,()=>h.nav('home'));assert.match(await h.txt(),/How was your trip\?/);await h.page.clock.setFixedTime(new Date('2027-01-18T04:45:00Z'));await h.nav('trip');await h.nav('home');assert.doesNotMatch(await h.txt(),/How was your trip\?/);await h.act('openJourneys').click();await h.act('selectJourneyCategory','past').click();await h.act('viewJourney','-1').click();assert.match(await h.txt(),/QA Goa/);assert.equal(await h.act('reviewJourney','-1').isVisible(),true);assert.equal(await h.raw(),raw);
});
test('E2E-079','negative','TC-004 / Past itinerary','Day and all-days view hide routine mutations, while budget and deliberate historical correction stay accessible',async h=>{
 await h.page.setViewportSize({width:390,height:820});const raw=await h.seed(pastJourneyFixture());await h.nav('trip');await h.page.locator('#daySelect').selectOption('0');assert.match(await h.txt(),/Past journey/);assert.match(await h.txt(),/Hotel check-in/);for(const a of ['openManualForDay','openPlanBSlot','setActivityDone','deleteActivityByIndex','editActivityByIndex','generateItinerary'])assert.equal(await h.main.locator('[data-action="'+a+'"]').count(),0,a);
 await h.main.locator('.activity-options summary').click();assert.equal(await h.act('historicalCorrectOutcome','0').isVisible(),true);await h.dialog('prompt',/Correct actual outcome/,false,()=>h.act('historicalCorrectOutcome','0').click());assert.equal(await h.raw(),raw);await h.act('setTripView','overview').click();assert.equal(await h.main.locator('[data-action="openItineraryOptimizer"]').count(),0);await h.act('setTripView','settings').click();assert.equal(await h.act('historicalCorrectDetails').isVisible(),true);await h.dialog('confirm',/Correct saved trip details/,false,()=>h.act('historicalCorrectDetails').click());assert.equal(await h.page.locator('#tripName').count(),0);await h.act('budgetOpen').click();assert.match(await h.txt(),/Trip budget/);assert.equal(await h.raw(),raw);
});
test('E2E-080','positive','TC-002 / Journey priorities','Create explicit link, retain after reload and separate past journey task from recurring commitment',async h=>{
 await h.page.setViewportSize({width:390,height:820});await h.seed();await h.nav('priorities');await h.act('priorityNew').click();await h.fill({priorityTitle:'QA journey-only task',priorityDate:'2027-01-10'});await h.sel({priorityRecurrence:'once',priorityJourney:'qa-trip'});await h.btn('Save priority').click();const before=await h.saved();assert.equal(before.priorities.at(-1).journeyId,'qa-trip');assert.equal(before.priorities.at(-1).travelRelevant,true);assert.equal(Object.hasOwn(before.priorities[0],'journeyId'),false);
 await h.page.clock.setFixedTime(new Date('2027-01-13T04:45:00Z'));await h.page.reload();await h.act('entryRecover').click();await h.nav('priorities');assert.match(await h.txt(),/Past journey priorities \(1\)/);assert.match(await h.txt(),/Active priorities \(1\)/);const summary=h.main.locator('details > summary').filter({hasText:/^Past journey priorities \(1\) · 1 to review$/});assert.equal(await summary.count(),1);const details=summary.locator('..');await summary.click();assert.notEqual(await details.getAttribute('open'),null);assert.match(await details.innerText(),/QA journey-only task/);assert.match(await details.innerText(),/QA Goa/);await h.act('openPriorityToday').click();assert.doesNotMatch(await h.txt(),/QA journey-only task/);assert.match(await h.txt(),/QA family call/);assert.deepEqual(await h.saved(),before);
});
test('E2E-081','positive','TC-004 / Create new after past','Cancel new trip retains original; confirm creates new workspace and archives previous records without loss',async h=>{
 const f=pastJourneyFixture();await h.seed(f);const raw=await h.raw();await h.main.locator('.home-plan > details > summary').click();await h.dialog('confirm',/Start a new trip/,false,()=>h.act('chooseIntent','plan').click());assert.equal(await h.raw(),raw);await h.dialog('confirm',/Start a new trip/,true,()=>h.act('chooseIntent','plan').click());const saved=await h.saved();assert.equal(saved.tripArchive.length,1);assert.equal(saved.tripArchive[0].trip.id,f.trip.id);assert.deepEqual(saved.tripArchive[0].activities,f.activities);assert.deepEqual(saved.priorities,f.priorities);assert.equal(saved.activities.length,0);assert.equal(await h.page.locator('#tripName').isVisible(),true);
});
test('E2E-082','positive','TC-001–004 / Offline recovery','New public shell retains saved journey and linked history offline, with read-only itinerary and compact home',async h=>{
 const f=pastJourneyFixture();f.priorities.push({...f.priorities[0],id:'priority-trip',title:'QA historical commitment',recurrence:'once',journeyId:'qa-trip',dueDate:'2027-01-09'});const raw=await h.seed(f);assert.equal(h.preview,undefined,'offline lifecycle must use the public shell, not mock preview');assert.equal(new URL(h.page.url()).pathname,'/travel-companion-prototype/');await preparePlatform(h);const pack=await offlineCache(h);assert.equal(pack.names.length,1);assert.equal(pack.urls.length,10);await closePlatform(h);await h.page.context().setOffline(true);await h.page.reload({waitUntil:'domcontentloaded'});await h.act('entryRecover').click();assert.equal(await h.page.locator('html').getAttribute('data-offline-shell'),'true');assert.equal(await h.main.locator('.journey-hub > details').getAttribute('open'),null);assert.equal(await h.main.locator('.journey-hero').count(),0);await h.nav('trip');assert.match(await h.txt(),/Past journey/);assert.equal(await h.main.locator('[data-action="openManualForDay"]').count(),0);await h.nav('priorities');assert.match(await h.txt(),/Past journey priorities \(1\)/);assert.equal(await h.raw(),raw);await h.page.context().setOffline(false);await h.page.reload();await h.act('entryRecover').click();assert.equal(await h.raw(),raw);
});


/* PR-022B.2 real-browser acceptance. */
test('E2E-083','positive','TC-006 / Home groups','Returning Home shows three task groups; each expands by choice; widths do not overflow',async h=>{
 const raw=await h.seed();for(const width of [320,390,768,1280]){await h.page.setViewportSize({width,height:820});await h.nav('home');
 for(const cls of ['home-plan','home-priorities','journey-hub']){const d=h.main.locator('.'+cls+' > details');assert.equal(await d.count(),1);assert.equal(await d.getAttribute('open'),null);await d.locator(':scope > summary').click();assert.notEqual(await d.getAttribute('open'),null);await d.locator(':scope > summary').click();}
 assert.equal(await h.main.evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);assert.equal(await h.raw(),raw);await h.nav('trip');}
 await h.nav('home');await h.main.locator('.home-plan > details > summary').click();assert.equal(await h.act('chooseIntent','plan').isVisible(),true);await h.main.locator('.home-priorities > details > summary').click();assert.equal(await h.act('openPriorityToday').isVisible(),true);assert.equal(await h.raw(),raw);
});
test('E2E-084','negative','TC-005 / Manage current journey','Home shows management beside the same trip and Trip places it immediately above tabs; cancel preserves all records',async h=>{
 const f=fixture();f.tripArchive=[{trip:{...f.trip,id:'qa-other',name:'Other synthetic trip'},activities:[],archivedAt:'2027-01-08'}];const raw=await h.seed(f);await h.page.setViewportSize({width:390,height:820});
 const hero=h.main.locator('.home-current-journey');assert.match(await hero.innerText(),/QA Goa/);await hero.getByRole('button',{name:'Manage journey'}).click();assert.match(await h.txt(),/QA Goa/);assert.doesNotMatch(await h.txt(),/Other synthetic trip/);await h.main.locator('details > summary').filter({hasText:/^Manage journey$/}).click();
 const complete=h.main.locator('[data-action="journeyLifecycle"][data-arg="qa-trip"][data-arg2="completed"]');assert.equal(await complete.isVisible(),true);await h.dialog('confirm',/Mark this trip completed/i,false,()=>complete.click());assert.equal(await h.raw(),raw);
 await h.nav('trip');const manage=h.main.locator('details > summary').filter({hasText:/^Manage journey$/});assert.equal(await manage.evaluate(e=>!!(e.compareDocumentPosition(document.querySelector('[aria-label="Trip views"]'))&Node.DOCUMENT_POSITION_FOLLOWING)),true);assert.equal(await h.raw(),raw);
});
test('E2E-085','positive','TC-007 / Historical activity outcomes','Completed trip shows real statuses but no aggregate done claim; history and saved data unchanged',async h=>{
 const f=pastJourneyFixture();f.trip.lifecycle='completed';f.activities=['Completed','Skipped','Postponed','Planned'].map((status,i)=>({...f.activities[0],id:'mix-'+i,title:'QA outcome '+status,status,startTime:'0'+(i+6)+':00'}));const raw=await h.seed(f);await h.page.setViewportSize({width:390,height:820});assert.equal(await h.main.locator('.journey-hero').count(),0);
 await h.nav('trip');await h.page.locator('#daySelect').selectOption('0');assert.match(await h.txt(),/4 saved activities/);for(const status of ['Completed','Skipped','Postponed','Planned'])assert.match(await h.txt(),new RegExp('QA outcome '+status));assert.doesNotMatch(await h.txt(),/\d+ of \d+ done|\d+ done/);await h.act('setTripView','overview').click();assert.match(await h.txt(),/4 saved activities/);await h.nav('home');await h.act('openJourneys').click();await h.act('selectJourneyCategory','completed').click();await h.act('viewJourney','-1').click();assert.match(await h.txt(),/Completed journey · saved activity outcomes/);assert.equal(await h.raw(),raw);
});
test('E2E-086','positive','TC-005–007 / Offline Home','Public offline shell exposes all three groups and current journey; navigation preserves original bytes',async h=>{
 const raw=await h.seed();assert.equal(h.preview,undefined);await preparePlatform(h);await closePlatform(h);await h.page.context().setOffline(true);await h.page.reload({waitUntil:'domcontentloaded'});await h.act('entryRecover').click();assert.equal(await h.page.locator('html').getAttribute('data-offline-shell'),'true');
 for(const cls of ['home-plan','home-priorities','journey-hub']){const d=h.main.locator('.'+cls+' > details');assert.equal(await d.getAttribute('open'),null);await d.locator(':scope > summary').click();assert.notEqual(await d.getAttribute('open'),null);}
 await h.main.locator('.home-current-journey').getByRole('button',{name:'Manage journey'}).click();assert.match(await h.txt(),/QA Goa/);assert.equal(await h.raw(),raw);await h.page.context().setOffline(false);await h.page.reload();await h.act('entryRecover').click();assert.equal(await h.raw(),raw);
});

/* PR-022B.3: true browser acceptance for visual disclosure and onboarding. */
const homeGroups=h=>['home-plan','home-priorities','journey-hub'].map(cls=>h.main.locator('.'+cls+' > details'));
async function checkHomeClosed(h){for(const d of homeGroups(h)){assert.equal(await d.count(),1);assert.equal(await d.getAttribute('open'),null);assert.ok(await d.locator(':scope > summary').isVisible());assert.equal(await d.locator(':scope > .home-group-content').isVisible(),false);}}
test('E2E-087','positive','TC-008 / New guest','All task groups start closed, open/close by click or keyboard, and reveal original planner actions without writes',async h=>{
 const raw=await h.raw();await h.page.setViewportSize({width:390,height:820});await h.act('entryGuest').click();await checkHomeClosed(h);
 for(const width of [320,390,412,768,1280]){await h.page.setViewportSize({width,height:820});for(const d of homeGroups(h)){const summary=d.locator(':scope > summary');assert.ok((await summary.boundingBox()).height>=44);await summary.focus();await h.page.keyboard.press('Enter');assert.notEqual(await d.getAttribute('open'),null);assert.ok(await d.locator(':scope > .home-group-content').isVisible());await h.page.keyboard.press('Space');assert.equal(await d.getAttribute('open'),null);}assert.ok(await h.main.evaluate(e=>e.scrollWidth<=e.clientWidth+1));}
 await h.page.setViewportSize({width:390,height:820});await h.nav('trip');await h.nav('home');await checkHomeClosed(h);await homeGroups(h)[0].locator('summary').first().click();assert.ok(await h.act('chooseIntent','plan').isVisible());assert.ok(await h.act('chooseIntent','sample').isVisible());await h.act('chooseIntent','plan').click();assert.ok(await h.act('pdfImportOpen').isVisible());assert.equal(await h.raw(),raw);
});
test('E2E-088','positive','TC-009 / Home styling','Distinct readable cards in light/dark, larger text and mobile widths; native toggles and current journey preserved',async h=>{
 const raw=await h.seed();for(const theme of ['light','dark']){await h.act('openUiSettings').click();await h.page.locator('#uiTheme').selectOption(theme);await h.page.locator('#uiText').selectOption('large');await h.page.locator('#uiSettings').getByRole('button',{name:'Close appearance settings',exact:true}).click();await checkHomeClosed(h);
 for(const width of [320,390,768,1280]){await h.page.setViewportSize({width,height:820});const visual=await h.main.locator('.home-group-summary').evaluateAll(nodes=>{const lin=n=>{n/=255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4};const lum=c=>{const hex=c.replace('#','');const rgb=(hex.length===3?hex.split('').map(x=>x+x).join(''):hex).match(/../g).map(x=>parseInt(x,16));return .2126*lin(rgb[0])+.7152*lin(rgb[1])+.0722*lin(rgb[2]);};const contrast=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);return nodes.map(e=>{const c=getComputedStyle(e),v=k=>c.getPropertyValue(k).trim(),b=e.getBoundingClientRect();return {heading:v('--home-title'),gradient:c.backgroundImage,ratio:Math.min(...['--home-title','--home-sub'].flatMap(f=>['--home-tint','--home-tint-end'].map(bg=>contrast(v(f),v(bg))))),icon:contrast(v('--home-icon-fg'),v('--home-icon-bg')),height:b.height,left:b.left,right:b.right,width:innerWidth,overflow:e.scrollWidth>e.clientWidth+1}});});
 assert.equal(visual.length,3);assert.equal(new Set(visual.map(x=>x.gradient)).size,3);for(const v of visual){assert.ok(v.ratio>=4.5,JSON.stringify(v));assert.ok(v.icon>=4.5,JSON.stringify(v));assert.ok(v.height>=44&&v.left>=-1&&v.right<=v.width+1&&!v.overflow,JSON.stringify(v));}assert.ok(await h.main.evaluate(e=>e.scrollWidth<=e.clientWidth+1));}
 assert.ok(await h.main.locator('.home-current-journey').getByRole('button',{name:'Manage journey'}).isVisible());assert.equal(await h.raw(),raw);}
});
test('E2E-089','negative','TC-008–009 / Offline privacy','Offline Home preserves saved records; fresh temporary entry also uses closed cards without exposing existing trip',async h=>{
 const raw=await h.seed();await preparePlatform(h);await closePlatform(h);await h.page.context().setOffline(true);await h.page.reload({waitUntil:'domcontentloaded'});assert.equal(await h.page.locator('html').getAttribute('data-offline-shell'),'true');await h.act('entryGuest').click();await checkHomeClosed(h);
 assert.doesNotMatch(await h.txt(),/QA Goa|QA private note/);for(const d of homeGroups(h)){await d.locator(':scope > summary').click();assert.ok(await d.locator(':scope > .home-group-content').isVisible());}assert.doesNotMatch(await h.txt(),/QA Goa|QA private note/);assert.equal(await h.raw(),raw);
 await h.page.context().setOffline(false);await h.page.reload();await h.act('entryRecover').click();await checkHomeClosed(h);assert.match(await h.txt(),/QA Goa/);assert.equal(await h.raw(),raw);
});


/* PR-022B.4: actual browser journey prioritization, navigation and safe archive view. */
const upcomingB4=()=>{const f=fixture();f.trip={...f.trip,name:'QA Bali',destination:'Bali',startDate:'2027-03-10',endDate:'2027-03-12'};f.activities=[{...f.activities[0],id:'qa-later',title:'South Bali Trail - Pandawa Beach, Pantai Batu Barak, Uluwatu Cliff Temple, Kecak Dance with Private Transfer',dayDate:'2027-03-11',startTime:'10:00'},{...f.activities[0],id:'qa-flight',title:'Flight BOM to DPS',dayDate:'2027-03-10',startTime:'07:45'},{...f.activities[0],id:'qa-return',title:'Return flight',dayDate:'2027-03-12',startTime:'18:00'}];return f;};
test('E2E-090','positive','TC-010 / Home priority and My Trip','Upcoming priority card first; short preview and one review action; overview, day and management work at narrow widths',async h=>{
 const raw=await h.seed(upcomingB4());for(const width of [320,390,412,768,1280]){await h.page.setViewportSize({width,height:839});const hero=h.main.locator('.home-current-journey');assert.ok(await hero.evaluate(e=>!!(e.compareDocumentPosition(document.querySelector('.home-plan'))&Node.DOCUMENT_POSITION_FOLLOWING)));assert.match(await hero.innerText(),/QA Bali[\s\S]*Flight BOM to DPS[\s\S]*Your itinerary is ready to review/);assert.equal(await hero.getByRole('button',{name:'Review itinerary →',exact:true}).count(),1);assert.equal(await h.main.getByText('Flight BOM to DPS',{exact:true}).count(),1);assert.ok(await h.main.evaluate(e=>e.scrollWidth<=e.clientWidth+1));assert.ok(await hero.evaluate(e=>e.scrollWidth<=e.clientWidth+1));}
 await h.page.setViewportSize({width:390,height:839});await h.main.locator('.home-current-journey').getByRole('button',{name:'Review itinerary →',exact:true}).click();assert.equal(await h.act('setTripView','overview').getAttribute('aria-pressed'),'true');assert.match(await h.txt(),/Trip budget|Set budget/);await h.act('jumpToDay','0').click();assert.match(await h.txt(),/Flight BOM to DPS/);await h.nav('home');await h.nav('trip');assert.equal(await h.act('setTripView','overview').getAttribute('aria-pressed'),'true');assert.equal(await h.raw(),raw);
});
test('E2E-091','negative','TC-010 / Saved journey selection','Nearest archived upcoming trip preview opens exact read-only detail without changing selected trip or data',async h=>{
 const f=upcomingB4();f.tripArchive=[{trip:{...f.trip,id:'near',name:'QA nearest journey',startDate:'2027-02-01',endDate:'2027-02-02'},activities:[{...f.activities[1],id:'near-act',title:'First nearer activity',dayDate:'2027-02-01'}],archivedAt:'2027-01-01'}];const raw=await h.seed(f);const hero=h.main.locator('.home-current-journey');assert.match(await hero.innerText(),/QA nearest journey[\s\S]*First nearer activity/);await hero.getByRole('button',{name:'View saved itinerary →'}).click();assert.match(await h.txt(),/QA nearest journey/);assert.match(await h.txt(),/archived trip; viewing it does not change your current plan/);assert.equal(await h.raw(),raw);await h.nav('trip');assert.match(await h.txt(),/QA Bali/);assert.equal(await h.raw(),raw);
});
test('E2E-092','negative','TC-010–011 / Offline UX','Priority preview and full itinerary reachable offline with saved records retained; temporary entry remains isolated',async h=>{
 const raw=await h.seed(upcomingB4());await preparePlatform(h);await closePlatform(h);await h.page.context().setOffline(true);await h.page.reload({waitUntil:'domcontentloaded'});await h.act('entryRecover').click();assert.equal(await h.page.locator('html').getAttribute('data-offline-shell'),'true');assert.match(await h.main.locator('.home-current-journey').innerText(),/Flight BOM to DPS/);await h.main.locator('.home-current-journey').getByRole('button',{name:'Review itinerary →'}).click();assert.equal(await h.act('setTripView','overview').getAttribute('aria-pressed'),'true');assert.equal(await h.raw(),raw);await h.page.reload();await h.act('entryGuest').click();assert.equal(await h.main.locator('.home-current-journey').count(),0);assert.doesNotMatch(await h.txt(),/QA Bali|Flight BOM to DPS/);assert.equal(await h.raw(),raw);await h.page.context().setOffline(false);
});

if(process.argv.includes('--list')){console.log(JSON.stringify(cases.map(({fn,...x})=>x)));process.exit(0)}
(async()=>{const {chromium}=require('playwright');const base=new URL(process.env.BASE_URL||'http://127.0.0.1:8765/');if(base.protocol!=='http:'||!['localhost','127.0.0.1'].includes(base.hostname)||base.username||base.password||base.pathname!=='/'||base.search||base.hash)throw Error('QA uses only an isolated local server.');const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});let failures=0;try{for(const {fn,...meta} of cases){const start=Date.now();let context,preview,status='passed',detail='';try{// Preserve prior test routing; E2E-082 and E2E-086 require the real public
 // service-worker scope and must not run on the worker-blocked mock origin.
 if(Number(meta.id.split('-')[1])>=56&&!['E2E-082','E2E-086','E2E-087','E2E-088','E2E-089','E2E-090','E2E-091','E2E-092'].includes(meta.id)){const {startMockPreview}=await import('../../tools/run-mappls-mock.mjs');preview=await startMockPreview({clock:()=>Date.parse('2027-01-11T04:45:00Z')});}const caseBase=preview?new URL(preview.origin+'/'):base;context=await browser.newContext({viewport:{width:1280,height:900},timezoneId:['E2E-020','E2E-021'].includes(meta.id)?'America/New_York':'Asia/Kolkata',serviceWorkers:!preview&&Number(meta.id.split('-')[1])>=38?'allow':'block',acceptDownloads:false});const page=await context.newPage();page.setDefaultTimeout(6500);if(Number(meta.id.split('-')[1])>=38)page.setDefaultNavigationTimeout(20000);const errors=[],external=[],policy=[];await context.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===caseBase.origin||url.protocol==='data:')return route.continue();external.push(url.origin);return route.abort()});page.on('pageerror',e=>errors.push(e.message));await page.exposeFunction('qaPolicy',m=>policy.push(m));await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>window.qaPolicy(e.violatedDirective)));await page.clock.setFixedTime(new Date('2027-01-11T04:45:00Z'));const h=helpers(page);h.preview=preview;await page.goto(!preview&&Number(meta.id.split('-')[1])>=38?new URL('travel-companion-prototype/',caseBase.href).href:caseBase.href);await fn(h);h.verify();assert.deepEqual(errors,[],'uncaught browser application errors');assert.deepEqual(external,[],'unexpected outbound requests');assert.deepEqual(policy,[],'unexpected CSP violations')}catch(e){status='failed';detail=String(e?.stack||e).slice(0,2500);failures++}finally{await context?.close();await preview?.close()}console.log('QA_CASE '+JSON.stringify({...meta,status,durationMs:Date.now()-start,detail}));}console.log('Browser scenarios: '+(cases.length-failures)+'/'+cases.length+' passed');process.exitCode=failures?1:0}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
