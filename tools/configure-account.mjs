// Run from the extracted repository. Only the public project URL and publishable key are accepted.
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const indexPath=fileURLToPath(new URL('../index.html',import.meta.url)), configPath=fileURLToPath(new URL('../js/account-config.js',import.meta.url));
async function main(){
 const args=process.argv.slice(2);
 const disable=args.length===1&&args[0]==='--disable';
 const [url,key,registration]=args;
 if(!disable&&(args.length<2||args.length>3||!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url||'')||!/^sb_publishable_[A-Za-z0-9_-]{10,240}$/.test(key||'')||(registration!==undefined&&registration!=='--allow-signups')))throw Error('Usage: node tools/configure-account.mjs https://YOUR_PROJECT_REF.supabase.co sb_publishable_... [--allow-signups] OR --disable. Never enter a secret or service-role key.');
 let html=await readFile(indexPath,'utf8');
 const oldConfig=await readFile(configPath,'utf8'),account=oldConfig.match(/(?:["']?url["']?)\s*:\s*["']([^"']*)["']/)?.[1];
 const discoveryMatch=[...html.matchAll(/data-discovery-origin="([^"]*)"/g)],discovery=discoveryMatch.length===1?discoveryMatch[0][1]:'';
 const validDiscovery=()=>{if(!discovery)return true;try{const u=new URL(discovery);return u.protocol==='https:'&&u.origin===discovery&&!u.username&&!u.password&&!u.port&&/^[a-z0-9.-]+$/.test(u.hostname)&&u.hostname.includes('.')}catch{return false}};
 const policy=(a,b)=>"connect-src "+([...new Set([a,b].filter(Boolean))].join(' ')||"'none'")+";";
 const directives=[...html.matchAll(/connect-src [^;]*;/g)];
 if(account===undefined||(account&&!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(account))||discoveryMatch.length>1||!validDiscovery()||directives.length!==1||directives[0][0]!==policy(account,discovery))throw Error('Unexpected CSP configuration in index.html. No files changed.');
 html=html.replace(directives[0][0],policy(disable?'':url,discovery));
 const config='/* Public browser configuration only. Never use a secret/service-role key. */\nconst TC_ACCOUNT_CONFIG = Object.freeze('+JSON.stringify({url:disable?'':url,publishableKey:disable?'':key,allowNewAccounts:!disable&&registration==='--allow-signups'},null,2)+');\n';
 // If a write fails, restore both files to avoid a configuration/CSP mismatch.
 const beforeHtml=await readFile(indexPath,'utf8'),beforeConfig=await readFile(configPath,'utf8');
 try{await writeFile(configPath,config);await writeFile(indexPath,html);}
 catch(error){await Promise.allSettled([writeFile(configPath,beforeConfig),writeFile(indexPath,beforeHtml)]);throw Error('Could not update both files. Check index.html and account-config.js together before deploying.');}
 console.log(disable?'Guest-only mode restored.':'Public project configuration and exact HTTPS CSP origin set. Confirm live database policies, email OTP template, signup policy and rate limits before deploying.');
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
