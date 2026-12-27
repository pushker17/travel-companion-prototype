const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'tc-discovery-'));
try{
 fs.mkdirSync(path.join(tmp,'tools'));fs.mkdirSync(path.join(tmp,'js'));
 for(const f of ['index.html','js/account-config.js','tools/configure-account.mjs','tools/configure-discovery.mjs'])fs.copyFileSync(path.join(root,f),path.join(tmp,f));
 const run=(tool,...args)=>spawnSync(process.execPath,[path.join(tmp,'tools',tool+'.mjs'),...args],{encoding:'utf8'});
 const html=()=>fs.readFileSync(path.join(tmp,'index.html'),'utf8'),cfg=()=>fs.readFileSync(path.join(tmp,'js/account-config.js'),'utf8');
 const before=html(),account=cfg(),site='https://broker.example.test',supabase='https://abcdefghijklmnopqrst.supabase.co';
 for(const bad of ['http://broker.example.test','https://broker.example.test/path','https://broker.example.test;','https://user:pass@broker.example.test','*']){assert.notEqual(run('configure-discovery',bad).status,0);assert.equal(html(),before);}
 assert.equal(run('configure-discovery',site).status,0);assert.ok(html().includes('connect-src '+site+';'));assert.equal(cfg(),account);
 assert.equal(run('configure-account',supabase,'sb_publishable_fake_test_key').status,0);assert.ok(html().includes('connect-src '+supabase+' '+site+';'));
 assert.equal(run('configure-discovery','--disable').status,0);assert.ok(html().includes('connect-src '+supabase+';'));
 assert.equal(run('configure-discovery',site).status,0);assert.equal(run('configure-account','--disable').status,0);assert.ok(html().includes('connect-src '+site+';'));
 assert.equal(run('configure-discovery','--disable').status,0);assert.ok(html().includes("connect-src 'none';"));assert.ok(html().includes('data-discovery-origin=""'));
 console.log('PR-014B configuration: default closed CSP, exact HTTPS origin, account compatibility, invalid origin rejection and independent rollback passed.');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
