/* PR-020A/B — public app installation and explicitly prepared offline shell.
 * No reads/writes of trip records, account sessions or UI preference storage. */
(() => {
 'use strict';
 const RELEASE = 'pr021d1';
 const scope = new URL('./', location.href).href;
 const workerURL = new URL('sw.js', scope).href;
 const prefix = 'travel-companion-public-shell:' + scope + ':';
 const cacheName = prefix + RELEASE;
 const assets = ['index.html', ...['js/css/styles.css','js/account-config.js','js/account-client.js','js/account.js','js/app.js','js/platform.js','manifest.webmanifest','js/app-icon-192.png','js/app-icon-512.png'].map(p=>p+'?v='+RELEASE)];
 const urls = assets.map(p=>new URL(p,scope).href);
 const $ = id => document.getElementById(id);
 const panel=$('platformPanel'), status=$('platformStatus'), prepare=$('platformPrepare'), remove=$('platformRemove'), install=$('platformInstall');
 if(!panel||!status||!prepare||!remove||!install)return;
 let prompt=null, busy=false, epoch=0, notice='';
 const available=()=>window.isSecureContext&&'serviceWorker' in navigator&&!!navigator.serviceWorker&&'caches' in window&&!!window.caches;
 const isOwned=r=>r?.scope===scope&&[r.installing,r.waiting,r.active].filter(Boolean).every(w=>w.scriptURL===workerURL)&&!!(r.installing||r.waiting||r.active);
 const paused=()=>typeof TC_ACCOUNT_CONFIG!=='undefined'&&TC_ACCOUNT_CONFIG.url===''&&TC_ACCOUNT_CONFIG.publishableKey===''&&TC_ACCOUNT_CONFIG.allowNewAccounts===false&&document.documentElement.dataset.discoveryOrigin===''&&/\bconnect-src 'none'(?:;|$)/.test(document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content||'');
 const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 // The fixed marker is present only in a verified navigation fallback. Keep
 // its factual loaded-from-cache status until a fresh online page is opened.
 const fromOfflineShell=document.documentElement.dataset.offlineShell==='true';
 function installStatus(){
  const el=$('platformInstallStatus');if(!el)return;
  const installed=standalone();
  install.hidden=installed||!prompt;install.disabled=busy;
  el.textContent=installed?'Opened in standalone app mode. Offline access is a separate choice.':prompt?'Your browser offers installation. Choose Install app if you want it on your home screen.':'If your browser supports installation, open its menu and choose Install app or Add to Home Screen. On iPhone/iPad, use Safari’s Share menu and Add to Home Screen if available.';
 }
 function connectivity(){
  const el=$('platformConnectivity');if(el){
   const reportsOffline=navigator.onLine===false;
   el.hidden=!reportsOffline&&!fromOfflineShell;
   el.textContent=reportsOffline?'Device reports offline. Local tools may still work; connected services and new PDF imports require a connection.':'Opened from offline files. Local tools remain available; reopen online to refresh and import new PDFs.';
  }
  installStatus();
 }
 async function inspect(){
  const reg=await navigator.serviceWorker.getRegistration(scope);
  const names=(await caches.keys()).filter(n=>n.startsWith(prefix));
  if(reg&&!isOwned(reg))return {reg,foreign:true,names,ready:false};
  let ready=false;
  if(reg?.active?.state==='activated'&&!reg.installing&&!reg.waiting&&names.includes(cacheName)){
   const cache=await caches.open(cacheName),keys=await cache.keys();
   const keyset=new Set(keys.map(k=>k.url));
   ready=keyset.size===urls.length&&urls.every(u=>keyset.has(u));
  }
  return {reg,names,ready,foreign:false};
 }
 async function refresh(){
  const token=++epoch;connectivity();
  prepare.disabled=true;remove.hidden=true;remove.disabled=true;
  if(busy)return;
  if(!available()){
   status.textContent='Offline preparation is not available in this browser or context. You can still use the normal app online.';return;
  }
  try{
   const info=await inspect();if(token!==epoch||busy)return;
   const {reg,names,ready,foreign}=info;
   if(foreign){status.textContent='Another service worker manages this location. Offline preparation is unavailable; nothing was changed.';return;}
   remove.hidden=!(reg||names.length);remove.disabled=false;
   let message;
   if(!paused())message='Offline preparation is paused for connected-service configurations. It is safe to remove any existing public offline files.';
   else if(reg?.waiting)message='An offline update is waiting. Close all Travel Companion windows and reopen online. Your current screen will not be reloaded automatically.';
   else if(reg?.installing)message='Offline files are being verified. Keep this app open while connected.';
   else if(ready)message='Offline package ready on this browser. '+(navigator.serviceWorker.controller?.scriptURL===workerURL?'Core app files are available offline.':'Close and reopen the app online once to activate offline control.')+' '+(navigator.onLine===false?'Device currently reports offline.':fromOfflineShell?'Opened from offline files; reopen online to refresh.':'Test with airplane mode before travel.');
   else if(reg||names.length)message='Offline files are incomplete or from another version. Remove offline files, close all app windows, then reopen online and prepare again.';
   else if(navigator.serviceWorker.controller?.scriptURL===workerURL)message='Offline files removed. Close all Travel Companion windows and reopen online before preparing again.';
   else if(navigator.onLine===false)message='Device reports offline. Connect to the internet before preparing offline use.';
   else {message='Offline access is not prepared. Prepare once while connected to download verified public app files.';prepare.disabled=false;}
   status.textContent=notice?notice+' '+message:message;
  }catch{if(token===epoch){status.textContent='Offline storage could not be checked. No personal records were changed. Try again in a supported browser.';prepare.disabled=true;remove.hidden=true;}}
 }
 function finishInstall(reg){
  const worker=reg.installing||reg.waiting||reg.active;
  if(!worker)return Promise.reject(Error('No worker'));
  if(['activated','installed','redundant'].includes(worker.state))return Promise.resolve(worker.state);
  return new Promise((resolve,reject)=>{
   let timer;
   const done=()=>{if(['activated','installed','redundant'].includes(worker.state)){clearTimeout(timer);worker.removeEventListener('statechange',done);resolve(worker.state);}};
   timer=setTimeout(()=>{worker.removeEventListener('statechange',done);reject(Error('Install still pending'));},30000);
   worker.addEventListener('statechange',done);done();
  });
 }
 async function prepareOffline(){
  if(busy||!available()||!paused()||navigator.onLine===false)return;
  busy=true;notice='';++epoch;prepare.disabled=true;remove.disabled=true;status.textContent='Preparing and verifying public app files…';installStatus();
  try{
   const info=await inspect();
   if(info.foreign||info.reg||info.names.length||navigator.serviceWorker.controller)throw Error('Existing registration, control or cache');
   const reg=await navigator.serviceWorker.register(workerURL,{scope,updateViaCache:'none'});
   if(!isOwned(reg))throw Error('Foreign registration');
   const result=await finishInstall(reg);
   if(result==='redundant')throw Error('Verification failed');
   notice='Offline preparation requested.';
  }catch{notice='Offline preparation did not finish. Check your connection or browser storage; remove incomplete offline files before retrying.';}
  finally{busy=false;await refresh();}
 }
 async function removeOffline(){
  if(busy||!available())return;
  busy=true;notice='';++epoch;prepare.disabled=true;remove.disabled=true;status.textContent='Removing public offline files…';installStatus();
  try{
   const info=await inspect();if(info.foreign)throw Error('Foreign registration');
   if(info.reg&&!(await info.reg.unregister()))throw Error('Registration not removed');
   for(const key of info.names)await caches.delete(key);
   // Do not reload automatically or clear website data, even if a draft is open.
   notice='Public offline files removed. Close all Travel Companion windows before preparing again; saved records and preferences are unchanged.';
  }catch{notice='Offline files could not be fully removed. Try again; saved records and preferences are unchanged.';}
  finally{busy=false;await refresh();}
 }
 prepare.addEventListener('click',()=>void prepareOffline());
 remove.addEventListener('click',()=>void removeOffline());
 panel.addEventListener('toggle',()=>{if(panel.open)void refresh();});
 // The native disclosure remains open when Help is closed. Recheck on every
 // reopening so cache eviction or another tab's changes cannot leave stale status.
 const help=$('helpCenter');
 if(help&&typeof MutationObserver==='function')new MutationObserver(()=>{if(help.open&&panel.open)void refresh();}).observe(help,{attributes:true,attributeFilter:['open']});
 window.addEventListener('online',()=>{connectivity();if(panel.open)void refresh();});
 window.addEventListener('offline',()=>{connectivity();if(panel.open)void refresh();});
 window.addEventListener('focus',()=>{if(panel.open)void refresh();});
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;installStatus();});
 window.addEventListener('appinstalled',()=>{prompt=null;installStatus();});
 install.addEventListener('click',async()=>{
  if(!prompt||busy||standalone())return;
  const event=prompt;prompt=null;installStatus();
  try{await event.prompt();await event.userChoice;}catch{/* Browser may refuse an install prompt. Manual instructions remain. */}
  installStatus();
 });
 if(available()){
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(panel.open)void refresh();});
  navigator.serviceWorker.addEventListener('message',e=>{if(e.source?.scriptURL===workerURL&&e.data==='public-offline-shell-ready'&&panel.open)void refresh();});
 }
 connectivity(); // no service worker registration or cache creation until an explicit click
})();
