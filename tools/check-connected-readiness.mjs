/* PR-016: read-only, offline check of public configuration. Never run provider calls. */
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const template="default-src 'none'; script-src 'self'; script-src-attr 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src CONNECT; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; worker-src 'self'; manifest-src 'self'";
const fail=()=>{throw Error('Public configuration or CSP is inconsistent. No files were changed. Review the configuration locally.');};
function secureOrigin(s){try{const u=new URL(s);return u.protocol==='https:'&&u.origin===s&&!u.username&&!u.password&&!u.port&&/^[a-z0-9.-]+$/.test(u.hostname)&&u.hostname.includes('.')}catch{return false}}
export function checkPublicConfig(html,config,{requireOffline=false}={}){
 // Only accept the existing public config forms, including the output of configure-account.
 // Parse as text: never evaluate repository JavaScript, expose keys or accept extra properties.
 const match=config.match(/^\s*(?:\/\*[\s\S]*?\*\/\s*)?const TC_ACCOUNT_CONFIG\s*=\s*Object\.freeze\(\{\s*(?:url|"url")\s*:\s*(['"])([^'"\r\n]*)\1\s*,\s*(?:publishableKey|"publishableKey")\s*:\s*(['"])([^'"\r\n]*)\3\s*,\s*(?:allowNewAccounts|"allowNewAccounts")\s*:\s*(true|false)\s*\}\);\s*$/);
 if(!match)fail();
 const url=match[2],key=match[4],signup=match[5]==='true';
 if(url?!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url)||!/^sb_publishable_[A-Za-z0-9_-]{10,240}$/.test(key):key||signup)fail();
 const discovery=[...html.matchAll(/data-discovery-origin="([^"]*)"/gi)];
 const policy=[...html.matchAll(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/gi)];
 // Detect malformed or duplicate CSP declarations rather than silently accepting them.
 if(/data-discovery-mock/i.test(html)||discovery.length!==1||policy.length!==1||(html.match(/content-security-policy/gi)||[]).length!==1)fail();
 const broker=discovery[0][1];
 if(broker&&!secureOrigin(broker))fail();
 const allowed=[...new Set([url,broker].filter(Boolean))].join(' ')||"'none'";
 if(policy[0][1]!==template.replace('CONNECT',allowed))fail();
 if(!/<meta name="referrer" content="no-referrer">/i.test(html)||policy[0].index>html.search(/<(?:script|link)\b/i))fail();
 const scripts=[...html.matchAll(/<script src="([^"]+)"><\/script>/gi)].map(m=>m[1]);
 if(scripts.join('|')!==['js/account-config.js','js/account-client.js','js/account.js','js/app.js','js/platform.js'].map(s=>s+'?v=pr022b4').join('|')||(html.match(/<script\b/gi)||[]).length!==5)fail();
 const style=[...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/gi)];
 if(style.length!==1||style[0][1]!=='js/css/styles.css?v=pr022b4'||/\son[a-z]+\s*=/i.test(html))fail();
 const manifest=[...html.matchAll(/<link rel="manifest" href="([^"]+)">/gi)],icon=[...html.matchAll(/<link rel="apple-touch-icon" href="([^"]+)">/gi)];
 if(manifest.length!==1||manifest[0][1]!=='manifest.webmanifest?v=pr022b4'||icon.length!==1||icon[0][1]!=='js/app-icon-192.png?v=pr022b4'||(html.match(/<link\b/gi)||[]).length!==3)fail();
 if(requireOffline&&(url||broker))fail();
 return Object.freeze({account:!!url,discovery:!!broker,signup,offline:!url&&!broker});
}
async function main(){
 const args=process.argv.slice(2);
 if(args.length>1||(args.length===1&&args[0]!=='--require-offline'))throw Error('Usage: node tools/check-connected-readiness.mjs [--require-offline]');
 const html=await readFile(new URL('../index.html',import.meta.url),'utf8'),config=await readFile(new URL('../js/account-config.js',import.meta.url),'utf8');
 const result=checkPublicConfig(html,config,{requireOffline:args.length===1});
 console.log('Public configuration and CSP: PASS');
 console.log('Account: '+(result.account?'configured (not tested)':'disabled')+'; registration: '+(result.signup?'configured':'closed'));
 console.log('Discovery: '+(result.discovery?'configured (not tested)':'disabled')+'; all other connected services: not implemented');
 console.log('No provider contacted and no files changed. This is not approval to activate live services.');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(e=>{console.error(e.message);process.exitCode=1;});
