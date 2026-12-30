/* PR-020A/B — scoped, opt-in, release-verified public app shell.
 * No dynamic caching, personal data, messaging to external services, sync or push. */
'use strict';
const RELEASE = 'pr021d2';
const SCOPE = self.registration.scope;
const PREFIX = 'travel-companion-public-shell:' + SCOPE + ':';
const CACHE = PREFIX + RELEASE;
// OFFLINE_PACK_BEGIN
const FILES = Object.freeze({
 "index.html": "0318f794f544e2160510ae877119b82997377ec0b31566b248d966f1efb92235",
 "js/css/styles.css?v=pr021d2": "00ac1e38a460d617c3e2ff41d718e1f320128801db468396a2f14deb4d05df9c",
 "js/account-config.js?v=pr021d2": "d4b301c74f0772dc64e603c0c2b1ad60dc5a48e328bb958982f88de70764beed",
 "js/account-client.js?v=pr021d2": "3c67f4a594b925b071ed162c4c486ab364c87544865d92bb2cf93d1ad12884ed",
 "js/account.js?v=pr021d2": "a9db2b098dcb1d590063d4219c54e7de7fbf405283dd74a97d1674f05f74e3c1",
 "js/app.js?v=pr021d2": "01fb0b60e7bc1f403643eaf458b73ec822c82290fab7b8f6a13937b92bb09dbc",
 "js/platform.js?v=pr021d2": "1aec50174e41f0d662f207a67844861ef0ed35d1917ddb92c9299120a2905cd3",
 "manifest.webmanifest?v=pr021d2": "bb71fac5cc92a20881c5ea7e7ff27afba0f0484f75691368bfed6a9b45e78c3e",
 "js/app-icon-192.png?v=pr021d2": "d254320d87bdf3487258f5c01252aae072b6bf1a3cfcc55f726a5aa528707cf8",
 "js/app-icon-512.png?v=pr021d2": "5fd935a3c18b1e9b4e3d0d19a52b3c88efd6d268bd92dedfd5f66e9a2a5e549b"
});
// OFFLINE_PACK_END
const ABSOLUTE = new Map(Object.entries(FILES).map(([p,hash])=>[new URL(p,SCOPE).href,hash]));
const INDEX = new URL('index.html',SCOPE).href;
const HTML_START = '<html lang="en" data-entry-mode="yes" data-discovery-origin="">';
// Mark only a verified cached index response, not the cached file itself. This
// distinguishes a real network fallback even when navigator.onLine is optimistic.
async function offlineDocument(){
 const saved=await caches.match(INDEX,{cacheName:CACHE});
 if(!saved||!saved.ok)return null;
 const bytes=await saved.arrayBuffer();
 if(bytes.byteLength>1_000_000||await sha256(bytes)!==ABSOLUTE.get(INDEX))return null;
 const source=new TextDecoder().decode(bytes);
 if(source.split(HTML_START).length!==2)return null;
 const html=source.replace(HTML_START,HTML_START.slice(0,-1)+' data-offline-shell="true">');
 const headers=new Headers(saved.headers);
 for(const name of ['content-length','content-encoding','etag','last-modified','content-md5','digest','content-digest','repr-digest'])headers.delete(name);
 headers.set('cache-control','no-store');
 return new Response(html,{status:200,headers});
}
async function sha256(buffer){
 const result=await crypto.subtle.digest('SHA-256',buffer);
 return Array.from(new Uint8Array(result),b=>b.toString(16).padStart(2,'0')).join('');
}
async function prepare(){
 // All assets are verified before a cache is written. No old release is removed
 // during preparation. A mismatched/partial deployment fails closed.
 const responses=await Promise.all([...ABSOLUTE].map(async([url,hash])=>{
  const response=await fetch(new Request(url,{method:'GET',credentials:'omit',cache:'reload',redirect:'error',mode:'same-origin'}));
  if(!response.ok||response.redirected||response.type!=='basic'||response.url!==url)throw Error('Public file unavailable');
  const mime=(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
  const ext=new URL(url).pathname.split('.').pop();
  const expected={html:['text/html'],js:['text/javascript','application/javascript'],css:['text/css'],png:['image/png'],webmanifest:['application/manifest+json','application/json','application/octet-stream']}[ext];
  if(!expected?.includes(mime))throw Error('Unexpected public file content type');
  const body=await response.clone().arrayBuffer();
  if(body.byteLength>1_000_000||await sha256(body)!==hash)throw Error('Public file verification failed');
  return [url,response];
 }));
 try{
  const cache=await caches.open(CACHE);
  for(const [url,response] of responses)await cache.put(url,response);
 }catch(e){await caches.delete(CACHE);throw e;}
}
self.addEventListener('install',event=>event.waitUntil(prepare()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 // Standard worker lifecycle: no skipWaiting; old tabs finish using old release.
 for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
 await self.clients.claim();
 for(const client of await self.clients.matchAll({type:'window'}))client.postMessage('public-offline-shell-ready');
})()));
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET'||request.headers.has('authorization')||request.headers.has('range'))return;
 const url=new URL(request.url);
 if(url.origin!==new URL(SCOPE).origin||url.username||url.password)return;
 if(request.mode==='navigate'&&(url.href===SCOPE||url.href===INDEX)){
  // Always prefer deployed HTML, including server-side errors. Cache a fixed
  // release only at install; never cache responses to user navigation.
  event.respondWith((async()=>{
   try{return await fetch(request,{cache:'no-store'});}
   catch(e){const saved=await offlineDocument();if(saved)return saved;throw e;}
  })());return;
 }
 if(request.mode!=='navigate'&&ABSOLUTE.has(url.href)){
  event.respondWith((async()=>{try{return await fetch(request,{cache:'no-cache'});}catch(e){const saved=await caches.match(url.href,{cacheName:CACHE});if(saved)return saved;throw e;}})());
 }
 // Everything else (query variants, PDFs, APIs, other sites, POST) is untouched.
});
