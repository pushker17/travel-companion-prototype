/* PR-P01: local-only My Priorities foundation, synthetic fixtures. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const app=fs.readFileSync(__dirname+'/../js/app.js','utf8'),source=fs.readFileSync(__dirname+'/pr014-smoke-test.js','utf8'),K='travelCompanion.pr004.v1';
const harness=source.slice(source.indexOf('function boot('),source.indexOf('const b=boot()'));
const boot=new Function('vm','app',harness+';return boot;')(vm,app);
const init={schemaVersion:1,trip:{id:'t-1',name:'Existing trip',destination:'Goa',startDate:'2027-02-01',endDate:'2027-02-03',dna:{diet:'vegan'}},activities:[{id:'old',title:'Existing visit',status:'Completed',experience:{destination:'Goa',placeName:'Existing venue',area:'Candolim'},experienceReview:{rating:4,revisit:'yes',notes:'Existing visit feedback'}}],savedPlaces:[{id:'p1',name:'Existing place'}],issues:[{id:'i1',notes:'Existing issue'}],retrospectives:[{id:'r1',tripId:'t-1',tripName:'Existing trip',rating:4}],memories:[{id:'m1',text:'Existing memory',approved:true}],feedback:[{id:'f1',rating:3}],tripArchive:[{trip:{id:'archive',name:'Existing archive'},activities:[]}],travelDNA:{buffer:'45'}};
const raw=JSON.stringify(init),b=boot({[K]:raw}),{r,j}=b;
const act=(name,arg='')=>r('dispatchAction('+JSON.stringify(name)+','+JSON.stringify(arg)+')');
assert.equal(act('priorityNew'),false);assert.equal(r("go('priorities')"),false);assert.equal(b.storage[K],raw);
r('recoverGuest()');assert.match(b.html,/My Priorities/);assert.equal(b.storage[K],raw);
const baseline=j('state');r("go('priorities')");assert.match(b.html,/No active priorities yet/);assert.equal(b.storage[K],raw);
const defaults={priorityTitle:'Review electricity bill',priorityCategory:'financial',priorityDate:'2027-01-25',priorityTime:'10:30',priorityRecurrence:'monthly',priorityImportance:'high',priorityNotes:'Generic note'};
const form=(over={},travel=false)=>{for(const [k,v] of Object.entries({...defaults,...over}))b.field(k).value=v;b.field('priorityTravel').checked=travel;};
assert.equal(act('priorityNew'),true);assert.match(b.html,/Repeat preference is saved for later use/);assert.doesNotMatch(b.html,/priorityTravel" checked/);
for(const [field,value] of [['priorityTitle','   '],['priorityTitle','x'.repeat(101)],['priorityDate',''],['priorityDate','2027-02-29'],['priorityDate','1899-12-31'],['priorityTime','24:00'],['priorityCategory','__proto__'],['priorityRecurrence','constructor'],['priorityImportance','urgent'],['priorityNotes','x'.repeat(301)],['priorityTitle','a\u0001b']]){
 form({[field]:value});assert.equal(r('savePriority()'),false,field);assert.equal(b.storage[K],raw);assert.match(b.field('priorityError').textContent,/Enter a title/);
}
form({priorityTitle:'<img src=x onerror=alert(1)>',priorityNotes:'<b>Literal note</b>'},true);
b.allow(false);assert.equal(r("go('home')"),false);assert.equal(r('current'),'priorities');assert.equal(act('priorityCancel'),false);assert.equal(b.storage[K],raw);b.allow(true);
assert.equal(r('savePriority()'),true);assert.equal(r('savePriority()'),false,'double submit blocked');
assert.match(b.html,/Priority added/);assert.match(b.html,/&lt;img src=x onerror=alert\(1\)&gt;/);assert.match(b.html,/&lt;b&gt;Literal note&lt;\/b&gt;/);assert.doesNotMatch(b.html,/<img src=x/);
const row=j('state.priorities[0]'),id=row.id;assert.equal(row.travelRelevant,true);assert.equal(row.recurrence,'monthly');assert.equal(row.archived,false);
const travelOnly=x=>Object.fromEntries(Object.entries(x).filter(([k])=>k!=='priorities'));
assert.deepEqual(travelOnly(j('state')),baseline);assert.deepEqual(travelOnly(JSON.parse(b.storage[K])),baseline);
assert.equal(act('priorityEdit','__proto__'),false);assert.equal(act('priorityEdit','priority-missing'),false);assert.equal(act('priorityEdit',id),true);
assert.match(b.html,/value="&lt;img src=x onerror=alert\(1\)&gt;"/);
form({priorityTitle:'Updated bill',priorityTime:'',priorityRecurrence:'quarterly',priorityDate:'2028-02-29'},false);
const prev=b.storage[K];b.fail(true);assert.equal(r('savePriority()'),false);assert.equal(b.storage[K],prev);assert.deepEqual(j('state.priorities[0]'),row);
b.fail(false);assert.equal(r('savePriority()'),true);assert.equal(j('state.priorities[0]').id,id);assert.equal(r('state.priorities[0].travelRelevant'),false);assert.equal(r('state.priorities[0].dueDate'),'2028-02-29');
assert.equal(r('state.priorities[0].dueTime'),'');
assert.equal(act('priorityNew'),true);form({priorityTitle:'Family check-in',priorityCategory:'family',priorityDate:'2027-01-01',priorityRecurrence:'weekly',priorityImportance:'normal'},true);assert.equal(r('savePriority()'),true);
const second=j("state.priorities.find(p=>p.id!=="+JSON.stringify(id)+")");assert.ok(b.html.indexOf('Family check-in')<b.html.indexOf('Updated bill'));
assert.equal(act('priorityArchive',id),true);assert.equal(r('state.priorities.find(p=>p.id==='+JSON.stringify(id)+').archived'),true);assert.match(b.html,/Archived priorities \(1\)/);
assert.equal(act('priorityArchive',id),false);assert.equal(act('priorityRestore',id),true);assert.equal(act('priorityRestore',id),false);
const both=b.storage[K];b.allow(false);assert.equal(act('priorityDelete',id),false);assert.equal(b.storage[K],both);b.allow(true);
assert.equal(act('priorityDelete',id),true);assert.deepEqual(j('state.priorities'),[second]);assert.deepEqual(travelOnly(j('state')),baseline);
const saved=b.storage[K];const fresh=boot({[K]:saved});fresh.r('entryGuest()');fresh.r("go('priorities')");assert.match(fresh.html,/Temporary session/);assert.doesNotMatch(fresh.html,/Family check-in/);assert.equal(fresh.r('priorityRows().length'),0);
fresh.r("priorityOpen()");for(const [k,v] of Object.entries(defaults))fresh.field(k).value=v;assert.equal(fresh.r('savePriority()'),true);assert.equal(fresh.storage[K],saved);fresh.r('recoverGuest()');fresh.r("go('priorities')");assert.match(fresh.html,/Family check-in/);assert.equal(fresh.storage[K],saved);
r("go('home');enterSample()");r("go('priorities')");assert.equal(r('priorityRows().length'),0);assert.equal(act('priorityNew'),true);form();assert.equal(r('savePriority()'),true);assert.equal(b.storage[K],saved);r('exitSample()');assert.deepEqual(j('state.priorities'),[second]);
r("go('privacy');enterTemporary();go('priorities')");assert.equal(r('priorityRows().length'),0);assert.equal(act('priorityNew'),true);form();assert.equal(r('savePriority()'),true);assert.equal(b.storage[K],saved);r('exitTemporary()');assert.deepEqual(j('state.priorities'),[second]);
r("go('priorities')");assert.equal(act('priorityNew'),true);form();const changed=JSON.stringify({...JSON.parse(saved),feedback:[{id:'newer',rating:5}]});b.storage[K]=changed;assert.equal(r('savePriority()'),false);assert.equal(b.storage[K],changed);assert.deepEqual(j('state.priorities'),[second]);b.storage[K]=saved;assert.equal(act('priorityCancel'),true);
r("go('home');startNewTrip()");assert.deepEqual(j('state.priorities'),[second]);assert.equal(r("state.tripArchive.some(t=>t.trip.id==='t-1')"),true);
r("go('privacy')");assert.match(b.html,/My Priorities \(including archived\)/);const beforeErase=j('state');
r("let exported=null;downloadData=(text,name)=>{exported=JSON.parse(text)};exportPlainBackup()");
assert.deepEqual(j('exported.priorities'),[second]);assert.deepEqual(travelOnly(j('exported')),travelOnly(beforeErase));
b.allow(false);r("eraseCategory('priorities')");assert.deepEqual(j('state'),beforeErase);b.allow(true);
r("eraseCategory('priorities')");assert.deepEqual(j('state.priorities'),[]);assert.deepEqual(travelOnly(j('state')),travelOnly(beforeErase));
// Corrupt records are refused and original bytes stay untouched.
for(const bad of [{...second,dueDate:'2027-02-30'},{...second,id:'constructor'},{...second,archived:'false'},{...second,travelRelevant:'yes'},{...second,privateBankDetails:'no'}]){
 const q=JSON.stringify({...init,priorities:[bad]}),x=boot({[K]:q});x.r('recoverGuest()');assert.equal(x.r('storageReadFailed'),true);x.r("go('priorities')");assert.equal(x.r('priorityOpen()'),false);assert.equal(x.storage[K],q);
}
assert.equal(r('validPriorities('+JSON.stringify([second,second])+')'),false);
assert.equal(r('validPriorities('+JSON.stringify(Array.from({length:201},(_,i)=>({...second,id:'priority-'+i})))+')'),false);
for(const recurrence of ['once','daily','weekly','monthly','quarterly','yearly'])assert.equal(r('validPriority('+JSON.stringify({...second,recurrence})+')'),true);
r("go('priorities');priorityOpen()");form();assert.equal(r('savePriority()'),true);
r("go('privacy')");b.field('eraseConfirm').value='DELETE';r('eraseAllLocalData()');assert.equal(b.storage[K],undefined);assert.equal(r('priorityRows().length'),0);
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
assert.equal((html.match(/data-page="priorities"/g)||[]).length,2);assert.match(html,/connect-src 'none'/);assert.equal(r('APP_RELEASE'),'PR-P01');
console.log('PR-P01 passed: legacy preservation, explicit CRUD, metadata-only recurrence, escape/validation, archive, conflict/rollback, temporary and sample isolation, recovery, export and deletion.');
