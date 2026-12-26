// PR-009C security regression tests. No network, real records or dependencies.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{webcrypto}=require('node:crypto');
const code=fs.readFileSync(__dirname+'/../js/app.js','utf8'),html=fs.readFileSync(__dirname+'/../index.html','utf8');
const K='travelCompanion.pr004.v1',U='travelCompanion.ui.v1',LEGACY='travel-companion-v02';
function boot(storage={}){
 let view='',allow=true,fail=false,alerts=[],writes=[],fields={},listeners={};
 const node=()=>({value:'',checked:false,hidden:false,open:false,dataset:{},classList:{toggle(){},add(){},remove(){}},setAttribute(){},focus(){},showModal(){this.open=true},close(){this.open=false},addEventListener(){}});
 const content={get innerHTML(){return view},set innerHTML(v){view=v;},addEventListener(){}};
 const document={getElementById:k=>k==='content'?content:(fields[k]??=node()),querySelectorAll:()=>[],querySelector:()=>null,documentElement:{dataset:{},style:{setProperty(){}}},addEventListener:(name,fn)=>{(listeners[name]??=[]).push(fn);}};
 const ctx={document,window:{scrollTo(){},scrollY:0,matchMedia(){return {matches:false,addEventListener(){}}}},URL,crypto:webcrypto,TextEncoder,btoa,
 localStorage:{getItem:k=>storage[k]??null,setItem(k,v){if(fail)throw Error('quota');storage[k]=v;writes.push(k)},removeItem(k){if(fail)throw Error('denied');delete storage[k]}},
 confirm:()=>allow,alert:v=>alerts.push(v),prompt:()=>null,console:{...console,warn(){}}};
 vm.createContext(ctx);vm.runInContext(code,ctx);vm.runInContext("if(localTripAvailable()==='absent')entryGuest();else recoverGuest()",ctx);
 return {run:s=>vm.runInContext(s,ctx),get view(){return view},storage,alerts,writes,listeners,field:document.getElementById,allow:x=>allow=x,fail:x=>fail=x};
}
(async()=>{
 const t=boot(),run=t.run,s=t.storage;
 assert.doesNotMatch(html+code,/<[a-z][^>]*\son[a-z]+\s*=/i,'no inline event attributes');
 assert.match(html,/script-src 'self'; script-src-attr 'none'/);assert.match(html,/connect-src 'none'/);
 assert.equal(run('personalisationEnabled()'),false);assert.equal(s[K],undefined);
 assert.equal(run("dispatchAction('__proto__')"),false);assert.equal(run("dispatchAction('constructor')"),false);
 assert.equal(run("dispatchAction('go','constructor')"),false);assert.equal(run("dispatchAction('savePlace','0;alert(1)')"),false);
 assert.equal(run("dispatchAction('go','privacy')"),true);assert.match(t.view,/Privacy &amp; Security/);
 // Simulate actual delegated click and change wiring, not just direct functions.
 let prevented=0;
 t.listeners.click[0]({target:{closest:()=>({tagName:'BUTTON',dataset:{action:'go',arg:'home'}})},preventDefault(){prevented++}});
 assert.equal(run('current'),'home');assert.equal(prevented,1);
 run("dispatchAction('go','privacy')");
 t.listeners.change[0]({target:{type:'checkbox',checked:true,dataset:{change:'historyConsent'}}});
 assert.equal(run('personalisationEnabled()'),true);
 run("state.trip.name='<em id=example>Example & text</em>';state.trip.destination='Goa';state.activities=[{id:'completed',title:'Fort Aguada',status:'Completed',guideKey:'aguada',category:'sightseeing'}];state.memories=[{id:'m',approved:true,text:'I enjoyed food and beaches.'}];state.feedback=[{id:'f',rating:'5'}];persist()");
 const saved=s[K];assert.ok(saved);
 run("go('trip')");assert.match(t.view,/&lt;em id=example&gt;Example &amp; text&lt;\/em&gt;/);assert.doesNotMatch(t.view,/<em id=example>/);
 // Expose nodes to the VM through a compact literal expression rather than a browser.
 assert.equal(run("validateViewElement({tagName:'SCRIPT',namespaceURI:'http://www.w3.org/1999/xhtml',attributes:[]})"),false);
 assert.equal(run("validateViewElement({tagName:'BUTTON',namespaceURI:'http://www.w3.org/1999/xhtml',attributes:[{name:'onclick',value:'x'}]})"),false);
 assert.equal(run("validateViewElement({tagName:'A',namespaceURI:'http://www.w3.org/1999/xhtml',attributes:[{name:'href',value:'javascript:alert(1)'}]})"),false);
 assert.equal(run("validateViewElement({tagName:'DIV',namespaceURI:'http://www.w3.org/1999/xhtml',attributes:[{name:'class',value:'card'}]})"),true);
 assert.match(run("assistantResponse('Use my approved travel memories.')"),/I enjoyed food and beaches/);
 assert.ok(!run("relatedGuides(guideByKey('candolim'),'new').some(g=>g.key==='aguada')"));
 const oldConsentTab=boot(s);run("setPersonalisation(false)");assert.equal(JSON.parse(s[U]).personalisationConsent,false);oldConsentTab.run("changeUiSetting('theme','dark')");assert.equal(JSON.parse(s[U]).personalisationConsent,false,'unrelated UI writes do not restore revoked consent');
 assert.equal(s[K],saved);assert.match(run("assistantResponse('Use my approved travel memories.')"),/personalisation is off/);
 assert.ok(run("relatedGuides(guideByKey('candolim'),'new').some(g=>g.key==='aguada')"));
 assert.ok(run("relatedGuides(guideByKey('candolim'),'personal').every(g=>!g.visited&&!/completed|memories|saved this/.test(g.reason))"));
 const reload=boot(s);assert.equal(reload.run('personalisationEnabled()'),false);assert.equal(reload.run('state.memories.length'),1);
 run("go('privacy');enterTemporary()");assert.equal(run('temporaryMode'),true);assert.equal(run('state.activities.length'),0);
 run("state.trip.name='Temporary only';persist();enterSample();exportLocalData();eraseCategory('feedback');eraseAllLocalData()");
 assert.equal(s[K],saved);assert.equal(run('demoMode'),false);assert.equal(run('setPersonalisation(true)'),false);
 run('exitTemporary()');assert.equal(run('temporaryMode'),false);assert.equal(s[K],saved);assert.match(run('state.trip.name'),/Example/);
 const stale=boot(s);run("state.trip.name='Updated trip';persist()");const newer=s[K];
 assert.equal(stale.run("commitRecordChange(()=>{state.trip.name='stale overwrite'})"),false);assert.equal(s[K],newer);
 assert.match(stale.alerts.at(-1),/another tab/);
 t.fail(true);assert.equal(run("commitRecordChange(()=>{state.trip.name='failed write'})"),false);assert.equal(run('state.trip.name'),'Updated trip');t.fail(false);
 assert.equal(s[K],newer);
 for(const raw of ['x'.repeat(2000001),'not json','{"schemaVersion":1,"activities":{}}','{"schemaVersion":1,"trip":{"destination":["bad"]}}','{"schemaVersion":1,"__proto__":{"polluted":true}}']){
  const corruptStorage={[K]:raw};const bad=boot(corruptStorage);assert.equal(bad.run('storageReadFailed'),true);assert.equal(bad.run('persist()'),false);assert.equal(corruptStorage[K],raw);assert.equal(bad.run('({}).polluted'),undefined);
 }
 const {decryptBackup}=await import('../tools/decrypt-backup.mjs');
 const pass='example recovery phrase';
 const envelope=await run("encryptBackupPayload(JSON.stringify(state),'example recovery phrase')");
 const other=await run("encryptBackupPayload(JSON.stringify(state),'example recovery phrase')");
 assert.notEqual(envelope.kdf.salt,other.kdf.salt);assert.notEqual(envelope.cipher.iv,other.cipher.iv);
 assert.doesNotMatch(JSON.stringify(envelope),/Updated trip|I enjoyed|example recovery phrase/);
 assert.equal((await decryptBackup(envelope,pass)).trip.name,'Updated trip');
 await assert.rejects(decryptBackup(envelope,'wrong recovery phrase'));
 const tampered=JSON.parse(JSON.stringify(envelope));const bytes=Buffer.from(tampered.ciphertext,'base64');bytes[0]^=1;tampered.ciphertext=bytes.toString('base64');
 await assert.rejects(decryptBackup(tampered,pass));
 await assert.rejects(decryptBackup({...envelope,kdf:{...envelope.kdf,iterations:999999999}},pass));
 run("go('privacy')");t.allow(false);run("eraseCategory('feedback')");assert.equal(run('state.feedback.length'),1);
 t.allow(true);run("eraseCategory('feedback')");assert.equal(run('state.feedback.length'),0);assert.equal(run('state.memories.length'),1);
 const beforeDelete=s[K];t.field('eraseConfirm').value='delete';run('eraseAllLocalData()');assert.equal(s[K],beforeDelete);
 t.field('eraseConfirm').value='DELETE';t.allow(false);run('eraseAllLocalData()');assert.equal(s[K],beforeDelete);
 t.allow(true);s[LEGACY]='old data';s.unrelated='keep me';run('eraseAllLocalData()');assert.equal(s[K],undefined);assert.equal(s[U],undefined);assert.equal(s[LEGACY],undefined);assert.equal(s.unrelated,'keep me');
 assert.equal(run('state.activities.length'),0);assert.equal(run('ui.personalisationConsent'),false);
 // Export real generated HTML for optional independent parser-based template audit.
 if(process.env.MARKUP_DUMP){
  const snapshots=[];const capture=source=>{run(source);snapshots.push(t.view);};
  capture("go('home')");capture("enterSample()");capture("go('trip')");capture("setTripView('overview')");capture("setupTrip()");capture("setSettingsTab('build')");capture("setSettingsTab('manual')");
  capture("go('explore')");capture("openGuide('candolim')");for(const x of ['nearby','facilities','sources'])capture("setGuideView('"+x+"')");
  capture("go('help');quickAssistant('Review my itinerary and tell me what to watch for.')");capture("go('review')");capture("setRecordTab('review','history')");capture("go('memory')");capture("go('feedback')");capture("go('privacy')");capture("beginTour(false)");capture("moveTour(1)");capture("exitSample()");
  fs.writeFileSync(process.env.MARKUP_DUMP,JSON.stringify(snapshots));
 }
 console.log('PR-009C passed: strict action routing, CSP contract, safe text rendering, consent, local isolation, malformed/stale data, rollback, selective and complete deletion, authenticated encrypted backup + tampering and wrong-passphrase rejection.');
})().catch(e=>{console.error(e);process.exitCode=1;});
