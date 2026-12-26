# PR-009 acceptance checklist
## Automated evidence (26 Dec 2026)
- [x] JS syntax + PR-005, PR-007 (updated form contract), PR-008 and PR-009 Node smoke tests.
- [x] PR-009 VM: whitespace and missing required values, save failure rollback with retained inputs, dirty warning, duplicate guard, edit/delete, legacy data, current/archived trip scope, issue linking, memory isolation, activity status/reschedule, reload and corrupt storage protection.
- [ ] Browser suite: local Chromium launch unavailable; run PR-007, PR-008 and PR-009 browser tests using a working installation. Test on actual Android and iOS browsers as well.
## Manual / pilot verification before merge
- [ ] Verify all seven navigation routes, mobile More, widths 320/390/768/1440, keyboard focus and no console errors.
- [ ] Check current browser data survives upgrade without clearing localStorage; use a separate test browser to test storage failures without risking real data.
- [ ] Feedback: invalid empty/whitespace/short form rejected; failed saves retain inputs; valid save resets every field; history remains after refresh; identical repeat blocked; edit preserves record ID; delete confirmation; cancel/clear leave historical records intact.
- [ ] Retrospective: blank form, explicit trip selection, rating, at least one reflection; previous trip not prefilled; archive selection; one new review per trip; legacy entries still shown; edit unchanged lesson creates no new memory; edited lesson creates new unapproved proposal; delete leaves memory alone.
- [ ] Try navigation/reset with unsaved draft and choose both cancel and discard; check browser refresh warning.
- [ ] Record an issue, verify only matching trip outcomes shown. Skip/postpone with reason and reschedule; verify planned/completed/skipped/postponed counts and feasibility; ensure visited guide history only counts completed activities.
- [ ] Export JSON; verify all records in download; do not share private data unnecessarily.
- [ ] PR-008 guide: Candolim history, sources, amenities, nearby tabs, actual vs saved visits, itinerary add; no fabricated live availability or non-Goa results.
- [ ] Pilot with family and solo travellers (8–12 people); capture consent-based feedback and compare original MVP targets. No formal acceptance or production readiness claimed.
