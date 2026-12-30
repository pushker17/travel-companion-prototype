'use strict';
const assert=require('node:assert/strict');
const {itemisedBudget,packageOnlyBudget,mismatchedBudget}=require('./qa/pdf-fixtures.cjs');
(async()=>{
 const {parseItineraryPages}=await import('../js/pdf-import.mjs');
 const parse=(...lines)=>parseItineraryPages([lines]);
 const a=parseItineraryPages(itemisedBudget);assert.equal(a.quote.amount,'300.00');assert.deepEqual(a.costs.map(c=>[c.category,c.amount]),[['stay','100.00'],['transport','200.00']]);assert.equal(a.arrival,'QA Airport');assert.equal(a.arrivalType,'airport');
 const b=parseItineraryPages(packageOnlyBudget);assert.equal(b.quote.amount,'450');assert.equal(b.quote.scope,'excluding TCS');assert.equal(b.costs.length,0);
 assert.equal(parseItineraryPages(mismatchedBudget).quote.amount,'301.00');
 const x=parse('Price Quote','1 Hotels INR 80,123.00','2 Activities INR 75,234.00','3 Flights INR 2,10,345.00','4 Visa processing INR 15,456.00','5 GST INR 8,567.00','6 Total INR 3,89,724.00','Total including TCS INR 3,97,519','Optional flight fare INR 1200 optional','Booking deposit INR 2000','Cancellation fee INR 5000','Meal price INR 100 per person','Total INR 3,89,724.00');
 // Visa and GST are miscellaneous; no extra tax or deposit is assumed.
 assert.equal(x.quote.amount,'389724.00');assert.deepEqual(x.costs.slice(0,5).map(c=>c.amount),['80123.00','75234.00','210345.00','15456.00','8567.00']);
 assert.ok(x.costs.every(c=>!/deposit|cancellation|meal price/i.test(c.label)));
 const y=parse('Price Quote','Hotels INR 100','Hotels INR 100.00','Hotels INR 101','Activities USD 80','Optional tour INR 10 optional','Meal price INR 15 per person','Discount INR 20','Subtotal INR 180','Total INR 200');
 assert.equal(y.costs.filter(c=>c.label==='Hotels').length,2);assert.ok(y.costs.filter(c=>c.label==='Hotels').every(c=>c.conflict));assert.equal(y.costs.find(c=>/optional/i.test(c.label)).optional,true);assert.ok(y.notices.some(t=>/Mixed currencies/.test(t)));assert.ok(y.notices.some(t=>/Repeated identical/.test(t)));
 assert.equal(parse('Package price INR 100 per person').quote,null);assert.equal(parse('Total INR 100','Total USD 100').quote,null);
 assert.equal(parse('Total INR 12,34.56').quote,null);assert.equal(parse('Price Quote','Hotels INR 100 per night').costs.length,0);
 assert.equal(parse('Payment schedule','Deposit INR 120','Cancellation fee INR 10').costs.length,0);
 assert.ok(parse('Price Quote',...Array.from({length:65},(_,i)=>'Tour '+i+' INR 100')).costs.length<=60);
 console.log('PR-021D: explicit price layouts, whole-party quotes, currency/basis safety, duplicates, optional charges and row limits passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
