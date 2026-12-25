# PR-008 Test Checklist

## Automated (executed on package source)
- PASS: node --check js/app.js
- PASS: node tests/pr005-smoke-test.js
- PASS: node tests/pr007-smoke-test.js
- PASS: node tests/pr008-smoke-test.js — catalogue integrity, all guide sections/links, parking/toilet status, nearby recommendations, completed/archived visit history, approved-memory matching, saving vs visiting, adding a specific day/time/duration, persisted reload and non-Goa isolation.
- PASS: HTML asset paths and all seven navigation route names; cache version 008.
- PASS: ZIP integrity check after assembly.

## Real browser (pending — no installed Chromium binary in development workspace)
1. Confirm old PR-007/earlier saved trip data still appears.
2. Open Explore; see guide cards and general ideas. Select Destination guides, select Candolim Beach.
3. Check short knowledge sections, source links and amenity labels. For Candolim, parking and toilets are documented; verify that the screen does NOT claim live availability/fees.
4. Switch Discover something new ↔ Recommended for you. Confirm reasons are visible, back navigation returns to the list, and another nearby guide opens.
5. Save a place; confirm it appears under saved places. Do not treat Save as a completed visit.
6. Add a guide to My Trip with a day/time/duration. Reopen the guide from the itinerary. Mark an activity complete and verify the new-discovery list excludes the recorded visit. Test archived completed activity and approved-memory behavior.
7. Check generic trip to Jaipur (or another non-Goa location): the Goa catalogue is not presented as local.
8. Click external map and source links; make sure they open the correct external search/source.
9. Test existing trip planner, assistant, issue history, memory and feedback; refresh and confirm saved data.
10. Inspect desktop and 320/390px mobile layouts, touch targets, overflow, navigation More menu, keyboard focus and browser console.

No live API checks or current facility availability tests were performed. This is curated prototype data.
