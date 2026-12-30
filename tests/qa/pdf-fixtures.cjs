'use strict';
// Synthetic anonymised layouts inspired by two packaging styles; no traveller names,
// phone numbers, actual provider references or real files are committed.
const formatA=[
 ['Traveller Details','Customer Name QA NOT AN IMPORT FIELD','Travel Dates Mar 10, 2027 - Mar 15, 2027','Destination QA Coast','Number of Travellers 4 Adults | 1 Child'],
 ['Price Quote','1 Flights INR 12000.00','2 Hotels INR 10000.00','3 Total INR 30000.00'],
 ['Your Itinerary at a Glance','Accommodation Details','Example Hotel 5 ★','(3N) Mar 10 - Mar 13','Second Hotel 5 ★','(2N) Mar 13 - Mar 15'],
 ['Day1 - North - Mar 10, 2027','Transfer from Airport to Hotel','Duration : 0.5 Hour(s)'],
 ['Day2 - North - Mar 11, 2027','Full Day Tour: Example Temple,','Example Beach with Private Transfer','Duration : 2 Hour(s)','Pickup : Private pickup at 10:00 AM.'],
 ['Day3 - North - Mar 12, 2027','Museum tour','Duration : 1 Hour(s)'],
 ['Day4 - South - Mar 13, 2027','Nature tour','Duration : 2 Hour(s)'],
 ['Day5 - South - Mar 14, 2027','Market tour','Duration : Flexible'],
 ['Day6 - Departure - Mar 15, 2027','Transfer from Hotel to Airport','Duration : 0.5 Hour(s)'],
 ['Flight Details','ABC to','10/03/2027, 07:45 →','XYZ','10/03/2027, 17:50','15/03/2027, 11:15 →','XYZ to','15/03/2027, 19:30','ABC']
];
const formatB=[
 ['QA travel quote','Total cost Excluding TCS','INR 25000 For 2 Adults, 1 Child'],
 ['Your Itinerary','QA Island - 2 Nights Stay','Airport to hotel in QA Island','Checkout from Hotel in QA Island','Hotel in QA Island to Airport'],
 ['Day Wise Details','Wed, 10 Mar 2027','Day 1','Private Airport Transfers from Sample','International Airport to Hotel 1 Hour','Private Transfer','HOTEL • 2 Nights • In QA Island','Example Resort','★ ★ ★ ★ ★','Day At Leisure','Thu, 11 Mar 2027','Day 2'],
 ['ACTIVITY • 8 Hours • In QA Island','Example Tour','Tour description','Time Slot • 08:30 - 16:30','Day Meals Breakfast : Included at Example Resort','Fri, 12 Mar 2027','Day 3','Private Airport Transfers from Sample','International Airport to Hotel 1 Hour','Private Transfer','Day Meals Lunch : Included']
];
// Generate small valid PDF bytes for browser tests, with explicit ASCII text
// streams, offsets and full cross-reference table. Non-ASCII symbols in these
// fixtures are substituted in the browser variants below to avoid font issues.
function textPdf(pages){
 const b=s=>Buffer.from(s,'latin1'),objects=[null,'<< /Type /Catalog /Pages 2 0 R >>',null,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'];
 const refs=[];for(const ls of pages){const p=objects.length,c=p+1;refs.push(p+' 0 R');const lines=ls.map(x=>String(x).replaceAll('★','*').replaceAll('•','·').replaceAll('→','>').replace(/[^\x20-\x7e\xb7]/g,' ').replace(/[\\()]/g,'\\$&'));const content='BT /F1 10 Tf 50 760 Td 16 TL '+lines.map((l,i)=>(i?'T* ':'')+'('+l+') Tj').join('\n')+' ET\n';objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents '+c+' 0 R >>','<< /Length '+b(content).length+' >>\nstream\n'+content+'endstream')}
 objects[2]='<< /Type /Pages /Count '+refs.length+' /Kids ['+refs.join(' ')+'] >>';
 let data=b('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'),offsets=[0];for(let i=1;i<objects.length;i++){offsets.push(data.length);data=Buffer.concat([data,b(i+' 0 obj\n'+objects[i]+'\nendobj\n')])}
 const xref=data.length;return Buffer.concat([data,b('xref\n0 '+objects.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+objects.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n')])
}
const simple=[
 ['Travel Dates Mar 10, 2027 - Mar 12, 2027','Destination QA Island','Number of Travellers 3','Total INR 25000.00','Day1 - North - Mar 10, 2027','Airport transfer','Duration : 1 Hour(s)'],
 ['Day2 - North - Mar 11, 2027','QA Museum','Duration : 2 Hour(s)','Pickup : Private pickup at 10:00 AM.'],
 ['Day3 - Departure - Mar 12, 2027','Hotel checkout','Duration : Flexible']
];
// Genuine synthetic password-protected PDF; fixture password is not a credential.
const encryptedPdf=()=>Buffer.from('JVBERi0xLjMKJZOMi54gUmVwb3J0TGFiIEdlbmVyYXRlZCBQREYgZG9jdW1lbnQgKG9wZW5zb3VyY2UpCjEgMCBvYmoKPDwKL0YxIDIgMCBSCj4+CmVuZG9iagoyIDAgb2JqCjw8Ci9CYXNlRm9udCAvSGVsdmV0aWNhIC9FbmNvZGluZyAvV2luQW5zaUVuY29kaW5nIC9OYW1lIC9GMSAvU3VidHlwZSAvVHlwZTEgL1R5cGUgL0ZvbnQKPj4KZW5kb2JqCjMgMCBvYmoKPDwKL0NvbnRlbnRzIDggMCBSIC9NZWRpYUJveCBbIDAgMCA1OTUuMjc1NiA4NDEuODg5OCBdIC9QYXJlbnQgNyAwIFIgL1Jlc291cmNlcyA8PAovRm9udCAxIDAgUiAvUHJvY1NldCBbIC9QREYgL1RleHQgL0ltYWdlQiAvSW1hZ2VDIC9JbWFnZUkgXQo+PiAvUm90YXRlIDAgL1RyYW5zIDw8Cgo+PiAKICAvVHlwZSAvUGFnZQo+PgplbmRvYmoKNCAwIG9iago8PAovUGFnZU1vZGUgL1VzZU5vbmUgL1BhZ2VzIDcgMCBSIC9UeXBlIC9DYXRhbG9nCj4+CmVuZG9iago1IDAgb2JqCjw8Ci9BdXRob3IgKFwzMzAjXDMwMUNcMjAyR1wzMDBcMjY3XDM2NykgL0NyZWF0aW9uRGF0ZSAoXDM3NXdcMjM0XDAzNVwzMTFcMDM0XDIzNlwzNjBcMjY2XDM1NzVcMzIyR1wwMjBcMzEyciNcMDM1XDI3NjtcMzY0XDI3NmIpIC9DcmVhdG9yIChcMzMwI1wzMDFDXDIwMkdcMzAwXDI2N1wzNjcpIC9LZXl3b3JkcyAoKSAvTW9kRGF0ZSAoXDM3NXdcMjM0XDAzNVwzMTFcMDM0XDIzNlwzNjBcMjY2XDM1NzVcMzIyR1wwMjBcMzEyciNcMDM1XDI3NjtcMzY0XDI3NmIpIC9Qcm9kdWNlciAoXDM1M1woXDMzNkJcMjExXlwzNDNcMjQzXDM0NlwzNjZVXDI0NTRcMDA3XDI2NFwoal9cMzU3blwyNzVcMjU2aFwzMTVvfFwyMTJcMjM1fWtcMDE1XDM1MVwwMTJcMzI0SFwzNjQpIAogIC9TdWJqZWN0IChcMzE0I1wzMzVdXDIzNklcMzA2XDI0NFwzNTVcMjYzYSkgL1RpdGxlIChcMzE0I1wzMzJEXDIxN0ZcMzEyXDI0NikgL1RyYXBwZWQgL0ZhbHNlCj4+CmVuZG9iago2IDAgb2JqCjw8Ci9GaWx0ZXIgL1N0YW5kYXJkIC9PIDxGRjU0NjkyQ0VDNjhDNUUxNUNFN0JDQjIzMEJGQkI1NTQ5OEZCM0NERTg2NkJGMThGNzEyNDdGNUI3M0UwRTYxPiAvUCAtMjQgL1IgMiAvVSA8OEMzMTVEQ0EzQUY0RkMzNTc2OTYzMzM0Q0IxNzM4M0U4MTRCRUNGQjZGRDBCMjFCNjkyNENBQjE0ODk5Q0Q0Qz4gL1YgMQo+PgplbmRvYmoKNyAwIG9iago8PAovQ291bnQgMSAvS2lkcyBbIDMgMCBSIF0gL1R5cGUgL1BhZ2VzCj4+CmVuZG9iago4IDAgb2JqCjw8Ci9GaWx0ZXIgWyAvQVNDSUk4NURlY29kZSAvRmxhdGVEZWNvZGUgXSAvTGVuZ3RoIDEyMgo+PgpzdHJlYW0KHWbcNz5f5zK9IWBUHP/DmWQuxNU0dnfmQBcaxa4ZXWPPpMqHZJUZPpRtyqUbxJ8dAAis/QbBl0MNE/8WQiWDE0IFoU5hiBT/YyIitFPREQDJL7oU1CiSawg06Bosx45kOhtAEYVRhNbizEY+tbZaTX03rIlcxt94rSBlbmRzdHJlYW0KZW5kb2JqCnhyZWYKMCA5CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDA2MSAwMDAwMCBuIAowMDAwMDAwMDkyIDAwMDAwIG4gCjAwMDAwMDAxOTkgMDAwMDAgbiAKMDAwMDAwMDQwMiAwMDAwMCBuIAowMDAwMDAwNDcwIDAwMDAwIG4gCjAwMDAwMDA5NjIgMDAwMDAgbiAKMDAwMDAwMTE1OCAwMDAwMCBuIAowMDAwMDAxMjE3IDAwMDAwIG4gCnRyYWlsZXIKPDwKL0VuY3J5cHQgNiAwIFIKL0lEIApbPDhlMjI0OGEyZTg4ODhjZWNlMmQ0MTlmM2Q3NTJkY2YwPjw4ZTIyNDhhMmU4ODg4Y2VjZTJkNDE5ZjNkNzUyZGNmMD5dCiUgUmVwb3J0TGFiIGdlbmVyYXRlZCBQREYgZG9jdW1lbnQgLS0gZGlnZXN0IChvcGVuc291cmNlKQoKL0luZm8gNSAwIFIKL1Jvb3QgNCAwIFIKL1NpemUgOQo+PgpzdGFydHhyZWYKMTQyOQolJUVPRgo=','base64');
// Redacted proposal-shaped pricing layouts, fabricated costs and no personal data.
const itemisedBudget=[['Travel Dates Mar 10, 2027 - Mar 12, 2027','Destination QA Island','Number of Travellers 3','Arrival airport: QA Airport','Price Quote','1 Hotels INR 100.00','2 Flights INR 200.00','3 Total INR 300.00','Day 1: QA Tour']];
const packageOnlyBudget=[['Travel Dates Mar 10, 2027 - Mar 12, 2027','Destination QA Island','Number of Travellers 3','Total cost Excluding TCS','INR 450 For 2 Adults, 1 Child','Day 1: QA Tour']];
const mismatchedBudget=[itemisedBudget[0].map(x=>x.replace('Total INR 300.00','Total INR 301.00'))];
module.exports={formatA,formatB,simple,textPdf,encryptedPdf,itemisedBudget,packageOnlyBudget,mismatchedBudget};
