/* PR-020A/B: static PWA, public-only cache, fail-closed and exact scope. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),{webcrypto}=require('node:crypto');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f)),text=f=>read(f).toString();
const html=text('index.html'),worker=text('sw.js'),platform=text('js/platform.js'),manifest=JSON.parse(text('manifest.webmanifest'));
const pack=JSON.parse(worker.match(/const FILES = Object\.freeze\((\{[\s\S]*?\})\);/)[1]);
const scope='https://example.test/travel-companion-prototype/',prefix='travel-companion-public-shell:'+scope+':',cacheName=prefix+'pr020ab',previous=prefix+'older',unrelated='travel-companion-public-shell:https://example.test/another-project/:earlier';
const expected=['index.html',...['js/css/styles.css','js/account-config.js','js/account-client.js','js/account.js','js/app.js','js/platform.js','manifest.webmanifest','js/app-icon-192.png','js/app-icon-512.png'].map(p=>p+'?v=pr020ab')];
assert.deepEqual(Object.keys(pack),expected);
assert.equal(spawnSync(process.execPath,[path.join(root,'tools/build-offline-pack.mjs'),'--check'],{encoding:'utf8'}).status,0);
assert.equal(manifest.id,'./');assert.equal(manifest.scope,'./');assert.equal(manifest.start_url,'./');assert.equal(manifest.display,'standalone');
assert.equal(manifest.icons.length,2);
for(const n of [192,512]){
 const icon=manifest.icons.find(i=>i.sizes===n+'x'+n);assert.equal(icon.src,'js/app-icon-'+n+'.png?v=pr020ab');assert.equal(icon.type,'image/png');
 const png=read(icon.src.split('?')[0]);assert.equal(png.readUInt32BE(16),n);assert.equal(png.readUInt32BE(20),n);
}
assert.match(html,/manifest-src 'self'/);assert.match(html,/connect-src 'none'/);assert.match(html,/worker-src 'self'/);
assert.doesNotMatch(html,/\son[a-z]+\s*=/i);assert.doesNotMatch(platform,/\b(?:localStorage|sessionStorage|indexedDB|fetch|XMLHttpRequest|sendBeacon|Notification|PushManager)\b\s*[.(]/);
assert.doesNotMatch(worker,/addEventListener\(['"](?:push|sync|periodicsync|notificationclick|message)['"]|skipWaiting\s*\(|importScripts\s*\(/);
assert.doesNotMatch(JSON.stringify(pack),/pdf-import|vendor|backup|api|private|token/i);
assert.equal(Object.values(pack).every(x=>/^[a-f0-9]{64}$/.test(x)),true);
function mock(){
 const listeners={},memory=new Map([[previous,new Map()],[unrelated,new Map()]]),requests=[],messages=[];let claims=0,offline=false,badAsset='',badMime='',putFail=false;
 const output=(url,body,contentType='text/html',status=200)=>{
  const r=new Response(body,{status,headers:{'content-type':contentType}});Object.defineProperty(r,'url',{value:url});Object.defineProperty(r,'type',{value:'basic'});return r;
 };
 const cacheOf=name=>{
  if(!memory.has(name))memory.set(name,new Map());
  return memory.get(name);
 };
 const caches={keys:async()=>[...memory.keys()],open:async name=>({put:async(k,v)=>{if(putFail)throw Error('Quota');cacheOf(name).set(k,v)},keys:async()=>[...cacheOf(name).keys()]}),delete:async n=>memory.delete(n),match:async(k,{cacheName}={})=>memory.get(cacheName)?.get(k)?.clone()};
 const fetch=async(req,opts={})=>{
  requests.push([req,opts]);if(offline)throw Error('offline');
  const url=new URL(req.url),relative=url.href.slice(scope.length);
  if(req.mode==='navigate')return output(req.url,'new-online-document');
  const item=relative.split('?')[0],ext=item.split('.').pop(),mime={js:'text/javascript',css:'text/css',png:'image/png',html:'text/html',webmanifest:'application/manifest+json'}[ext];
  if(!expected.includes(relative))return output(req.url,'unexpected','text/plain',404);
  return output(req.url,relative===badAsset?'tampered':read(item),relative===badMime?'text/plain':mime);
 };
 const self={registration:{scope},addEventListener:(n,f)=>listeners[n]=f,clients:{claim:async()=>{claims++},matchAll:async()=>[{postMessage:m=>messages.push(m)}]}};
 vm.runInNewContext(worker,{self,caches,fetch,Request,URL,Response,Headers,TextDecoder,Uint8Array,crypto:webcrypto,Map,Set,Promise,Error});
 const lifecycle=name=>{let wait;listeners[name]({waitUntil:p=>wait=p});assert.ok(wait);return wait};
 const request=(url,mode='navigate',method='GET',headers=new Headers())=>{let response;listeners.fetch({request:{url,mode,method,headers},respondWith:p=>response=p});return response};
 return {lifecycle,request,memory,requests,messages,get claims(){return claims},offline:v=>offline=v,badAsset:v=>badAsset=v,badMime:v=>badMime=v,putFail:v=>putFail=v};
}
(async()=>{
 let m=mock();await m.lifecycle('install');assert.equal(m.memory.get(cacheName).size,expected.length);assert.ok(m.memory.has(previous));assert.ok(m.memory.has(unrelated));
 assert.equal(m.requests.length,expected.length);for(const [r] of m.requests){assert.equal(r.method,'GET');assert.equal(r.credentials,'omit');assert.equal(r.redirect,'error');assert.equal(r.mode,'same-origin');assert.ok(r.url.startsWith(scope));}
 await m.lifecycle('activate');assert.equal(m.claims,1);assert.ok(!m.memory.has(previous));assert.ok(m.memory.has(unrelated));assert.deepEqual(m.messages,['public-offline-shell-ready']);
 assert.equal(await (await m.request(scope)).text(),'new-online-document');
 m.offline(true);const offline=await m.request(scope),offlineHtml=await offline.text();
 assert.match(offlineHtml,/data-offline-shell="true"/);assert.equal(offline.headers.get('cache-control'),'no-store');
 assert.equal(offlineHtml.replace(' data-offline-shell="true"',''),html);
 assert.equal(await m.memory.get(cacheName).get(scope+'index.html').clone().text(),html);
 assert.match(await(await m.request(scope+'index.html')).text(),/data-offline-shell="true"/);
 const originalIndex=m.memory.get(cacheName).get(scope+'index.html');m.memory.get(cacheName).set(scope+'index.html',new Response('tampered'));
 await assert.rejects(m.request(scope),/offline/);m.memory.get(cacheName).set(scope+'index.html',originalIndex);
 assert.match(await(await m.request(scope+'js/app.js?v=pr020ab','same-origin')).text(),/APP_RELEASE/);
 for(const url of [scope+'something',scope+'?record=private',scope+'api/me',scope+'js/app.js?v=unknown','https://example.test/other-project/','https://remote.test/api',scope+'js/vendor/pdfjs-5.6.205/pdf.min.mjs'])assert.equal(m.request(url),undefined,url);
 assert.equal(m.request(scope,'navigate','POST'),undefined);assert.equal(m.request(scope,'navigate','GET',new Headers({Authorization:'synthetic'})),undefined);assert.equal(m.request(scope+'js/app.js?v=pr020ab','same-origin','GET',new Headers({Range:'bytes=0-3'})),undefined);
 m.memory.delete(cacheName);await assert.rejects(m.request(scope),/offline/);assert.ok(!m.memory.has(cacheName));
 for(const failure of ['hash','mime','network','quota']){
  m=mock();if(failure==='hash')m.badAsset('js/app.js?v=pr020ab');if(failure==='mime')m.badMime('index.html');if(failure==='network')m.offline(true);if(failure==='quota')m.putFail(true);
  await assert.rejects(m.lifecycle('install'));assert.ok(!m.memory.has(cacheName));assert.ok(m.memory.has(previous));assert.ok(m.memory.has(unrelated));
 }
 console.log('PR-020A/B: fixed manifest, verified public assets, scoped cache, online-first navigation, offline fallback, failed install/eviction, no private/dynamic data or cross-scope deletion passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
