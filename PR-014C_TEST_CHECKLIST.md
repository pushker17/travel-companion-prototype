# PR-014C release acceptance checklist
Use a fresh test browser profile and synthetic data. Preserve your real records and do not use provider credentials.

## Automated
- Run from project root: `for s in tests/*smoke-test.js; do node "$s" || exit 1; done`.
- Browser test (requires installed Playwright/Chromium): serve the repository locally with `python3 -m http.server 8765 --bind 127.0.0.1` then run `node tests/pr014c-browser-test.js`. Optional `CHROMIUM_PATH` selects an installed browser executable. Run existing browser tests in their documented configurations.
- Candidate environment: PASS — Node v24.24.0, all JS/MJS syntax checks, all 25 smoke suites (including new journey context and mocked account staging), and git diff whitespace checks. Browser launch unavailable (local Chromium executable missing). Browser test not passed; execute prior to merge. No real Google or Supabase connections tested.

## Device / UI (pending)
- [ ] Existing teal UI, Home, My Trip, Explore, Ask Companion and More navigation look unchanged except additive Journey locations and contextual hints.
- [ ] Create trip “Test Pune”, select destination Pune. Trip settings → Journey locations. Fill synthetic hotel, locality Viman Nagar, synthetic airport, taxi. Save. No real hotel/arrival lookup occurs.
- [ ] Arrival transfer shows unknown until you add a synthetic manual estimate, e.g. 7 km and 30 minutes. Visible wording says “Your estimate”, not live route; choose a mode and named endpoints. Blank either metric to verify unknown.
- [ ] Try negative/over-limit distances, invalid minutes, missing arrival type, overly long input, or missing endpoints. No invalid save or record loss.
- [ ] Change hotel/arrival/mode. Decline clearing previous estimate (prior values retained); accept and save (estimate cleared). Enter a different estimate explicitly.
- [ ] Edit without saving, navigate away or use browser Back; cancel discard and verify draft retained. Confirm discard and verify persisted values unchanged.
- [ ] Day view shows collapsed locations and named planned activities; hotel-to-visit distance/time stays unknown. All days shows trip-level summary. Existing Plan B, DNA, activity CRUD and day navigation remain working.
- [ ] Explore your area shows generic ideas contextualised to Viman Nagar. Change filter; no extra/doubled category groups. Browse Jaipur and confirm Pune details do not appear. In Jaipur, use locality Walled city and confirm matching existing guide entries highlighted; no exact distance claim.
- [ ] Ask Companion a transfer question; verify it states saved endpoints and manual source or unknown distance/time. Ask existing unrelated questions and verify those flows still work.
- [ ] Save a new destination and verify old manual details are inactive, not erased or silently used. Replacing stale details needs confirmation.
- [ ] Try sample and temporary sessions, exit and verify saved personal records unchanged. Reopen prior trip; view archived details read-only. Complete/cancel/postpone/reopen/delete selected trip only as expected.
- [ ] Recover guest records after reload; verify all previous trip, activity, review, feedback, memory, saved-place, account and backup behaviours.
- [ ] Validate at 320, 360, 390, 768 and desktop widths; keyboard/tab order, screen reader labels, light/dark and larger text. Confirm no overflow or clipping, usable touch targets.
- [ ] Development tools: no new external requests, no CSP violations or unexpected DOM blocks. PR-014B live lookup remains disconnected; account remains configured as prior baseline. Test with synthetic data only.

## Release decision
Do not merge if a blocking data, UI, security or regression issue appears. CI plus real-device smoke and owner acceptance required. No live routes, live venue search, provider licensing, production security, independent RLS isolation or billing approval asserted.
