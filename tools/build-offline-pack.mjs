/* Deterministic public asset integrity manifest generator, no provider calls. */
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url);
const swPath=new URL('sw.js',root);
const worker=await readFile(swPath,'utf8');
const platform=await readFile(new URL('js/platform.js',root),'utf8');
const release=worker.match(/const RELEASE = '([a-z0-9]+)';/)?.[1];
if(!release||!platform.includes("const RELEASE = '"+release+"';"))throw Error('Release markers differ.');
const assets=['index.html',...['js/css/styles.css','js/account-config.js','js/account-client.js','js/account.js','js/app.js','js/platform.js','manifest.webmanifest','js/app-icon-192.png','js/app-icon-512.png'].map(p=>p+'?v='+release)];
const map={};
for(const path of assets){const data=await readFile(new URL(path.split('?')[0],root));if(data.length>1_000_000)throw Error('Public asset too large: '+path);map[path]=createHash('sha256').update(data).digest('hex');}
const updated=worker.replace(/\/\/ OFFLINE_PACK_BEGIN[\s\S]*?\/\/ OFFLINE_PACK_END/,'// OFFLINE_PACK_BEGIN\nconst FILES = Object.freeze('+JSON.stringify(map,null,1)+');\n// OFFLINE_PACK_END');
if(updated===worker&& !worker.includes(JSON.stringify(map,null,1)))throw Error('Missing integrity block.');
if(process.argv[2]==='--write'){await writeFile(swPath,updated);console.log('Offline public asset manifest written: '+assets.length+' entries.');}
else if(process.argv.length===2||process.argv[2]==='--check'){if(updated!==worker)throw Error('Offline manifest out of date. Run build-offline-pack.mjs --write and rerun QA.');console.log('Offline public asset integrity manifest: PASS ('+assets.length+' assets).');}
else throw Error('Usage: node tools/build-offline-pack.mjs [--check|--write]');
