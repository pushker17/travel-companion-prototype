/* PR-P02 calendar and occurrence regression. No real user data or network. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const app=fs.readFileSync(__dirname+'/../js/app.js','utf8'),source=fs.readFileSync(__dirname+'/pr014-smoke-test.js','utf8'),K='travelCompanion.pr004.v1';
const boot=new Function('vm','app',source.slice(source.indexOf('function boot('),source.indexOf('const b=boot()'))+';return boot;')(vm,app);
const row={id:'priority-bill',title:'Synthetic bill',category:'financial',dueDate:'2024-01-31',dueTime:'09:30',recurrence:'monthly',importance:'high',travelRelevant:true,notes:'Generic',archived:false};
const other={...row,id:'priority-once',title:'Synthetic check-in',dueDate:'2099-01-01',dueTime:'',recurrence:'once'};
const init={schemaVersion:1,trip:{id:'t1',name:'Existing trip',destination:'Pune'},activities:[{id:'a',title:'Existing activity',status:'Completed'}],savedPlaces:[{id:'p1',name:'Existing place'}],issues:[],retrospectives:[{id:'r1',tripId:'t1',rating:4}],memories:[{id:'m1',text:'Existing preference',approved:true}],feedback:[],tripArchive:[],priorities:[row,other]};
const raw=JSON.stringify(init);const b=boot({[K]:raw}),{r,j}=b;
const call=(f,...args)=>r(f+'('+args.map(x=>JSON.stringify(x)).join(',')+')');
const date=(start,repeat,i)=>call('priorityScheduledDate',{dueDate:start,recurrence:repeat},i);
const dates=(start,repeat,indices)=>indices.map(i=>date(start,repeat,i));
assert.deepEqual(dates('2024-01-31','monthly',[0,1,2,3,12,13]),['2024-01-31','2024-02-29','2024-03-31','2024-04-30','2025-01-31','2025-02-28']);
assert.deepEqual(dates('2023-01-31','monthly',[1,2]),['2023-02-28','2023-03-31']);
assert.deepEqual(dates('2024-01-31','quarterly',[1,2,3,4]),['2024-04-30','2024-07-31','2024-10-31','2025-01-31']);
assert.deepEqual(dates('2024-02-29','yearly',[1,2,3,4]),['2025-02-28','2026-02-28','2027-02-28','2028-02-29']);
assert.equal(date('2000-02-29','yearly',100),'2100-02-28');
assert.deepEqual(dates('2027-03-13','daily',[0,1,2]),['2027-03-13','2027-03-14','2027-03-15']);
assert.deepEqual(dates('2027-11-06','weekly',[0,1,2]),['2027-11-06','2027-11-13','2027-11-20']);
assert.equal(date('2027-12-31','daily',1),'2028-01-01');
assert.equal(date('9999-12-31','daily',1),'');assert.equal(date('9999-01-31','yearly',1),'');
assert.equal(date('9999-12-31','monthly',1),'');assert.equal(date('2027-01-01','once',1),'');
assert.equal(date('2027-02-30','daily',0),'');assert.equal(date('2027-01-01','bad',1),'');
assert.equal(date('2027-01-01','daily',-1),'');assert.equal(date('2027-01-01','daily',1e16),'');
const status=(p,local)=>r('priorityStatus('+JSON.stringify(p)+',new Date('+JSON.stringify(local)+'))');
assert.equal(status(row,'2024-01-30T23:59:00'),'Upcoming');
assert.equal(status(row,'2024-01-31T09:30:00'),'Due today');
assert.equal(status(row,'2024-01-31T09:31:00'),'Overdue');
assert.equal(status({...row,dueTime:''},'2024-01-31T23:59:59'),'Due today');
assert.equal(status({...row,dueTime:''},'2024-02-01T00:00:00'),'Overdue');
assert.equal(status({...row,occurrences:{completed:[],snooze:{dueDate:row.dueDate,date:'2024-02-01',time:'10:00'}}},'2024-02-01T09:59:00'),'Snoozed');
assert.equal(status({...row,occurrences:{completed:[],snooze:{dueDate:row.dueDate,date:'2024-02-01',time:'10:00'}}},'2024-02-01T10:01:00'),'Overdue');
assert.equal(call('dispatchAction','priorityComplete',row.id,row.dueDate),false);
r('recoverGuest()');r("go('priorities')");assert.equal(b.storage[K],raw);assert.match(b.html,/Scheduled occurrence: <\/b>2024-01-31/);assert.match(b.html,/Mark complete/);
const baseline=j('state');const travelOnly=o=>Object.fromEntries(Object.entries(o).filter(([k])=>k!=='priorities'));
const get=()=>j('state.priorities[0]'),occ=()=>j('priorityOccurrence(state.priorities[0])');
const act=(name,due=occ()?.dueDate,id=row.id)=>call('dispatchAction','priority'+name,id,due);
assert.equal(act('Complete','2024-02-29'),false);assert.equal(act('Complete','2024-01-31','priority-missing'),false);
assert.equal(act('Complete','__proto__'),false);assert.equal(b.storage[K],raw);
const snooze=(date,time)=>{b.field('prioritySnoozeDate-'+row.id).value=date;b.field('prioritySnoozeTime-'+row.id).value=time;return act('Snooze');};
assert.equal(snooze('2020-01-01','09:00'),false);assert.equal(snooze('2099-02-30','09:00'),false);assert.equal(snooze('2099-01-01','24:00'),false);
assert.equal(b.storage[K],raw);
assert.equal(snooze('2098-01-01','10:30'),true);assert.equal(get().dueDate,row.dueDate);assert.equal(occ().dueDate,row.dueDate);
assert.equal(occ().snooze.date,'2098-01-01');assert.match(b.html,/Snoozed until:/);
let before=b.storage[K];b.fail(true);assert.equal(act('Complete'),false);assert.equal(b.storage[K],before);assert.equal(occ().snooze.date,'2098-01-01');b.fail(false);
assert.equal(act('Unsnooze'),true);assert.equal(occ().snooze,null);assert.equal(act('Unsnooze'),false);
assert.equal(snooze('2098-02-01','10:30'),true);
assert.equal(act('Complete'),true);assert.equal(occ().dueDate,'2024-02-29');assert.equal(occ().snooze,null);assert.equal(get().dueDate,row.dueDate);assert.equal(get().occurrences.completed.length,1);
assert.match(get().occurrences.completed[0].completedAt,/Z$/);assert.match(b.html,/Completion history \(1\)/);assert.equal(act('Complete','2024-01-31'),false);
assert.equal(act('Complete'),true);assert.equal(occ().dueDate,'2024-03-31');assert.equal(get().occurrences.completed.length,2);
assert.deepEqual(travelOnly(j('state')),travelOnly(baseline));assert.deepEqual(j('state.priorities[1]'),other);
assert.equal(act('Complete',other.dueDate,other.id),true);assert.equal(act('Complete',other.dueDate,other.id),false);
assert.equal(r('priorityOccurrence(state.priorities[1])'),null);assert.match(b.html,/Completed/);
assert.equal(snooze('2098-03-01','12:00'),true);
const form=(p)=>{for(const [k,v] of Object.entries({priorityTitle:p.title,priorityCategory:p.category,priorityDate:p.dueDate,priorityTime:p.dueTime,priorityRecurrence:p.recurrence,priorityImportance:p.importance,priorityNotes:p.notes}))b.field(k).value=v;b.field('priorityTravel').checked=p.travelRelevant;};
const history=get().occurrences.completed;
assert.equal(call('dispatchAction','priorityEdit',row.id),true);form({...get(),title:'Renamed synthetic bill'});assert.equal(act('Complete'),false);assert.equal(r('savePriority()'),true);
assert.deepEqual(get().occurrences.completed,history);assert.equal(occ().snooze.date,'2098-03-01');
assert.equal(call('dispatchAction','priorityEdit',row.id),true);form({...get(),dueDate:'2024-02-29',recurrence:'yearly',dueTime:'12:00'});assert.equal(r('savePriority()'),true);
assert.deepEqual(get().occurrences.completed,history);assert.equal(occ().dueDate,'2025-02-28');assert.equal(occ().snooze,null);
assert.equal(call('dispatchAction','priorityArchive',row.id),true);assert.equal(act('Complete'),false);assert.equal(call('dispatchAction','priorityRestore',row.id),true);
before=b.storage[K];const newer=JSON.stringify({...JSON.parse(before),feedback:[{id:'newer',rating:5}]});b.storage[K]=newer;assert.equal(act('Complete'),false);assert.equal(b.storage[K],newer);assert.deepEqual(get().occurrences.completed,history);b.storage[K]=before;
const recovered=boot({[K]:before});recovered.r('recoverGuest()');recovered.r("go('priorities')");assert.equal(recovered.storage[K],before);assert.deepEqual(recovered.j('state.priorities'),j('state.priorities'));assert.match(recovered.html,/Completion history \(2\)/);
const temporary=boot({[K]:before});temporary.r('entryGuest()');temporary.r("go('priorities')");assert.equal(temporary.r('priorityRows().length'),0);assert.equal(temporary.storage[K],before);
r("go('home');enterSample();go('priorities')");assert.equal(r('priorityRows().length'),0);assert.equal(b.storage[K],before);r('exitSample()');
r("go('privacy');enterTemporary();go('priorities')");assert.equal(r('priorityRows().length'),0);assert.equal(b.storage[K],before);r('exitTemporary()');
r("go('home');startNewTrip()");assert.deepEqual(get().occurrences.completed,history);
r("go('privacy');let exported=null;downloadData=(txt,name)=>{exported=JSON.parse(txt)};exportPlainBackup()");
assert.deepEqual(j('exported.priorities'),j('state.priorities'));
const travelBefore=travelOnly(j('state'));r("eraseCategory('priorities')");assert.deepEqual(j('state.priorities'),[]);assert.deepEqual(travelOnly(j('state')),travelBefore);
const completed={dueDate:'2024-01-31',dueTime:'09:30',completedAt:'2024-01-31T10:00:00.000Z'};
const bad=[
 null,{}, {completed:[],snooze:null,unexpected:1}, {completed:[completed,completed],snooze:null},
 {completed:[{...completed,completedAt:'invalid'}],snooze:null},{completed:[{...completed,dueDate:'2024-02-30'}],snooze:null},
 {completed:[{...completed,dueTime:'24:00'}],snooze:null},{completed:[{...completed,extra:1}],snooze:null},
 {completed:[],snooze:{dueDate:'2024-02-29',date:'2099-01-01',time:'11:00'}},
 {completed:[],snooze:{dueDate:row.dueDate,date:'2024-01-31',time:'09:30'}},
 {completed:[],snooze:{dueDate:row.dueDate,date:'2099-01-01',time:''}},
 {completed:Array.from({length:1001},(_,i)=>({...completed,dueDate:date('2024-01-01','daily',i)})),snooze:null}
];
for(const occurrences of bad){
 const bytes=JSON.stringify({...init,priorities:[{...row,occurrences}]}),x=boot({[K]:bytes});x.r('recoverGuest()');assert.equal(x.r('storageReadFailed'),true);assert.equal(x.storage[K],bytes);
}
const limitRow={...row,dueDate:'2024-01-01',recurrence:'daily',occurrences:{completed:Array.from({length:1000},(_,i)=>({...completed,dueDate:date('2024-01-01','daily',i)})),snooze:null}};
const cap=boot({[K]:JSON.stringify({...init,priorities:[limitRow]})});cap.r('recoverGuest()');cap.r("go('priorities')");
assert.equal(cap.r('storageReadFailed'),false);assert.match(cap.html,/Completion history limit reached/);
const capRaw=cap.storage[K];assert.equal(cap.r("priorityOccurrenceAction('priority-bill',priorityOccurrence(state.priorities[0]).dueDate,'complete')"),false);assert.equal(cap.storage[K],capRaw);
console.log('PR-P02 passed: civil calendar and status boundaries, snooze and clear, one-time/recurring completion, stale actions, edit/restore/history, quota and conflicts, local backup/deletion and malformed-data recovery.');
