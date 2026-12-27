const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(__dirname+'/pr014-smoke-test.js','utf8');
const bootSource=source.slice(source.indexOf('function boot('),source.indexOf('const b=boot()'));
const app=fs.readFileSync(__dirname+'/../js/app.js','utf8');
const boot=new Function('vm','app',bootSource+';return boot;')(vm,app);
const b=boot();b.r('entryGuest()');const writes=b.writes;
for(const dest of ['', 'Jaipur','Goa','Lonavala','Pune','Goa and Jaipur']){
 b.r('state.trip.destination='+JSON.stringify(dest));
 const html=b.r('pageExplore()');const directory=b.r('guideDirectory(recommendPlaces())');
 assert.match(directory,/<details class="card guide-directory">/);assert.equal((directory.match(/<details class="guide-directory-group">/g)||[]).length,3);
 assert.equal((directory.match(/class="recommend-card guide-card"/g)||[]).length,16);
 assert.equal((html.match(/class="recommend-card guide-card"/g)||[]).length,16);
 assert.equal((directory.match(/places · Your trip/g)||[]).length,['Jaipur','Goa','Lonavala'].includes(dest)?1:0);
 assert.doesNotMatch(html.split('<h3>Recommended activity ideas</h3>')[1],/class="recommend-card guide-card"/);
}
assert.equal(b.writes,writes);b.r("exploreMode='activities'");assert.doesNotMatch(b.r('pageExplore()'),/guide-directory/);b.r("exploreMode='guides'");assert.doesNotMatch(b.r('pageExplore()'),/Recommended activity ideas/);
console.log('PR-014A passed: single closed directory, all 16 guides once, matched region labels, no named cards outside directory, no record writes, mode separation.');
