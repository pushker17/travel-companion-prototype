/* PR-014B — restricted, invite-only Google Maps discovery broker.
   Server side only. Run behind an HTTPS reverse proxy; never expose env secrets. */
import http from 'node:http';
import {createHash,timingSafeEqual} from 'node:crypto';
import {pathToFileURL} from 'node:url';

const PLACES='https://places.googleapis.com/v1/';
const REGION_TYPES=new Set(['locality','sublocality','sublocality_level_1','sublocality_level_2','neighborhood','administrative_area_level_1','administrative_area_level_2','administrative_area_level_3','postal_town','colloquial_area']);
export const TOPICS=Object.freeze({
 sightseeing:['tourist attractions','tourist_attraction'],nature:['parks and nature attractions','park'],adventure:['adventure attractions','tourist_attraction'],culture:['museums and heritage sites','museum'],food:['restaurants','restaurant'],shopping:['shopping malls and markets','shopping_mall'],leisure:['recreation and attractions','tourist_attraction'],relaxation:['spas and wellness','spa'],walking:['parks for walking','park'],stay:['hotels','lodging'],airport:['airports','airport'],station:['railway stations','train_station'],essentials:['pharmacies','pharmacy'],bus:['bus stations','bus_station']
});
const own=(o,k)=>Object.hasOwn(o,k);
const record=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const exact=(o,keys)=>record(o)&&Object.keys(o).every(k=>keys.includes(k));
const text=(s,max=120)=>typeof s==='string'&&s.trim().length>0&&s.length<=max&&!/[\x00-\x1f\x7f]/.test(s);
const placeId=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,512}$/.test(s);
const numeric=(v,lo,hi)=>typeof v==='number'&&Number.isFinite(v)&&v>=lo&&v<=hi;
const coordinate=p=>record(p)&&numeric(p.latitude,-90,90)&&numeric(p.longitude,-180,180);
const viewport=v=>record(v)&&coordinate(v.low)&&coordinate(v.high)&&v.low.latitude<=v.high.latitude;
const inside=(p,v)=>coordinate(p)&&p.latitude>=v.low.latitude&&p.latitude<=v.high.latitude&&(v.low.longitude<=v.high.longitude?(p.longitude>=v.low.longitude&&p.longitude<=v.high.longitude):(p.longitude>=v.low.longitude||p.longitude<=v.high.longitude));
const clipped=(s,n)=>typeof s==='string'?s.replace(/[\x00-\x1f\x7f]/g,' ').slice(0,n).trim():'';
const regionType=t=>REGION_TYPES.has(t);
class DiscoveryError extends Error{constructor(status,code){super(code);this.status=status;this.code=code;}}
const fail=(status,code)=>{throw new DiscoveryError(status,code)};
const digest=s=>createHash('sha256').update(s).digest();
const secretEqual=(a,b)=>typeof a==='string'&&a.length<=256&&timingSafeEqual(digest(a),digest(b));
export function parseInput(body){
 if(!record(body)||!own(body,'op'))fail(400,'INVALID_INPUT');
 if(body.op==='regions'&&exact(body,['op','query'])&&text(body.query))return {op:'regions',query:body.query.trim()};
 if(body.op==='places'&&exact(body,['op','regionId','topic','query'])&&placeId(body.regionId)&&typeof body.topic==='string'&&own(TOPICS,body.topic)&&(body.query===''||text(body.query)))return {op:'places',regionId:body.regionId,topic:body.topic,query:body.query.trim()};
 if(body.op==='details'&&exact(body,['op','id'])&&placeId(body.id))return {op:'details',id:body.id};
 fail(400,'INVALID_INPUT');
}
function normalizePlace(p){
 if(!record(p)||!placeId(p.id)||!text(p.displayName?.text,240))return null;
 // Omit results with third-party attributions rather than dropping required credits.
 if(p.attributions!==undefined&&(!Array.isArray(p.attributions)||p.attributions.length))return null;
 const status=['OPERATIONAL','CLOSED_TEMPORARILY','CLOSED_PERMANENTLY'].includes(p.businessStatus)?p.businessStatus:'UNKNOWN';
 if(status==='CLOSED_PERMANENTLY')return null;
 return {id:p.id,name:clipped(p.displayName.text,240),address:clipped(p.formattedAddress,400),status};
}
const FIELDS='id,displayName,formattedAddress,businessStatus,attributions';
function validOrigin(s){try{const u=new URL(s);return u.protocol==='https:'&&u.origin===s&&!u.username&&!u.password&&!u.port&&/^[a-z0-9.-]+$/.test(u.hostname)&&u.hostname.includes('.')}catch{return false}}
export function createBroker({apiKey,pilotCode,allowedOrigin,dayLimit=100,minuteLimit=12,fetchImpl=globalThis.fetch,clock=()=>Date.now()}={}){
 if(!text(apiKey,256)||typeof pilotCode!=='string'||!(/^[A-Za-z0-9_-]{32,128}$/.test(pilotCode))||!validOrigin(allowedOrigin)||!Number.isInteger(dayLimit)||dayLimit<1||dayLimit>10000||!Number.isInteger(minuteLimit)||minuteLimit<1||minuteLimit>120)throw Error('Invalid broker configuration. Set server-only credentials, exact HTTPS origin and bounded quotas.');
 let day='',minute=-1,daily=0,burst=0,inflight=0;
 function reserve(count){
  const now=clock(),d=new Date(now).toISOString().slice(0,10),m=Math.floor(now/60000);
  if(d!==day){daily=0;day=d}if(m!==minute){burst=0;minute=m}
  // Reserve the whole operation before the first upstream call. Failed attempts are not refunded.
  if(daily+count>dayLimit||burst+count>minuteLimit)fail(429,'BUDGET_LIMIT');daily+=count;burst+=count;
 }
 async function provider(path,fields,body,operationSignal){
  const signal=AbortSignal.any([operationSignal,AbortSignal.timeout(7000)]);
  if(signal.aborted)fail(503,'PROVIDER_UNAVAILABLE');
  let response;try{response=await fetchImpl(PLACES+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-Goog-Api-Key':apiKey,'X-Goog-FieldMask':fields},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal});}catch{fail(503,'PROVIDER_UNAVAILABLE')}
  if(signal.aborted)fail(503,'PROVIDER_UNAVAILABLE');
  if(!response.ok)fail(response.status===429?429:503,response.status===429?'PROVIDER_LIMIT':'PROVIDER_UNAVAILABLE');
  // Bound untrusted upstream response bytes before parsing.
  try{
   const reader=response.body.getReader();let total=0;const chunks=[];
   for(;;){const {done,value}=await reader.read();if(signal.aborted){await reader.cancel();fail(503,'PROVIDER_UNAVAILABLE')}if(done)break;total+=value.byteLength;if(total>262144){await reader.cancel();fail(503,'PROVIDER_UNAVAILABLE')}chunks.push(Buffer.from(value))}
   return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  }catch{fail(503,'PROVIDER_UNAVAILABLE')}
 }
 async function operate(raw,signal=AbortSignal.timeout(10000)){
  const input=parseInput(raw);
  if(signal.aborted)fail(503,'PROVIDER_UNAVAILABLE');
  reserve(input.op==='places'?2:1);
  if(input.op==='regions'){
   const out=await provider('places:autocomplete','suggestions.placePrediction.placeId,suggestions.placePrediction.text.text',{input:input.query,includedPrimaryTypes:['(regions)'],includeQueryPredictions:false},signal);
   const items=(Array.isArray(out?.suggestions)?out.suggestions:[]).slice(0,5).map(x=>x?.placePrediction).filter(x=>placeId(x?.placeId)&&text(x?.text?.text,240)).map(x=>({id:x.placeId,name:clipped(x.text.text,240),address:'',status:'UNKNOWN'}));
   return {provider:'Google Maps',checkedAt:new Date(clock()).toISOString(),items};
  }
  if(input.op==='details'){
   const result=normalizePlace(await provider('places/'+input.id,FIELDS,undefined,signal));
   if(result&&result.id!==input.id)fail(503,'PROVIDER_UNAVAILABLE');
   return {provider:'Google Maps',checkedAt:new Date(clock()).toISOString(),items:result?[result]:[]};
  }
  const region=await provider('places/'+input.regionId,'id,displayName,types,viewport,attributions',undefined,signal);
  if(region?.id!==input.regionId||!text(region.displayName?.text,240)||!Array.isArray(region.types)||!region.types.some(regionType)||!viewport(region.viewport)||(region.attributions!==undefined&&(!Array.isArray(region.attributions)||region.attributions.length)))fail(422,'REGION_UNAVAILABLE');
  const [term,type]=TOPICS[input.topic];
  const out=await provider('places:searchText','places.'+FIELDS.split(',').join(',places.')+',places.location,places.types,places.primaryType',{textQuery:(input.query?input.query+' '+term:term)+' in '+region.displayName.text,includedType:type,strictTypeFiltering:true,pageSize:10,locationRestriction:{rectangle:region.viewport}},signal);
  const unique=new Set(),items=[];
  for(const p of (Array.isArray(out?.places)?out.places:[]).slice(0,10)){
   const item=inside(p?.location,region.viewport)&&(p.primaryType===type||(Array.isArray(p.types)&&p.types.includes(type)))?normalizePlace(p):null;
   if(item&&!unique.has(item.id)){items.push(item);unique.add(item.id)}
  }
  return {provider:'Google Maps',checkedAt:new Date(clock()).toISOString(),items};
 }
 function send(res,status,body,origin){
  if(res.destroyed||res.writableEnded)return;
  const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin','Content-Security-Policy':"default-src 'none'"};
  if(origin===allowedOrigin)headers['Access-Control-Allow-Origin']=allowedOrigin;
  res.writeHead(status,headers);res.end(JSON.stringify(body));
 }
 const handler=async(req,res)=>{
  const origin=req.headers.origin;
  if(req.url!=='/v1/discovery'||origin!==allowedOrigin){send(res,403,{error:'FORBIDDEN'},origin);return;}
  if(req.method==='OPTIONS'){
   res.writeHead(204,{'Access-Control-Allow-Origin':allowedOrigin,'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'content-type,authorization','Access-Control-Max-Age':'300','Cache-Control':'no-store','Vary':'Origin'});res.end();return;
  }
  if(req.method!=='POST'||!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers['content-type']||'')){send(res,415,{error:'INVALID_REQUEST'},origin);return;}
  const auth=req.headers.authorization;
  if(typeof auth!=='string'||!auth.startsWith('Bearer ')||!secretEqual(auth.slice(7),pilotCode)){send(res,401,{error:'AUTH_REQUIRED'},origin);return;}
  if(inflight>=4){send(res,429,{error:'BUSY'},origin);return;}
  inflight++;
  // Bound the whole operation and stop on HTTP disconnect. No new provider request after cancellation.
  const abort=new AbortController(),signal=AbortSignal.any([abort.signal,AbortSignal.timeout(10000)]);
  const closed=()=>abort.abort();res.once('close',closed);
  try{
   let size=0;const chunks=[];
   for await(const chunk of req){if(signal.aborted)fail(503,'UNAVAILABLE');size+=chunk.length;if(size>2048){send(res,413,{error:'REQUEST_TOO_LARGE'},origin);return;}chunks.push(chunk);}
   let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{fail(400,'INVALID_INPUT')}
   const data=await operate(body,signal);if(signal.aborted)fail(503,'UNAVAILABLE');send(res,200,data,origin);
  }catch(err){send(res,err instanceof DiscoveryError?err.status:503,{error:err instanceof DiscoveryError?err.code:'UNAVAILABLE'},origin);}
  finally{inflight--;res.removeListener('close',closed);abort.abort();}
 };
 return {handler,operate};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const broker=createBroker({apiKey:process.env.TC_MAPS_API_KEY,pilotCode:process.env.TC_DISCOVERY_PILOT_CODE,allowedOrigin:process.env.TC_DISCOVERY_WEB_ORIGIN,dayLimit:Number(process.env.TC_DISCOVERY_DAILY_LIMIT||100),minuteLimit:Number(process.env.TC_DISCOVERY_MINUTE_LIMIT||12)});
 // Bind locally. Production requires a managed TLS reverse proxy, rate limits and provider quota.
 const server=http.createServer({requestTimeout:12000,headersTimeout:8000,maxHeaderSize:8192},broker.handler);
 server.listen(Number(process.env.PORT||8787),'127.0.0.1',()=>console.log('Discovery broker listening on localhost. HTTPS proxy required.'));
}
