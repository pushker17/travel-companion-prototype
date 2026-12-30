'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {formatA,formatB,simple}=require('./qa/pdf-fixtures.cjs');
(async()=>{
 const {parseItineraryPages,explicitDates,LIMITS,linesFromItems}=await import('../js/pdf-import.mjs');
 const a=parseItineraryPages(formatA);assert.equal(a.destination,'QA Coast');assert.equal(a.travellers,'5');assert.equal(a.start,'2027-03-10');assert.equal(a.end,'2027-03-15');assert.equal(a.quote.amount,'30000.00');assert.ok(a.items.find(x=>x.day===2&&x.title.includes('Example Temple, Example Beach')&&x.minutes==='120'&&x.time==='10:00'));assert.equal(a.items.find(x=>x.day===5).minutes,'');assert.ok(a.items.some(x=>x.title==='Flight ABC to XYZ'));assert.ok(a.items.some(x=>x.title==='Flight XYZ to ABC'));assert.doesNotMatch(JSON.stringify(a),/QA NOT AN IMPORT FIELD/);
 const b=parseItineraryPages(formatB);assert.equal(b.destination,'QA Island');assert.equal(b.travellers,'3');assert.equal(b.start,'2027-03-10');assert.equal(b.end,'2027-03-12');assert.equal(b.stay,'Example Resort');assert.equal(b.quote.amount,'25000');assert.ok(b.items.some(x=>x.day===2&&x.title==='Example Tour'&&x.time==='08:30'));assert.ok(b.items.some(x=>x.day===3&&x.title==='Hotel in QA Island to Airport'));assert.ok(b.notices.some(x=>/Return-transfer details/.test(x)));assert.ok(!b.items.some(x=>x.day===3&&/from Sample/.test(x.title)));
 const simpleResult=parseItineraryPages(simple);assert.equal(simpleResult.items.length,3);assert.equal(simpleResult.items[2].minutes,'');
 assert.deepEqual(explicitDates('29 Feb 2028 29 Feb 2027 2027-02-29 2027-12-31'),['2028-02-29','2027-12-31']);
 assert.equal(parseItineraryPages([['Travel Dates 01/02/2027 - 03/02/2027','Destination QA']]).start,'');
 const conflict=parseItineraryPages([['Travel Dates Mar 10, 2027 - Mar 12, 2027','Day1 - QA - Mar 11, 2027','Day2 - QA - Mar 12, 2027']]);assert.equal(conflict.start,'');
 const conflictingQuote=parseItineraryPages([['Total INR 30000','Total INR 40000']]);assert.equal(conflictingQuote.quote,null);
 const dup=parseItineraryPages([['Day 1: Museum','Activity: Museum']]);assert.equal(dup.items.length,1);
 const oversized=Array.from({length:LIMITS.pages+1},()=>[]);assert.throws(()=>parseItineraryPages(oversized),/page-limit/);assert.throws(()=>parseItineraryPages([['a'.repeat(LIMITS.chars+1)]]),/text-limit/);
 assert.deepEqual(linesFromItems([{str:'second',transform:[1,0,0,1,120,700]},{str:'first',transform:[1,0,0,1,20,700]},{str:'next',transform:[1,0,0,1,20,680]}]),['first second','next']);
 const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),app=read('js/app.js'),html=read('index.html'),parser=read('js/pdf-import.mjs'),worker=read('js/pdf-import-worker.mjs');
 assert.match(app,/await import\('\.\/pdf-import\.mjs\?v=pr021d5'\)/);assert.doesNotMatch(html,/pdf-import|pdf\.worker|pdf\.min/);
 assert.match(html,/connect-src 'none'/);assert.match(html,/worker-src 'self'/);assert.doesNotMatch(html,/unsafe-eval|worker-src[^;]*(?:blob:|data:|https:)/);
 assert.match(parser,/useWasm:false,useWorkerFetch:false,enableXfa:false/);assert.match(parser,/isEvalSupported:false/);assert.match(worker,/\['fetch','XMLHttpRequest','WebSocket','EventSource','importScripts','WebTransport'\]/);assert.doesNotMatch(parser,/\b(?:localStorage|sessionStorage|fetch|XMLHttpRequest)\s*[.(]/);
 // Verify the exact vendored original builds, not a moving CDN.
 const vendor='js/vendor/pdfjs-5.6.205/';
 for(const [f,hash] of Object.entries(JSON.parse(read(vendor+'SHA256.json'))))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,vendor,f))).digest('hex'),hash,'Pinned '+f);
 console.log('PR-018C: source-layout mapping, dates, contradictory transfer, quote, duplicates, limits, lazy loading and parser security passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
