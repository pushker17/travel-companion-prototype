'use strict';
// Entirely fictional pilot exercise. No real itinerary, booking, identity or supplier.
const {textPdf}=require('./pdf-fixtures.cjs');
const pages=[
 ['TRAVEL COMPANION - FICTIONAL PILOT EXERCISE','Not a booking, quote or real price. Practice only.',
  'Travel Dates Mar 10, 2027 - Mar 12, 2027','Destination Goa','Number of Travellers 2',
  'Price Quote','1 Hotels INR 6000.00','2 Transfers INR 10000.00','3 Activities INR 2000.00','4 Total INR 18000.00'],
 ['Day1 - North Goa - Mar 10, 2027','Airport transfer','Duration : 1 Hour(s)',
  'Day2 - North Goa - Mar 11, 2027','Museum visit','Duration : 2 Hour(s)',
  'Day3 - Departure - Mar 12, 2027','Hotel checkout','Duration : Flexible']
];
const expected=Object.freeze({destination:'Goa',start:'2027-03-10',end:'2027-03-12',travellers:'2',
 totals:{stay:600000,transport:1000000,experiences:200000},trip:1800000,partial:400000,extra:50000});
const pilotPdf=()=>textPdf(pages);
module.exports={pages,expected,pilotPdf};
