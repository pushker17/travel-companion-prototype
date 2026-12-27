const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(__dirname+'/pr014-smoke-test.js','utf8');
const bootSource=source.slice(source.indexOf('function boot('),source.indexOf('const b=boot()'));
const app=fs.readFileSync(__dirname+'/../js/app.js','utf8');
const boot=new Function('vm','app',bootSource+';return boot;')(vm,app);
const b=boot();b.r('entryGuest()');const writes=b.writes;
for(const [dest,region] of [['Goa','goa'],['Jaipur','jaipur'],['Lonavala','lonavala'],['Pune',''],['','']]){
 b.r('state.trip.destination='+JSON.stringify(dest));b.r("exploreRegion='auto';exploreFilter='all';exploreLimit=100");
 const html=b.r('pageExplore()');
 const expected=b.r('guideCatalog.filter(g=>guideRegion(g)==='+JSON.stringify(region)+').length');
 assert.equal((html.match(/class="recommend-card guide-card"/g)||[]).length,expected);
 b.r("exploreFilter='food'");assert.doesNotMatch(b.r('pageExplore()'),/class="recommend-card guide-card"/);assert.match(b.r('pageExplore()'),/General activity, not a specific venue/);
}
b.r("state.trip.destination='Jaipur';exploreFilter='all';exploreRegion='goa';exploreLimit=100");assert.match(b.r('pageExplore()'),/Candolim Beach/);assert.doesNotMatch(b.r('pageExplore()'),/Amber Palace/);assert.equal(b.r('state.trip.destination'),'Jaipur');assert.equal(b.writes,writes);assert.equal(b.r("dispatchAction('selectExploreRegion','__proto__')"),false);
console.log('Unified Explore: location isolation, category filtering, manual browsing, no writes and invalid region rejection passed.');
