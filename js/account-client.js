/* PR-010 | Supabase Auth + PostgREST transport.
   Public project key only; session credentials stay in this closure, never in storage. */
function createTravelAccountClient(config,fetcher=globalThis.fetch){
 const valid=!!(config&&/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(config.url||'')&&/^sb_publishable_[A-Za-z0-9_-]{10,240}$/.test(config.publishableKey||'')&&typeof fetcher==='function');
 let session=null,refreshing=null,generation=0;
 class AccountError extends Error{constructor(kind){super(kind);this.kind=kind;}}
 const fail=k=>{throw new AccountError(k);};
 const check=()=>{if(!valid)fail('not_configured');};
 async function request(path,{method='GET',body,token}={}){
  check();
  const headers={'apikey':config.publishableKey,'Accept':'application/json'};
  if(body!==undefined)headers['Content-Type']='application/json';
  if(token)headers.Authorization='Bearer '+token;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{
   const res=await fetcher(config.url+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
   const text=await res.text();if(text.length>8500000)fail('invalid_response');
   let result=null;try{result=text?JSON.parse(text):null;}catch{if(res.ok)fail('invalid_response');}
   if(!res.ok){
    if(result?.message==='TC_REVISION_CONFLICT')fail('conflict');
    if(result?.message==='TC_INVALID_DATA')fail('invalid_data');
    if(res.status===429)fail('rate_limited');
    if(res.status===401||res.status===403)fail('unauthorized');
    if(res.status>=500)fail('network');
    fail('rejected');
   }
   return result;
  }catch(e){if(e instanceof AccountError)throw e;fail('network');}
  finally{clearTimeout(timer);}
 }
 function parseSession(data,expectedUser){
  // Provider-issued access token is used only as a bearer token for this project's API.
  const user=data?.user;
  if(typeof data?.access_token!=='string'||data.access_token.length>16384||typeof data?.refresh_token!=='string'||data.refresh_token.length>4096||!data.access_token||!data.refresh_token||!user||typeof user.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user.id)||!Number.isFinite(Number(data.expires_in))||Number(data.expires_in)<=0)fail('invalid_response');
  if(expectedUser&&expectedUser!==user.id)fail('unauthorized');
  return {access:data.access_token,refresh:data.refresh_token,id:user.id,email:String(user.email||'').slice(0,254),expires:Date.now()+Math.min(Number(data.expires_in),86400)*1000};
 }
 async function sendCode(email){
  check();if(typeof email!=='string'||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail('invalid_email');
  await request('/auth/v1/otp',{method:'POST',body:{email,create_user:config.allowNewAccounts===true}});
 }
 async function verifyCode(email,code){
  check();if(typeof email!=='string'||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!/^\d{6,10}$/.test(code))fail('invalid_code');
  const g=++generation;
  const data=await request('/auth/v1/verify',{method:'POST',body:{email,token:code,type:'email'}});
  const next=parseSession(data);
  if(next.email.toLowerCase()!==email.toLowerCase()){try{await request('/auth/v1/logout?scope=local',{method:'POST',token:next.access});}catch{}fail('unauthorized');}
  if(g!==generation)fail('unauthorized');
  session=next;
  return {id:next.id,email:next.email};
 }
 async function access(){
  if(!session)fail('unauthorized');
  if(session.expires>Date.now()+60000)return session.access;
  if(!refreshing){
   const previous=session,g=generation;
   const task=(async()=>{
    const data=await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:previous.refresh}});
    const next=parseSession(data,previous.id);
    if(g!==generation||session!==previous)fail('unauthorized');
    session=next;return next.access;
   })();
   refreshing=task;task.then(()=>{if(refreshing===task)refreshing=null;},()=>{if(refreshing===task)refreshing=null;});
  }
  return refreshing;
 }
 async function readWorkspace(){
  const token=await access(),g=generation;
  // No owner id is accepted: Postgres RLS filters by the verified JWT identity.
  const rows=await request('/rest/v1/tc_workspaces?select=revision,data,history_consent,updated_at',{token});
  if(g!==generation||!session)fail('unauthorized');
  if(!Array.isArray(rows)||rows.length>1)fail('invalid_response');
  if(!rows.length)return {revision:0,data:null,history_consent:false,updated_at:null};
  const row=rows[0];
  if(!row||!Number.isSafeInteger(row.revision)||row.revision<1||row.revision>=2147483647||typeof row.history_consent!=='boolean'||!(row.data===null||(typeof row.data==='object'&&!Array.isArray(row.data)))||typeof row.updated_at!=='string'||!Number.isFinite(Date.parse(row.updated_at)))fail('invalid_response');
  if(row.data===null&&row.history_consent)fail('invalid_response');
  return row;
 }
 async function writeWorkspace(expectedRevision,data,consent){
  if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0||expectedRevision>=2147483646||typeof consent!=='boolean'||(data===null&&consent)||!(data===null||(typeof data==='object'&&!Array.isArray(data))))fail('invalid_data');
  const token=await access(),g=generation;
  const result=await request('/rest/v1/rpc/tc_write_workspace',{method:'POST',token,body:{p_expected_revision:expectedRevision,p_data:data,p_history_consent:consent}});
  if(g!==generation||!session)fail('unauthorized');
  if(!result||result.revision!==expectedRevision+1||typeof result.updated_at!=='string'||!Number.isFinite(Date.parse(result.updated_at)))fail('invalid_response');
  return result;
 }
 async function signOut(){
  const old=session;session=null;generation++;refreshing=null;
  if(!old)return true;
  try{await request('/auth/v1/logout?scope=local',{method:'POST',token:old.access});return true;}catch{return false;}
 }
 return Object.freeze({configured:valid,allowNewAccounts:config?.allowNewAccounts===true,sendCode,verifyCode,readWorkspace,writeWorkspace,signOut});
}
