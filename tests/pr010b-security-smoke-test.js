const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const html=read('index.html'),app=read('js/app.js');
const csp=html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/i)?.[1];
assert.ok(csp);
const expected="default-src 'none'; script-src 'self'; script-src-attr 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; worker-src 'self'; manifest-src 'self'";
assert.equal(csp.replace(/connect-src https:\/\/[a-z0-9]+\.supabase\.co;/,"connect-src 'none';"),expected);
assert.deepEqual([...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1]),['js/account-config.js?v=pr022b3','js/account-client.js?v=pr022b3','js/account.js?v=pr022b3','js/app.js?v=pr022b3','js/platform.js?v=pr022b3']);
assert.equal((html.match(/<script\b/gi)||[]).length,5);
assert.doesNotMatch(html, /\son[a-z]+\s*=/i);
const pilotStart=app.indexOf("const APP_RELEASE='PR-022B.3'");
const block=app.slice(pilotStart,app.indexOf('const pages =',pilotStart));
const p03Start=app.indexOf('/* PR-P03:'),p04Start=app.indexOf('/* PR-P04:');
const priorityBlock=app.slice(app.indexOf('/* PR-P02: local-only priority recurrence'),p03Start);
const travelBlock=app.slice(p03Start,p04Start),uxStart=app.indexOf("/* PR-UX01"),todayBlock=app.slice(p04Start,uxStart),uxBlock=app.slice(uxStart,app.indexOf("/* PR-017: compact")),budgetBlock=app.slice(app.indexOf("/* PR-017: compact"),app.indexOf("/* PR-018: existing-screen")),budgetModel=app.slice(app.indexOf("/* PR-017A–D:"),app.indexOf("/* PR-018A/B: optional")),readyBlock=app.slice(app.indexOf("/* PR-018: existing-screen"),pilotStart),readyModel=app.slice(app.indexOf("/* PR-018A/B: optional"),app.indexOf("function validateTripShape"));
assert.ok(block.length>6000&&block.length<30000);
assert.ok(priorityBlock.length>6000&&priorityBlock.length<30000);
assert.ok(travelBlock.length>6000&&travelBlock.length<30000);
assert.ok(todayBlock.length>3000&&todayBlock.length<18000);
assert.ok(uxBlock.length>4000&&uxBlock.length<30000);
assert.ok(budgetBlock.length>10000&&budgetModel.length>4000);
assert.ok(readyBlock.length>10000&&readyModel.length>4000);
for(const section of [block,priorityBlock,travelBlock,todayBlock,uxBlock,budgetBlock,budgetModel,readyBlock,readyModel])assert.doesNotMatch(section,/\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|localStorage|sessionStorage)\b\s*[.(]/);
for(const f of ['index.html','js/app.js','js/account-config.js','js/account-client.js','js/account.js','js/css/styles.css']){
 assert.doesNotMatch(read(f),/(?:sb_secret_[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,}|AKIA[A-Z0-9]{16}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)/,f+' possible secret');
}
const ci=read('.github/workflows/pr009c-security.yml');assert.match(ci,/permissions:\s*\n\s*contents: read/);assert.match(ci,/persist-credentials: false/);assert.match(ci,/actions\/checkout@[a-f0-9]{40}/);
assert.match(read('.gitignore'),/^\.env$/m);assert.match(read('.gitignore'),/^travel-companion-pilot-report\.txt$/m);
console.log('PR-010B security smoke passed: CSP, local asset paths, no inline handlers, no new pilot network or storage calls, high-confidence secret scan, read-only CI and ignored private exports.');
