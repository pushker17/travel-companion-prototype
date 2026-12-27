/* Public broker origin only; secrets are never part of this configuration. */
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const indexPath=fileURLToPath(new URL('../index.html',import.meta.url)),accountPath=fileURLToPath(new URL('../js/account-config.js',import.meta.url));
function origin(v){try{const u=new URL(v);return u.protocol==='https:'&&u.origin===v&&!u.username&&!u.password&&!u.port&&/^[a-z0-9.-]+$/.test(u.hostname)&&u.hostname.includes('.')}catch{return false}}
function policy(a,b){return 'connect-src '+([...new Set([a,b].filter(Boolean))].join(' ')||"'none'")+';'}
async function main(){
 const args=process.argv.slice(2),next=args[0]==='--disable'?'':args[0];
 if(args.length!==1||(args[0]!=='--disable'&&!origin(next)))throw Error('Usage: node tools/configure-discovery.mjs https://YOUR-BROKER.example OR --disable. Public HTTPS origin only.');
 const html=await readFile(indexPath,'utf8'),config=await readFile(accountPath,'utf8');
 const discovery=[...html.matchAll(/data-discovery-origin="([^"]*)"/g)],directives=[...html.matchAll(/connect-src [^;]*;/g)];
 const account=config.match(/(?:["']?url["']?)\s*:\s*["']([^"']*)["']/)?.[1];
 if(discovery.length!==1||directives.length!==1||account===undefined||(account&&!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(account))||(discovery[0][1]&&!origin(discovery[0][1]))||directives[0][0]!==policy(account,discovery[0][1]))throw Error('Unexpected account/discovery/CSP configuration. No files changed.');
 const updated=html.replace(discovery[0][0],'data-discovery-origin="'+next+'"').replace(directives[0][0],policy(account,next));
 await writeFile(indexPath,updated);
 console.log(next?'Configured exact HTTPS broker origin. Deploy only after independent pilot security and provider-policy checks.':'Disabled discovery; existing account origin retained.');
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
