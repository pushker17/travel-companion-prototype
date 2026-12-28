/* PR-P03 — opted-in, read-only trip awareness; synthetic P01/P02 state. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const app=fs.readFileSync(__dirname+'/../js/app.js','utf8'),source=fs.readFileSync(__dirname+'/pr014-smoke-test.js','utf8'),K='travelCompanion.pr004.v1';
const boot=new Function('vm','app',source.slice(source.indexOf('function boot('),source.indexOf('const b=boot()'))+';return boot;')(vm,app);
const priority=(id,dueDate,more={})=>({id:'priority-'+id,title:'Synthetic '+id,category:'personal',dueDate,dueTime:'',recurrence:'once',importance:'normal',travelRelevant:true,notes:'private synthetic note',archived:false,...more});
const completion=(dueDate,dueTime='')=>({dueDate,dueTime,completedAt:'2026-12-28T05:00:00.000Z'});
const trip={id:'trip-synthetic',name:'Synthetic Goa',destination:'Goa',startDate:'2027-01-03',endDate:'2027-01-10'};
const activities=[
 {id:'act-1',title:'Existing planned visit',status:'Planned',dayDate:'2027-01-07',startTime:'09:00',durationMinutes:90},
 {id:'act-2',title:'Existing completed visit',status:'Completed',dayDate:'2027-01-05',startTime:'09:00',durationMinutes:90},
 {id:'act-3',title:'Existing unknown-duration visit',status:'Planned',dayDate:'2027-01-08',startTime:'09:00'},
 {id:'act-4',title:'Existing overnight invalid window',status:'Planned',dayDate:'2027-01-09',startTime:'23:30',durationMinutes:90},
 {id:'act-5',title:'Existing skipped visit',status:'Skipped',dayDate:'2027-01-06',startTime:'09:00',durationMinutes:60}
];
const rows=[
 priority('before','2027-01-02',{category:'family'}),
 priority('bill','2027-01-05',{category:'financial',dueTime:'09:30'}),
 priority('appointment','2027-01-07',{category:'family',dueTime:'09:00',importance:'high'}),
 priority('at-end','2027-01-07',{dueTime:'10:30'}),
 priority('unknown-duration','2027-01-08',{dueTime:'09:00'}),
 priority('overnight','2027-01-09',{dueTime:'23:45'}),
 priority('skipped','2027-01-06',{dueTime:'09:30'}),
 priority('return','2027-01-12',{category:'financial'}),
 priority('start','2027-01-03'),priority('end','2027-01-10'),
 priority('margin-first','2026-12-27'),priority('margin-last','2027-01-17'),
 priority('older','2026-11-01',{title:'Synthetic older responsibility',occurrences:{completed:[],snooze:{dueDate:'2026-11-01',date:'2027-01-07',time:'09:00'}}}),
 priority('daily','2027-01-01',{recurrence:'daily',occurrences:{completed:[completion('2027-01-01'),completion('2027-01-02'),completion('2027-01-04')],snooze:{dueDate:'2027-01-03',date:'2027-01-13',time:'13:00'}}}),
 priority('private','2027-01-05',{travelRelevant:false,title:'Do not show opted-out priority'}),
 priority('archived','2027-01-05',{archived:true,title:'Do not show archived priority'}),
 priority('done','2027-01-05',{title:'Do not show completed priority',occurrences:{completed:[completion('2027-01-05')],snooze:null}}),
 priority('outside','2027-01-18',{title:'Do not show beyond window'}),
 priority('escaped','2027-01-06',{title:'<img src=x onerror=alert(1)>',notes:'<script>private note</script>'})
];
const init={schemaVersion:1,trip,activities,priorities:rows,savedPlaces:[{id:'p1',name:'Existing place'}],issues:[],retrospectives:[{id:'r1',tripId:trip.id,rating:4}],memories:[{id:'m1',text:'Existing lesson',approved:true}],feedback:[],tripArchive:[{trip:{id:'old-trip',name:'Existing archive'},activities:[]}]};
const raw=JSON.stringify(init),b=boot({[K]:raw}),{r,j}=b;
assert.equal(r('priorityTravelModel().kind'),'unavailable');
b.r('recoverGuest()');
const model=()=>j("priorityTravelModel(state.trip,priorityRows(),state.activities,new Date('2026-12-28T12:00:00'))");
let m=model();assert.equal(m.kind,'ready');assert.equal(m.from,'2026-12-27');assert.equal(m.to,'2027-01-17');
const row=(phase,id)=>m.groups[phase].find(x=>x.id==='priority-'+id);
const dates=(phase,id)=>row(phase,id).items.map(i=>i.date);
assert.deepEqual(dates('before','before'),['2027-01-02']);
assert.deepEqual(dates('during','start'),['2027-01-03']);assert.deepEqual(dates('during','end'),['2027-01-10']);
assert.deepEqual(dates('before','margin-first'),['2026-12-27']);assert.deepEqual(dates('after','margin-last'),['2027-01-17']);
assert.deepEqual(dates('after','return'),['2027-01-12']);
assert.equal(row('during','appointment').items[0].overlap,true);
for(const id of ['bill','at-end','unknown-duration','overnight','skipped'])assert.equal(row('during',id).items[0].overlap,false,id);
assert.equal(row('before','older').items[0].carry,true);
assert.equal(row('before','older').items[0].snooze.date,'2027-01-07');assert.equal(row('during','older'),undefined);
assert.deepEqual(dates('during','daily'),['2027-01-03','2027-01-05','2027-01-06','2027-01-07','2027-01-08','2027-01-09','2027-01-10']);
assert.deepEqual(dates('after','daily'),['2027-01-11','2027-01-12','2027-01-13','2027-01-14','2027-01-15','2027-01-16','2027-01-17']);
assert.equal(row('during','daily').items[0].next,true);assert.equal(row('during','daily').items[0].snooze.date,'2027-01-13');
assert.ok(row('after','daily').items.every(x=>!x.next&&!x.snooze));
assert.equal(row('before','daily'),undefined);
const all=JSON.stringify(m);for(const id of ['private','archived','done','outside'])assert.ok(!all.includes('priority-'+id),id);
assert.ok(!all.includes('private synthetic note'));assert.ok(!all.includes('Existing planned visit'));
assert.equal(m.total,Object.values(m.counts).reduce((a,b)=>a+b,0));
for(const [phase,records] of Object.entries(m.groups))assert.equal(m.counts[phase],records.reduce((n,row)=>n+row.items.length,0));
assert.equal(b.storage[K],raw);const stateBefore=j('state');
r("go('trip')");assert.match(b.html,/Priorities around this trip/);assert.match(b.html,/Possible time overlap with a planned activity: 2027-01-07/);
assert.match(b.html,/Snoozed until:<\/b> 2027-01-07 · 09:00 \(during trip\). Original deadline unchanged/);
assert.match(b.html,/&lt;img src=x onerror=alert\(1\)&gt;/);assert.doesNotMatch(b.html,/<img src=x/);
assert.doesNotMatch(b.html,/Do not show|private synthetic note|private note/);
assert.match(b.html,/Manage in My Priorities/);assert.match(b.html,/Suggested action/);
r("go('priorities')");assert.match(b.html,/View My trip/);assert.match(b.html,/Before trip \(/);assert.match(b.html,/During trip \(/);assert.match(b.html,/After trip \(/);
assert.deepEqual(j('state'),stateBefore);assert.equal(b.storage[K],raw);
r("go('today')");assert.doesNotMatch(b.html,/Priorities around this trip/,'P04 remains separate');
r("go('home')");assert.doesNotMatch(b.html,/Synthetic appointment|Priorities around this trip/,'no personal details exposed on Home');
// Saving changed trip dates recomputes rather than persisting a projection.
r("setupTrip()");
for(const [id,v] of Object.entries({tripName:'Synthetic Goa',tripDestination:'Goa',tripStartDate:'2027-01-11',tripEndDate:'2027-01-15',travellerCount:'1',tripType:'family',tripPace:'balanced',tripBudget:'moderate'}))b.field(id).value=v;
assert.equal(r('savePlannerProfile()'),true);m=model();assert.equal(m.start,'2027-01-11');assert.equal(m.end,'2027-01-15');
assert.deepEqual(dates('before','bill'),['2027-01-05']);assert.deepEqual(dates('during','return'),['2027-01-12']);
assert.match(b.html,/Saved trip dates: 2027-01-11 to 2027-01-15/);
assert.deepEqual(j('state.priorities'),rows);assert.deepEqual(j('state.activities'),activities);
const afterSave=b.storage[K];assert.ok(!Object.hasOwn(JSON.parse(afterSave),'priorityTravel'));
r("go('priorities');priorityOpen('priority-bill')");assert.doesNotMatch(b.html,/Priorities around this trip/);
r("priorityCancel()");assert.match(b.html,/Priorities around this trip/);
r("state.priorities.find(p=>p.id==='priority-bill').travelRelevant=false");assert.equal(model().groups.before.some(x=>x.id==='priority-bill'),false);
r("state.priorities.find(p=>p.id==='priority-bill').travelRelevant=true");
r("state.priorities.find(p=>p.id==='priority-bill').archived=true");assert.equal(model().groups.before.some(x=>x.id==='priority-bill'),false);
r("state.priorities.find(p=>p.id==='priority-bill').archived=false");
assert.equal(b.storage[K],afterSave); // no derived-state persistence
const calc=(t,rs,as=[])=>j('priorityTravelModel('+JSON.stringify(t)+','+JSON.stringify(rs)+','+JSON.stringify(as)+')');
for(const bad of [{...trip,startDate:''},{...trip,endDate:'2027-02-30'},{...trip,endDate:'2027-01-01'},{...trip,startDate:'2027-01-01',endDate:'2027-02-01'},{...trip,lifecycle:'cancelled'},{...trip,lifecycle:'completed'},{...trip,lifecycle:'postponed'}])assert.equal(calc(bad,rows).kind,'dates');
assert.equal(calc(trip,[],[]).kind,'optin');assert.equal(calc(trip,rows.filter(x=>!x.travelRelevant||x.archived)).kind,'optin');
assert.equal(calc(trip,[priority('completed','2027-01-07',{occurrences:{completed:[completion('2027-01-07')],snooze:null}})]).total,0);
const byDate=(a,rs)=>calc({...trip,startDate:a,endDate:a},rs);
let v=byDate('2024-02-29',[priority('month','2024-01-31',{recurrence:'monthly'}),priority('year','2020-02-29',{recurrence:'yearly'}),priority('quarter','2023-11-30',{recurrence:'quarterly'})]);
assert.equal(v.counts.during,3);assert.equal(v.counts.before,3);
v=byDate('2027-02-28',[priority('month','2027-01-31',{recurrence:'monthly'}),priority('year','2024-02-29',{recurrence:'yearly'})]);assert.equal(v.counts.during,2);
v=byDate('1900-01-01',[priority('min','1900-01-01',{recurrence:'daily'})]);assert.equal(v.from,'1900-01-01');assert.equal(v.total,8);
v=byDate('9999-12-31',[priority('max','9999-12-31',{recurrence:'daily'})]);assert.equal(v.to,'9999-12-31');assert.equal(v.total,1);
v=byDate('9999-12-31',[priority('old','1900-01-01',{recurrence:'daily'})]);assert.equal(v.counts.before,8);assert.equal(v.counts.during,1);assert.equal(v.counts.after,0);
const longTrip={...trip,startDate:'2027-01-01',endDate:'2027-01-31'};
v=calc(longTrip,Array.from({length:200},(_,i)=>priority('stress-'+i,'1900-01-01',{recurrence:'daily'})));
assert.equal(v.total,9200);assert.deepEqual(v.counts,{before:1600,during:6200,after:1400});assert.ok(Object.values(v.groups).every(g=>g.length===200));
const weekly=priority('week','2024-01-01',{recurrence:'weekly'});v=byDate('2024-02-05',[weekly]);assert.deepEqual(v.groups.during[0].items.map(i=>i.date),['2024-02-05']);
r("go('home');enterSample();go('trip')");assert.doesNotMatch(b.html,/Synthetic appointment|Priorities around this trip/);assert.equal(r('priorityRows().length'),0);assert.equal(b.storage[K],afterSave);
r('exitSample()');assert.deepEqual(j('state.priorities'),rows);
r("go('privacy');enterTemporary();go('trip')");assert.equal(r('priorityRows().length'),0);assert.doesNotMatch(b.html,/Priorities around this trip/);r('exitTemporary()');assert.equal(b.storage[K],afterSave);
const scratch=boot({[K]:afterSave});scratch.r("entryGuest();go('trip')");assert.equal(scratch.r('priorityRows().length'),0);assert.equal(scratch.storage[K],afterSave);
const broken=JSON.stringify({...init,priorities:[{...rows[0],travelRelevant:'yes'}]});const bad=boot({[K]:broken});bad.r("recoverGuest();go('trip')");assert.equal(bad.r('storageReadFailed'),true);assert.equal(bad.r('priorityTravelModel().kind'),'unavailable');assert.equal(bad.storage[K],broken);
console.log('PR-P03 passed: window edges, all recurrence projections, old backlog, completed/archive/opt-in filtering, local snooze, overlap, safe text, saved date recalculation, bounded distant dates, no writes, isolation and recovery.');
