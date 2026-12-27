# PR-013 acceptance checklist

Use an isolated browser profile or synthetic trip; never delete real data during testing. Make an encrypted backup via Privacy & Security if desired.

## Automated
- [ ] Required GitHub check Travel Companion regression checks / smoke passes.
- [ ] Syntax check and 17 local smoke suites (PR-005 through PR-013).
- [ ] Real Chromium acceptance `tests/pr013-browser-test.js` with working Chromium and Playwright. Local run was blocked before launching because binary was unavailable.
- [ ] Run baseline browser suites if tooling is available; simulated account tests do not establish real provider security.

## Live smoke
- [ ] Footer PR-013, asset versions v=013, Pages deployed. Avoid clearing browser data.
- [ ] Fresh guest remains blank; recovered saved guest trip is intact and deliberately recovered.
- [ ] Future trip keeps planning Home; past trip retains review prompt.
- [ ] Create synthetic trip spanning today's actual local date. Home displays View today; no extra bottom navigation; open Today.
- [ ] Progress matches user-marked Completed, Planned, Skipped and Postponed records. Empty day is clear.
- [ ] Add a planned activity earlier than now, one next, one without time. Check attention and next item. Earlier planned isn't automatically marked skipped/done.
- [ ] Test default 30-minute buffer and explicit DNA buffer; Refresh time updates readout. Check destination time-zone limitation.
- [ ] Today review opens the correct day, all days opens overview. Back button and phone Back return correctly.
- [ ] Matched Candolim Beach guide opens Facilities & transport; history/source links and nearby discovery remain usable. Other destinations show generic checks without fabricated facts.
- [ ] DNA-driven prompts reflect selected transport, access, walking and price preferences; no unverified facility assurances.
- [ ] Plan B starts from current day despite another previously focused day; no timed options earlier than now; cancel causes no itinerary change. Confirm synthetic alternative only after review; original record retained on postpone/replace.
- [ ] Explore, My trip, full day overview, assistant, retrospectives, memory approval, pilot feedback and privacy remain functional.
- [ ] Pilot screen selector includes Today dashboard. Appearance changes, readable sizing, 320/360/390/768/1440 px, no horizontal overflow or clipped actions.
- [ ] No unexpected external requests, JS errors or CSP violations, no automatic notification or upload.
- [ ] Sample practice remains separate. Existing account mode, if configured, uses explicit save; do not test with actual credentials in automated scripts.

## Local result
All smoke suites and syntax checks executed for release; browser launch attempted but Chromium not installed at its configured path. Deployment, protected-branch run, physical mobile and live account verification are pending.
