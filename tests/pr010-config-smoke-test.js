const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'tc-config-test-'));
try{
 fs.mkdirSync(path.join(tmp,'tools'));fs.mkdirSync(path.join(tmp,'js'));
 for(const f of ['index.html','js/account-config.js','tools/configure-account.mjs'])fs.copyFileSync(path.join(root,f),path.join(tmp,f));
 const run=(...args)=>spawnSync(process.execPath,[path.join(tmp,'tools/configure-account.mjs'),...args],{encoding:'utf8'});
 const index=()=>fs.readFileSync(path.join(tmp,'index.html'),'utf8'),config=()=>fs.readFileSync(path.join(tmp,'js/account-config.js'),'utf8');
 const old=index(),oldConfig=config();
 let r=run('https://abcdefghijklmnopqrst.supabase.co','sb_secret_test_never_use');
 assert.notEqual(r.status,0);assert.equal(index(),old);assert.equal(config(),oldConfig);
 r=run('https://attacker.example','sb_publishable_fake_test_key');assert.notEqual(r.status,0);assert.equal(index(),old);
 r=run('https://abcdefghijklmnopqrst.supabase.co','sb_publishable_fake_test_key');
 assert.equal(r.status,0,r.stderr);assert.match(index(),/connect-src https:\/\/abcdefghijklmnopqrst\.supabase\.co;/);assert.match(config(),/"allowNewAccounts": false/);
 assert.match(index(),/script-src 'self'; script-src-attr 'none'/);
 r=run('https://abcdefghijklmnopqrst.supabase.co','sb_publishable_fake_test_key','--allow-signups');assert.equal(r.status,0,r.stderr);assert.match(config(),/"allowNewAccounts": true/);
 r=run('--disable');assert.equal(r.status,0,r.stderr);assert.match(index(),/connect-src 'none'/);assert.match(config(),/"publishableKey": ""/);
 console.log('PR-010 config smoke passed: exact project CSP, public key only, default closed registration, guest-only rollback.');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
