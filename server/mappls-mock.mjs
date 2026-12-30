/* PR-023A/A.1. Synthetic provider only. No upstream URL, API key, or network client.
 * Single-process durable test store; NOT a production deployment or quota store. */
import {createHash,randomBytes} from 'node:crypto';
import {openSync,closeSync,readFileSync,writeFileSync,renameSync,unlinkSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {parseInput,TOPICS} from './discovery.mjs';

const LABEL='Synthetic test data — not Mappls results';
const PROVIDER='mappls-mock';
const hash=s=>createHash('sha256').update(s).digest('hex');
const token=()=>randomBytes(32).toString('hex');
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const rec=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const exact=(o,keys)=>rec(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const uint=n=>Number.isSafeInteger(n)&&n>=0;
const fail=(status,code)=>{throw Object.assign(new Error(code),{status,code})};
const configError=()=>new Error('Invalid mock configuration');
const empty=()=>({version:1,invites:{},sessions:{},quota:{minute:-1,minuteCount:0,day:'',dayCount:0,month:'',monthCount:0,perInvite:{}}});
function validateStore(s){
 if(!exact(s,['version','invites','sessions','quota'])||s.version!==1||!rec(s.invites)||!rec(s.sessions)||Object.keys(s.invites).length>20||Object.keys(s.sessions).length>20)return false;
 for(const [k,v] of Object.entries(s.invites))if(!hex(k)||!exact(v,['expires','used'])||!uint(v.expires)||typeof v.used!=='boolean')return false;
 for(const [k,v] of Object.entries(s.sessions))if(!hex(k)||!exact(v,['invite','expires','instance'])||!hex(v.invite)||!Object.hasOwn(s.invites,v.invite)||!uint(v.expires)||!hex(v.instance))return false;
 const q=s.quota;if(!exact(q,['minute','minuteCount','day','dayCount','month','monthCount','perInvite'])||!Number.isSafeInteger(q.minute)||q.minute< -1||!uint(q.minuteCount)||!uint(q.dayCount)||!uint(q.monthCount)||!/^(?:|\d{4}-\d{2}-\d{2})$/.test(q.day)||!/^(?:|\d{4}-\d{2})$/.test(q.month)||!rec(q.perInvite)||Object.keys(q.perInvite).length>20)return false;
 return Object.entries(q.perInvite).every(([k,n])=>hex(k)&&Object.hasOwn(s.invites,k)&&uint(n));
}
// Lock excludes another process. Atomic replacement provides restart persistence for
// normal local shutdown; crash recovery and multi-instance transactions are live-stage gates.
export function createMockStore(directory){
 const lock=join(directory,'mock.lock'),file=join(directory,'mock-state.json'),tmp=join(directory,'mock-state.tmp');
 let fd=openSync(lock,'wx',0o600),closed=false;
 try{if(!existsSync(file))writeFileSync(file,JSON.stringify(empty()),{mode:0o600,flag:'wx'});if(!validateStore(JSON.parse(readFileSync(file,'utf8'))))throw configError();}
 catch(e){closeSync(fd);unlinkSync(lock);throw e;}
 function transact(fn){
  if(closed)throw Error('Store unavailable');
  const raw=readFileSync(file,'utf8');if(raw.length>64000)throw Error('Store unavailable');
  const data=JSON.parse(raw);if(!validateStore(data))throw Error('Store unavailable');
  const result=fn(data);
  if(!validateStore(data))throw Error('Store unavailable');
  // Same directory, atomic rename. No fallback to an empty store on read/write failure.
  try{writeFileSync(tmp,JSON.stringify(data),{mode:0o600,flag:'wx'});renameSync(tmp,file);}
  catch(e){throw Error('Store unavailable');}
  return result;
 }
 return Object.freeze({transact,close(){if(!closed){closed=true;closeSync(fd);unlinkSync(lock);}}});
}
const CITIES=Object.freeze(['Pune','Goa','Jaipur']);
const cityId=city=>'mock_region_'+city.toLowerCase();
const placeId=(city,topic,n)=>'mock_place_'+city.toLowerCase()+'_'+topic+'_'+n;
const regionItem=city=>({id:cityId(city),name:city+' (synthetic region)',address:'',status:'UNKNOWN'});
const placeItem=(city,topic,n)=>({id:placeId(city,topic,n),name:'Mock '+city+' '+topic+' '+n,address:'Synthetic fixture — no real address',status:'UNKNOWN'});
const response=(items,now)=>({schemaVersion:1,provider:PROVIDER,attribution:LABEL,checkedAt:new Date(now).toISOString(),items});
const localOrigin=s=>typeof s==='string'&&/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(s)&&Number(s.split(':').at(-1))<=65535;
export function createMapplsMockBroker({origin,store,enabled=()=>false,clock=()=>Date.now(),limits={}}={}){
 if(!localOrigin(origin)||!store||typeof store.transact!=='function'||typeof enabled!=='function'||typeof clock!=='function'||!rec(limits))throw configError();
 const cap={inviteDay:15,day:300,month:9000,minute:12,concurrent:4,...limits};
 const maxima={inviteDay:15,day:300,month:9000,minute:12,concurrent:4};
 if(!exact(cap,Object.keys(maxima))||Object.keys(maxima).some(k=>!Number.isInteger(cap[k])||cap[k]<1||cap[k]>maxima[k]))throw configError();
 const instance=token(),scopes=new Map();let inFlight=0;
 const now=()=>{const n=clock();if(!uint(n)||n>8640000000000000)fail(503,'UNAVAILABLE');return n;};
 const tx=fn=>{try{return store.transact(fn)}catch(e){if(e?.code&&Number.isInteger(e.status))throw e;fail(503,'STORE_UNAVAILABLE');}};
 const gate=()=>{if(enabled()!==true)fail(503,'MOCK_DISABLED');};
 function issueInvite(){
  gate();const t=token(),n=now();tx(s=>{if(Object.keys(s.invites).length>=20)fail(429,'INVITE_LIMIT');s.invites[hash(t)]={expires:n+15*60000,used:false};});return t;
 }
 function exchange(body){
  gate();if(!exact(body,['invite'])||!hex(body.invite))fail(400,'INVALID_INPUT');
  const t=token(),n=now(),k=hash(body.invite),h=hash(t);
  tx(s=>{const invite=s.invites[k];if(!invite||invite.used||invite.expires<=n)fail(401,'AUTH_REQUIRED');invite.used=true;s.sessions[h]={invite:k,expires:n+10*60000,instance};});
  scopes.set(h,{regions:new Set(),places:new Set()});
  return {schemaVersion:1,provider:PROVIDER,session:t,expiresAt:new Date(n+10*60000).toISOString()};
 }
 function authorize(s,h,n){const v=s.sessions[h];if(!v||v.instance!==instance||v.expires<=n||!scopes.has(h))fail(401,'AUTH_REQUIRED');return v;}
 function revoke(h){tx(s=>{if(s.sessions[h]?.instance===instance)delete s.sessions[h];});scopes.delete(h);return {revoked:true};}
 function reserve(h,count,n){
  tx(s=>{
   const v=authorize(s,h,n),q=s.quota,d=new Date(n).toISOString().slice(0,10),m=d.slice(0,7),minute=Math.floor(n/60000);
   if((q.day&&d<q.day)||(q.month&&m<q.month)||minute<q.minute)fail(503,'CLOCK_UNAVAILABLE');
   if(q.minute!==minute){q.minute=minute;q.minuteCount=0;}
   if(q.day!==d){q.day=d;q.dayCount=0;q.perInvite={};}
   if(q.month!==m){q.month=m;q.monthCount=0;}
   const used=q.perInvite[v.invite]||0;
   if(used+count>cap.inviteDay||q.dayCount+count>cap.day||q.monthCount+count>cap.month||q.minuteCount+count>cap.minute)fail(429,'BUDGET_LIMIT');
   q.perInvite[v.invite]=used+count;q.dayCount+=count;q.monthCount+=count;q.minuteCount+=count;
  });
 }
 function operate(h,raw,signal){
  gate();if(signal.aborted)fail(503,'UNAVAILABLE');const n=now();
  // Validate legacy minimal operation contract, then scope to synthetic IDs only.
  let input;try{input=parseInput(raw);}catch{fail(400,'INVALID_INPUT');}
  tx(s=>authorize(s,h,n));const scope=scopes.get(h);
  if(input.op==='regions'){
   if(!/^[a-zA-Z ]{1,40}$/.test(input.query))fail(400,'FIXTURE_ONLY');
   reserve(h,1,n);const items=CITIES.filter(c=>c.toLowerCase()===input.query.toLowerCase()).map(regionItem);
   scope.regions=new Set(items.map(x=>x.id));scope.places.clear();return response(items,n);
  }
  if(input.op==='places'){
   const city=CITIES.find(c=>cityId(c)===input.regionId);
   if(!city||!scope.regions.has(input.regionId)||!/^[a-zA-Z0-9 ]{0,40}$/.test(input.query))fail(400,'FIXTURE_ONLY');
   reserve(h,2,n);const items=[1,2].map(i=>placeItem(city,input.topic,i)).filter(x=>!input.query||x.name.toLowerCase().includes(input.query.toLowerCase()));
   scope.places=new Set(items.map(x=>x.id));return response(items,n);
  }
  if(!scope.regions.has(input.id)&&!scope.places.has(input.id))fail(400,'FIXTURE_ONLY');
  reserve(h,1,n);const items=CITIES.flatMap(c=>[regionItem(c),...Object.keys(TOPICS).flatMap(t=>[1,2].map(i=>placeItem(c,t,i)))]).filter(x=>x.id===input.id);
  return response(items,n);
 }
 const send=(res,status,data)=>{if(res.destroyed||res.writableEnded)return;res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'",'Referrer-Policy':'no-referrer','Vary':'Origin'});res.end(JSON.stringify(data));};
 const handler=async(req,res)=>{
  if(req.headers.origin!==origin||req.headers.host!==new URL(origin).host||!['/v1/mock/session','/v1/mock/revoke','/v1/discovery'].includes(req.url)){send(res,403,{error:'FORBIDDEN'});return;}
  if(req.method!=='POST'||!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers['content-type']||'')){send(res,415,{error:'INVALID_REQUEST'});return;}
  const auth=req.headers.authorization;
  if(req.url!=='/v1/mock/session'&&!(typeof auth==='string'&&/^Bearer [a-f0-9]{64}$/.test(auth))){send(res,401,{error:'AUTH_REQUIRED'});return;}
  if(inFlight>=cap.concurrent){send(res,429,{error:'BUSY'});return;}
  inFlight++;const abort=new AbortController(),signal=AbortSignal.any([abort.signal,AbortSignal.timeout(5000)]);
  const closed=()=>abort.abort();res.once('close',closed);
  const timeout=setTimeout(()=>{send(res,408,{error:'REQUEST_TIMEOUT'});req.destroy();},5000);
  try{
   if(req.url!=='/v1/mock/revoke')gate();
   let size=0;const parts=[];for await(const chunk of req){if(signal.aborted)fail(503,'UNAVAILABLE');size+=chunk.length;if(size>2048){send(res,413,{error:'REQUEST_TOO_LARGE'});return;}parts.push(chunk);}
   let data;try{data=JSON.parse(Buffer.concat(parts).toString('utf8'));}catch{fail(400,'INVALID_INPUT');}
   if(signal.aborted)fail(503,'UNAVAILABLE');
   const h=auth&&hash(auth.slice(7));
   const out=req.url==='/v1/mock/session'?exchange(data):req.url==='/v1/mock/revoke'?(exact(data,[])?revoke(h):fail(400,'INVALID_INPUT')):operate(h,data,signal);
   if(signal.aborted)fail(503,'UNAVAILABLE');send(res,200,out);
  }catch(e){send(res,Number.isInteger(e.status)?e.status:503,{error:e.code||'UNAVAILABLE'});}
  finally{clearTimeout(timeout);res.removeListener('close',closed);abort.abort();inFlight--;}
 };
 return Object.freeze({handler,issueInvite});
}
