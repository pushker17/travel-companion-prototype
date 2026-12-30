#!/usr/bin/env node
/* Single entrypoint for the real application QA gate. No production URLs accepted. */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const args=process.argv.slice(2),browserMode=args.find(a=>a.startsWith('--browser='))?.slice(10)||'required',reportDir=path.resolve(root,args.find(a=>a.startsWith('--report-dir='))?.slice(13)||'qa-results');
if(!['auto','required','off'].includes(browserMode)||args.some(a=>!a.startsWith('--browser=')&&!a.startsWith('--report-dir='))){console.error('Usage: node tools/run-qa.mjs [--browser=auto|required|off] [--report-dir=PATH]');process.exit(2)}
fs.mkdirSync(reportDir,{recursive:true});
const results=[],begin=Date.now();let infrastructure=false;
const add=(row)=>{results.push(row);console.log(row.status.toUpperCase().padEnd(8),row.id,row.title);if(row.status==='failed'||row.status==='blocked')console.log('  '+String(row.detail||'').replace(/[\r\n]+/g,' ').slice(0,1500))};
function run(file,argv=[],env={},timeout=120000){
 return new Promise(resolve=>{
  const start=Date.now(),child=spawn(process.execPath,[file,...argv],{cwd:root,env:{...process.env,TZ:'Asia/Kolkata',...env},stdio:['ignore','pipe','pipe']});let data='',timedOut=false,overflow=false;
  const append=b=>{if(data.length+b.length>12_000_000){overflow=true;child.kill('SIGKILL');return}data+=b.toString()};
  child.stdout.on('data',append);child.stderr.on('data',append);
  const timer=setTimeout(()=>{timedOut=true;child.kill('SIGKILL')},timeout);
  child.on('error',err=>{clearTimeout(timer);resolve({code:null,data:String(err),durationMs:Date.now()-start,error:true})});
  child.on('close',code=>{clearTimeout(timer);resolve({code,data,durationMs:Date.now()-start,timedOut,overflow})});
 });
}
const saveLog=(name,r)=>fs.writeFileSync(path.join(reportDir,name+'.log'),r.data);
function parseCases(r,stage,catalog=null){
 const lines=r.data.split(/\r?\n/).filter(l=>l.startsWith('QA_CASE '));
 const seen=new Set();
 for(const line of lines){let row;try{row=JSON.parse(line.slice(8));}catch{infrastructure=true;continue}if(seen.has(row.id)||!row.id||(catalog&&!catalog.some(x=>x.id===row.id))||!['passed','failed'].includes(row.status)){infrastructure=true;continue}seen.add(row.id);add({...row,stage})}
 if(catalog)for(const row of catalog)if(!seen.has(row.id)){infrastructure=true;add({...row,stage,status:'blocked',durationMs:0,detail:'Suite stopped before this case completed.'});}
 if(!lines.length||r.timedOut||r.overflow||(r.code!==0&&!lines.some(l=>l.includes('"status":"failed"')))){infrastructure=true;add({id:stage+'-RUNNER',kind:'infrastructure',area:stage,title:'Suite process completed normally',status:'failed',stage,durationMs:r.durationMs,detail:r.data.slice(-2000)||'Process did not complete.'})}
}
function report(){
 const counts={passed:0,failed:0,blocked:0,skipped:0};results.forEach(x=>counts[x.status]++);
 const matrix={};for(const r of results){const v=matrix[r.stage]??={passed:0,failed:0,blocked:0,skipped:0};v[r.status]++}
 const summary={schemaVersion:1,generatedAt:new Date().toISOString(),durationMs:Date.now()-begin,browserMode,counts,matrix,infrastructure,results};
 fs.writeFileSync(path.join(reportDir,'summary.json'),JSON.stringify(summary,null,2)+'\n');
 const csv=(v)=>'"'+String(v??'').replaceAll('"','""')+'"';
 fs.writeFileSync(path.join(reportDir,'test-results.csv'),'ID,Stage,Type,Area,Test,Status,Duration ms,Detail\n'+results.map(r=>[r.id,r.stage,r.kind,r.area,r.title,r.status,r.durationMs,r.detail].map(csv).join(',')).join('\n')+'\n');
 const safe=s=>String(s??'').replaceAll('|','\\|').replace(/[\r\n]+/g,' ').replace(/[<>]/g,'');
 const table=Object.entries(matrix).map(([k,v])=>'| '+safe(k)+' | '+[v.passed,v.failed,v.blocked,v.skipped].join(' | ')+' |').join('\n');
 const md='# Travel Companion automated QA\n\n**Overall: '+(counts.failed||infrastructure||(browserMode==='required'&&counts.blocked)?'FAIL — investigate':counts.blocked||counts.skipped?'PARTIAL — browser coverage not complete':'PASS')+'**\n\n| Stage | Passed | Failed | Blocked | Skipped |\n|---|---:|---:|---:|---:|\n'+table+'\n\n## Cases requiring attention\n\n'+(results.filter(x=>x.status!=='passed').map(x=>'- **'+safe(x.id)+' · '+safe(x.title)+'** — '+x.status+': '+safe(x.detail).slice(0,650)).join('\n')||'None.')+'\n\nAll inputs were synthetic. Browser cases use a fresh context against a loopback server. No live services or personal data used.\n';
 fs.writeFileSync(path.join(reportDir,'summary.md'),md);
 if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,md);
 console.log('\n'+JSON.stringify(counts)+' | Reports: '+reportDir);
 return counts.failed||infrastructure||(browserMode==='required'&&counts.blocked)?1:0;
}
const contentTypes={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.mjs':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
async function serve(){const server=http.createServer((req,res)=>{try{if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405).end();return}const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/favicon.ico'){res.writeHead(204).end();return}const pathname=u.pathname.startsWith('/travel-companion-prototype/')?u.pathname.slice('/travel-companion-prototype'.length):u.pathname;const name=pathname==='/'?'index.html':decodeURIComponent(pathname).replace(/^\//,'');const file=path.resolve(root,name);const rootFiles=['index.html','sw.js','manifest.webmanifest'].map(n=>path.join(root,n));if(!rootFiles.includes(file)&&!(name.startsWith('js/')&&file.startsWith(path.join(root,'js')+path.sep))){res.writeHead(404).end();return}if(!fs.statSync(file).isFile()){res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':contentTypes[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});if(req.method==='HEAD')res.end();else fs.createReadStream(file).pipe(res)}catch{res.writeHead(404).end()}});await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});return {server,base:'http://127.0.0.1:'+server.address().port+'/'}}
try{
 console.log('Travel Companion QA | '+root+' | browser='+browserMode);
 for(const f of ['js/app.js','js/platform.js','sw.js','tools/build-offline-pack.mjs','js/pdf-import.mjs','js/pdf-import-worker.mjs','js/account-config.js','js/account-client.js','js/account.js','tools/configure-account.mjs','tools/decrypt-backup.mjs','tools/run-qa.mjs','tests/qa/integration.cjs','tests/qa/browser.cjs','tests/qa/browser-probe.cjs','server/mappls-mock.mjs','tools/run-mappls-mock.mjs']){
  const r=await run('--check',[f]);saveLog('syntax-'+f.replaceAll('/','-'),r);add({id:'SYNTAX-'+f,kind:'static',area:'Syntax',title:'Parse '+f,stage:'Static',status:r.code===0?'passed':'failed',durationMs:r.durationMs,detail:r.code===0?'':r.data.slice(-2000)});
 }
 const checks=await run('tools/check-connected-readiness.mjs',['--require-offline']);saveLog('offline-readiness',checks);add({id:'SEC-OFFLINE',kind:'negative',area:'Security',title:'Offline public configuration / CSP gate',stage:'Static',status:checks.code===0?'passed':'failed',durationMs:checks.durationMs,detail:checks.code===0?'':checks.data.slice(-2000)});
 const smoke=fs.readdirSync(path.join(root,'tests')).filter(x=>x.endsWith('-smoke-test.js')).sort();
 if(!smoke.length)throw Error('Existing smoke suites missing');
 for(const name of smoke){const r=await run(path.join('tests',name));saveLog(name,r);add({id:name,kind:'mixed',area:'Historical feature/security regression',title:name,stage:'Existing smoke',status:r.code===0?'passed':'failed',durationMs:r.durationMs,detail:r.code===0?'':r.data.slice(-2000)})}
 const integrationCatalog=await run(path.join('tests','qa','integration.cjs'),['--list']);const expectedIntegration=JSON.parse(integrationCatalog.data);if(!Array.isArray(expectedIntegration)||!expectedIntegration.length)throw Error('Integration test catalog is empty');
 const integ=await run(path.join('tests','qa','integration.cjs'),[],{},180000);saveLog('integration',integ);parseCases(integ,'Integration (VM)',expectedIntegration);
 const catalogRun=await run(path.join('tests','qa','browser.cjs'),['--list']);let catalog=JSON.parse(catalogRun.data);if(!Array.isArray(catalog)||!catalog.length)throw Error('Browser test catalog is empty');
 let reason='';
 if(browserMode==='off')reason='Browser intentionally disabled by command flag.';
 else {
  const probe=await run(path.join('tests','qa','browser-probe.cjs'),[],{},30000);saveLog('browser-probe',probe);
  if(probe.code!==0)reason='Playwright/Chromium unavailable in this execution environment. See browser-probe.log.';
 }
 if(reason){for(const row of catalog)add({...row,stage:'Real browser',status:browserMode==='off'?'skipped':'blocked',durationMs:0,detail:reason});}
 else{
  const {server,base}=await serve();try{const r=await run(path.join('tests','qa','browser.cjs'),[],{BASE_URL:base},600000);saveLog('browser',r);parseCases(r,'Real browser',catalog)}finally{await new Promise(resolve=>server.close(resolve))}
 }
}catch(e){infrastructure=true;add({id:'QA-INFRA',kind:'infrastructure',area:'Runner',title:'QA runner infrastructure',stage:'Infrastructure',status:'failed',durationMs:0,detail:String(e?.stack||e).slice(0,2500)})}
process.exitCode=report();
