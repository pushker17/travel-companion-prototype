# PR-009B Acceptance Checklist

Run from the extracted repository root:
```sh
node --check js/app.js
for t in tests/*smoke-test.js; do node "$t" || exit 1; done
python3 -m http.server 8765
```
In another terminal, with Playwright and a working Chromium installed:
```sh
for t in tests/*browser-test.js; do node "$t" || exit 1; done
```
Set CHROMIUM_PATH to the browser executable if necessary. All six Node suites passed. Browser launch blocked locally; the browser scripts are supplied for acceptance and not claimed passed.

## First-time experience
- [ ] In a private window with no saved state, understand the app from Welcome; choose each of four starting intents. No actual trip records are created by welcome/tour.
- [ ] Try sample trip; clearly see practice banner on every route. Mark activity, save place, write review/feedback, approve memory and exit/reload. No sample entries in real state/backup. Re-enter sample for fresh examples.
- [ ] Start tour, use Back/Next, pause, reload and Resume; skip; replay via header Help; complete six steps. Actual screen and highlight correspond. Navigation still works while tour visible. Check UI keyboard/focus/Escape.
- [ ] Existing user: load real saved records and UI settings; welcome is not imposed; all saved content remains.

## Focused day navigation
- [ ] 1-, 12-, 31-day trip plus unassigned activities: one day visible by default; no collapsed unrelated days. Check Prev/Next boundaries, dropdown, Today if within dates, direct overview entry/selection, reload persistence.
- [ ] All days overview shows completion, skipped/postponed and warning counts. Warnings on other days are visible in the aggregate even in focused view.
- [ ] Trip settings: fill details, save and advance to Build plan; automatic generation up to 14 days; day-view add activity opens selected day in structured form. Edit, done, reopen, skip, postpone, reschedule, delete; verify date changes preserve out-of-range activities as Unassigned. Reject a discard confirmation and retain settings draft.
- [ ] Guide from activity: read info, select Nearby/Facilities/Sources, back to previous guide and originating day (session scroll restoration).

## Other workflows
- [ ] Explore Discover/Saved views; filters and Show more; guide add to chosen day, saved place vs visited, two nearby recommendation categories; non-Goa content limitation and not-live status labels.
- [ ] Assistant: chat, starter questions and expandable context/problems; check issue recording and clear emergency limitation.
- [ ] Trip review: missing trip/rating rejected on step 1; fields retained Back/Next and History; invalid final save focuses appropriate step; clear/cancel/edit/delete and local persistence; approved memories untouched by review changes.
- [ ] Feedback: step 1 validates rating and selections; step 2 validates character counts and future-use answer; history/edit/delete/duplicate guard; clearing and saving reset fields; failed writes retain draft.
- [ ] Help/Appearance while editing do not discard draft; reject unsaved leave prompt; verify restored appearance after reload. Primary travel-store contents unchanged by UI-only changes.
- [ ] Browser widths 320/390/768/1440; actual Android and iOS; Classic, Comfort and other themes, dark/light/large text/zoom, keyboard navigation, screen reader labels, contrast, no horizontal page overflow, no console exceptions.
- [ ] GitHub main/staging compare: exact three-file replacement, no JS/CSS version mismatch, no dependency or data file deletion. Validate deployment via private and existing browser windows.

## First-time-user pilot (proposed targets, not achieved metrics)
Invite 8–12 first-time users, balanced between family and solo travel; use a mix of comfortable and technical users. Give them only the URL, not a demo.
1. Ask what the app is for after 10 seconds, and what they would click next after 30 seconds.
2. Create a 3-day trip within two minutes; find day 2 and add a place without assistance.
3. Find what a destination is famous for and its toilet/parking status; distinguish unknown information from documented information.
4. Ask for help with a change to the itinerary, enter a trip review, understand memory approval.
5. Find the tour independently or use the Help button; exit the practice example without mixing data.

Target at least 90% unassisted core-task completion and 90% independent destination-info discovery. Record time-on-task, wrong turns, questions asked, tour steps skipped and qualitative friction. Treat the two-minute target as a hypothesis to validate, not a proven result. If repeated confusion occurs, simplify the relevant screen before PR-010. Collect feedback outside the app or manually export local feedback with consent; this static prototype does not transmit it.
