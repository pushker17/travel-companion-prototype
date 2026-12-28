/* PR-P04 — in-app Today reminders, synthetic legacy records and isolated storage. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const app=fs.readFileSync(__dirname+'/../js/app.js','utf8'),source=fs.readFileSync(__dirname+'/pr014-smoke-test.js','utf8'),K='travelCompanion.pr004.v1';
const boot=new Function('vm','app',source.slice(source.indexOf('function boot('),source.indexOf('const b=boot()'))+';return boot;')(vm,app);
const date=(offset=0)=>{const d=new Date();d.setDate(d.getDate()+offset);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
const today=date(),yesterday=date(-1),tomorrow=date(1),old=date(-2);
const row=(id,dueDate,more={})=>({id:'priority-'+id,title:'Synthetic '+id,category:'personal',dueDate,dueTime:'',recurrence:'once',importance:'normal',travelRelevant:false,notes:'PRIVATE-NOTE-P04',archived:false,...more});
const complete=dueDate=>({dueDate,dueTime:'',completedAt:new Date().toISOString()});
const rows=[row('overdue',yesterday),row('daily',yesterday,{recurrence:'daily',importance:'high'}),
 row('today',today,{category:'financial',travelRelevant:true}),
 row('future',tomorrow),row('completed',old,{occurrences:{completed:[complete(old)],snooze:null}}),
 row('archived',old,{archived:true}),
 row('snoozed',old,{occurrences:{completed:[],snooze:{dueDate:old,date:tomorrow,time:'09:00'}}}),
 row('matured',old,{occurrences:{completed:[],snooze:{dueDate:old,date:yesterday,time:'09:00'}}}),
 row('escaped',today,{title:'<img src=x onerror=alert(1)>'})];
const other={schemaVersion:1,trip:{id:'test-trip',name:'My new trip',destination:'',startDate:'',endDate:''},activities:[],savedPlaces:[{id:'p1',name:'Existing place'}],issues:[],retrospectives:[{id:'r1',tripId:'test-trip',rating:4}],memories:[{id:'m1',text:'Existing memory',approved:true}],feedback:[],tripArchive:[{trip:{id:'old-trip',name:'Existing archive'},activities:[]}]};
const raw=JSON.stringify({...other,priorities:rows}),b=boot({[K]:raw}),{r,j}=b;
assert.equal(r('priorityTodayModel().kind'),'unavailable');assert.equal(r("dispatchAction('openPriorityToday')"),false);
r('recoverGuest()');const recovered=j('state');
assert.match(b.html,/Today’s priorities/);assert.doesNotMatch(b.html,/Synthetic overdue/);
assert.equal(r("dispatchAction('openPriorityToday')"),true);assert.match(b.html,/No current trip day matches your device date/);assert.match(b.html,/Personal priorities today/);assert.match(b.html,/Refresh time/);
const model=()=>j('priorityTodayModel()'),visible=()=>model().visible.map(x=>x.p.id);
assert.deepEqual(visible().slice().sort(),['priority-daily','priority-escaped','priority-matured','priority-overdue','priority-today']);
assert.equal(visible()[0],'priority-matured');assert.equal(model().snoozed,1);assert.equal(model().dismissed,0);
assert.match(b.html,/&lt;img src=x onerror=alert\(1\)&gt;/);assert.doesNotMatch(b.html,/<img src=x|PRIVATE-NOTE-P04|Synthetic future|Synthetic completed|Synthetic archived|Synthetic snoozed/);
assert.equal(b.storage[K],raw);const writes=b.writes;
const act=(a,id,d)=>r('dispatchAction('+JSON.stringify(a)+','+JSON.stringify(id||'')+','+JSON.stringify(d||'')+')');
assert.equal(act('priorityTodayDismiss','priority-overdue',yesterday),true);
assert.ok(!visible().includes('priority-overdue'));assert.equal(model().dismissed,1);assert.match(b.html,/Restore dismissed reminders/);
assert.equal(act('priorityComplete','priority-overdue',yesterday),false);
assert.equal(act('priorityTodayDismiss','priority-future',tomorrow),false);
assert.equal(act('priorityTodayDismiss','priority-today',yesterday),false);
assert.equal(act('priorityTodayDismiss','<script>',today),false);
r("go('home');openToday()");assert.equal(model().dismissed,1);assert.equal(b.writes,writes);assert.equal(b.storage[K],raw);
const reloaded=boot({[K]:b.storage[K]});reloaded.r('recoverGuest();openToday()');assert.equal(reloaded.r('priorityTodayModel().dismissed'),0);assert.match(reloaded.html,/Synthetic overdue/);
assert.equal(act('priorityTodayRestore','bad'),false);assert.equal(act('priorityTodayRestore'),true);assert.equal(model().dismissed,0);assert.equal(b.storage[K],raw);
assert.equal(act('priorityComplete','priority-future',tomorrow),false);
assert.equal(act('priorityComplete','priority-daily',yesterday),true);
assert.equal(r("priorityOccurrence(state.priorities.find(p=>p.id==='priority-daily')).dueDate"),today);
assert.equal(act('priorityComplete','priority-daily',yesterday),false);
assert.equal(r('current'),'today');assert.match(b.html,/Next scheduled occurrence/);
assert.equal(act('priorityComplete','priority-overdue',yesterday),true);assert.ok(!visible().includes('priority-overdue'));
b.field('prioritySnoozeDate-priority-today').value=yesterday;b.field('prioritySnoozeTime-priority-today').value='09:00';
assert.equal(act('prioritySnooze','priority-today',today),false);
b.field('prioritySnoozeDate-priority-today').value=tomorrow;b.field('prioritySnoozeTime-priority-today').value='09:00';
assert.equal(act('prioritySnooze','priority-today',today),true);assert.equal(model().snoozed,2);assert.ok(!visible().includes('priority-today'));
assert.deepEqual(j("state.priorities.find(p=>p.id==='priority-today').occurrences.snooze"),{dueDate:today,date:tomorrow,time:'09:00'});
assert.equal(act('priorityUnsnooze','priority-today',today),false);
r("go('priorities')");assert.match(b.html,/Today’s priorities/);
assert.equal(act('priorityUnsnooze','priority-today',today),true);
assert.equal(act('priorityTodayDismiss','priority-today',today),false);
r('openToday()');assert.ok(visible().includes('priority-today'));
let saved=b.storage[K],before=j('state');
b.fail(true);assert.equal(act('priorityComplete','priority-today',today),false);assert.deepEqual(j('state'),before);assert.equal(b.storage[K],saved);b.fail(false);
assert.equal(act('priorityTodayDismiss','priority-today',today),true);
assert.equal(j("priorityTodayModel(new Date("+JSON.stringify(tomorrow+'T12:00:00')+")).dismissed"),0);
assert.equal(model().dismissed,0);
const stored=JSON.parse(b.storage[K]);for(const key of Object.keys(other))if(key!=='schemaVersion')assert.deepEqual(stored[key],recovered[key],key);
assert.ok(!Object.keys(stored).some(k=>/priorityToday|dismissed/.test(k)));assert.equal(stored.priorities.find(p=>p.id==='priority-overdue').occurrences.completed.length,1);
assert.equal(stored.priorities.find(p=>p.id==='priority-daily').occurrences.completed.length,1);
r("go('home');enterSample();openToday()");assert.doesNotMatch(b.html,/Synthetic daily|Synthetic today/);assert.equal(b.storage[K],saved);
r('exitSample();openToday()');assert.equal(model().dismissed,0);assert.equal(b.storage[K],saved);
const broken=boot({[K]:'invalid json'});broken.r('recoverGuest();go("today")');assert.equal(broken.r('priorityTodayModel().kind'),'unavailable');assert.equal(broken.storage[K],'invalid json');
// Fixed device-local time: same-day future time is due today; exact snooze minute returns.
const fixed='2027-01-07',fixedRows=[row('future-time',fixed,{dueTime:'14:00'}),row('passed-time',fixed,{dueTime:'09:00'}),row('z',fixed,{occurrences:{completed:[],snooze:{dueDate:fixed,date:fixed,time:'10:30'}}}),row('later','2027-01-08')];
const f=boot({[K]:JSON.stringify({...other,priorities:fixedRows})});f.r('recoverGuest()');
let m=f.j("priorityTodayModel(new Date('2027-01-07T10:29:00'))");assert.equal(m.snoozed,1);
assert.equal(m.visible.find(x=>x.p.id==='priority-future-time').status,'Due today');assert.equal(m.visible.find(x=>x.p.id==='priority-passed-time').status,'Overdue');
m=f.j("priorityTodayModel(new Date('2027-01-07T10:30:00'))");assert.equal(m.snoozed,0);assert.equal(m.visible.find(x=>x.p.id==='priority-z').status,'Due today');
const many=boot({[K]:JSON.stringify({...other,priorities:Array.from({length:200},(_,i)=>row('r'+i,yesterday))})});
many.r('recoverGuest();openToday()');assert.equal(many.r('priorityTodayModel().visible.length'),200);assert.match(many.html,/More due priorities \(195\)/);
const activeTrip=boot({[K]:JSON.stringify({...other,trip:{...other.trip,name:'Synthetic trip',destination:'Goa',startDate:yesterday,endDate:tomorrow},activities:[{id:'visit',title:'Synthetic travel activity',status:'Planned',dayDate:today,startTime:'12:00',durationMinutes:60}],priorities:[row('active',today)]})});
activeTrip.r('recoverGuest();openToday()');assert.match(activeTrip.html,/0 of 1 activity done today/);assert.match(activeTrip.html,/Before you head out/);assert.match(activeTrip.html,/Personal priorities today/);assert.match(activeTrip.html,/Synthetic active/);
// Stale-tab guard preserves a newer record instead of overwriting it.
const stale=boot({[K]:raw});stale.r('recoverGuest();openToday()');
const newer=JSON.stringify({...JSON.parse(raw),priorities:[...rows,row('newer-tab',today)]});stale.storage[K]=newer;
assert.equal(stale.r("dispatchAction('priorityComplete','priority-overdue',"+JSON.stringify(yesterday)+")"),false);
assert.equal(stale.storage[K],newer);assert.equal(stale.r("priorityOccurrence(state.priorities.find(p=>p.id==='priority-overdue')).dueDate"),yesterday);
console.log('PR-P04 passed: no-trip and trip Today, local time, filtering, dismiss/restore, repeated completion, snooze, stale actions, rollback, privacy, data preservation, isolation and bounded reminders.');
