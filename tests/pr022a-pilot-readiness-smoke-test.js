'use strict';
/* Release guard for the pilot-readiness/feasibility-only change. No network. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p));
const html=read('index.html').toString(),sw=read('sw.js').toString(),app=read('js/app.js').toString();
const m=sw.match(/const FILES = Object\.freeze\((\{[\s\S]*?\})\);/);
assert.ok(m,'fixed offline pack');
const pack=JSON.parse(m[1]);
assert.equal(Object.keys(pack).length,10,'retain fixed ten public assets');
for(const [name,expected] of Object.entries(pack)){
 const file=name.split('?')[0];assert.ok(!file.startsWith('tests/')&&!file.startsWith('docs/'));
 assert.equal(crypto.createHash('sha256').update(read(file)).digest('hex'),expected,file);
}
assert.match(html,/connect-src 'none'/);
assert.match(html,/data-discovery-origin=""/);
assert.doesNotMatch(html+'\n'+app+'\n'+sw+'\n'+read('js/platform.js').toString(),/pr025a-model|tests\/qa\/pr025a|RTCPeerConnection|navigator\.bluetooth/);
assert.match(app,/No automatic delivery or submission tracking/);
assert.match(app,/Nothing has been sent/);
assert.match(app,/automatic restore is not yet available/);
assert.ok(fs.existsSync(path.join(root,'docs/pr-022a-pilot-readiness.md')));
assert.ok(fs.existsSync(path.join(root,'docs/pr-025a-offline-connect-feasibility.md')));
console.log('PR-022A: opt-in ten-asset public shell hashes, no active connectivity, existing pilot privacy messaging, documentation and isolated feasibility guard passed.');
