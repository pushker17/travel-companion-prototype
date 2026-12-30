/* Serve an isolated, synthetic-only preview on a random loopback port.
 * Never deploy this tool or copy its temporary HTML to GitHub Pages. */
import http from 'node:http';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createMapplsMockBroker,createMockStore} from '../server/mappls-mock.mjs';
import {checkPublicConfig} from './check-connected-readiness.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const assets=new Map([
 ['/index.html','text/html; charset=utf-8'],['/js/css/styles.css','text/css; charset=utf-8'],
 ...['account-config','account-client','account','app','platform'].map(n=>['/js/'+n+'.js','text/javascript; charset=utf-8']),
 ['/js/app-icon-192.png','image/png'],['/js/app-icon-512.png','image/png'],['/manifest.webmanifest','application/manifest+json'],
 ...['pdf-import','pdf-import-worker','vendor/pdfjs-5.6.205/pdf.min','vendor/pdfjs-5.6.205/pdf.worker.min'].map(n=>['/js/'+n+'.mjs','text/javascript; charset=utf-8'])
]);
export async function startMockPreview({clock,limits,directory,enabled=()=>true}={}){
 const html=readFileSync(join(root,'index.html'),'utf8'),config=readFileSync(join(root,'js/account-config.js'),'utf8');
 checkPublicConfig(html,config,{requireOffline:true});
 const preview=html.replace('data-discovery-origin=""','data-discovery-origin="" data-discovery-mock="local"').replace("connect-src 'none'","connect-src 'self'");
 if(preview===html||!preview.includes('data-discovery-mock="local"')||!preview.includes("connect-src 'self'"))throw Error('Preview marker missing');
 const owned=!directory,dir=directory||mkdtempSync(join(tmpdir(),'tc-mappls-mock-'));let store,broker,origin;
 const server=http.createServer({requestTimeout:8000,headersTimeout:5000,maxHeaderSize:8192},(req,res)=>{
  if(!origin||req.headers.host!==new URL(origin).host){res.writeHead(403,{'Cache-Control':'no-store'}).end();return;}
  if(req.url.startsWith('/v1/')){void broker.handler(req,res);return;}
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{'Cache-Control':'no-store'}).end();return;}
  let name;try{name=new URL(req.url,origin).pathname;}catch{res.writeHead(400).end();return;}
  if(name==='/')name='/index.html';
  if(!assets.has(name)){res.writeHead(404,{'Cache-Control':'no-store'}).end();return;}
  try{const bytes=name==='/index.html'?Buffer.from(preview):readFileSync(join(root,name.slice(1)));res.writeHead(200,{'Content-Type':assets.get(name),'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin'});res.end(req.method==='HEAD'?undefined:bytes);}
  catch{res.writeHead(404,{'Cache-Control':'no-store'}).end();}
 });
 try{
  store=createMockStore(dir);await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  origin='http://127.0.0.1:'+server.address().port;broker=createMapplsMockBroker({origin,store,enabled,...(clock?{clock}:{}),...(limits?{limits}:{})});
  return {origin,issueInvite:()=>broker.issueInvite(),async close(){server.closeAllConnections();await new Promise(r=>server.close(r));store.close();if(owned)rmSync(dir,{recursive:true,force:true});}};
 }catch(e){if(server.listening){server.closeAllConnections();await new Promise(r=>server.close(r));}store?.close();if(owned)rmSync(dir,{recursive:true,force:true});throw e;}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const preview=await startMockPreview();
 console.log('LOCAL MOCK ONLY — open '+preview.origin+' in a new browser profile. Use synthetic trip data.');
 console.log('One-use local preview invite: '+preview.issueInvite());
 console.log('In Explore, choose Pune, Goa or Jaipur and open Live destination discovery. Ctrl+C stops preview. Restart for a fresh invite.');
 let closing=false;const stop=async()=>{if(closing)return;closing=true;await preview.close();};
 process.once('SIGINT',stop);process.once('SIGTERM',stop);
}
