# PR-013A test checklist

Use synthetic test records. Do not clear app/browser data or delete a real memory to verify the new release.

## Automated checks
- [ ] Required GitHub **Travel Companion regression checks / smoke** succeeds; all 18 suites (PR-005–PR-013A) and syntax checks.
- [ ] PR-013A smoke: no implicit writes; explicit scope, consent, duplicate and malformed data, less/more ranking, feasibility, safe Plan B, selective reset, stale write and quota rollback, guest recovery, sample isolation.
- [ ] Extended PR-010 mock account test: new preference stages without auto upload, explicit account save retains structure, separate user and guest unaffected.
- [ ] Real Chromium test with working browser, Playwright and local static server. Local launch attempted but binary missing; actual browser/device check after deployment.

## Live app
- [ ] Footer PR-013A and all five same-origin asset suffixes v=013a. Existing trip/home/tour/back/appearance/Today/feedback/review work.
- [ ] Fresh guest blank, previous saved guest not opened automatically; confirm explicit recovery retains saved records.
- [ ] Create synthetic Goa trip. Explore > guide or generic idea > Why this? · Personalise. Collapsed until opened, reason and limits readable.
- [ ] Cancel preference confirmation: no changes. Click Less this trip for a category; see lower priority in that category filter; it remains browseable/addable manually. Auto generation and Plan B new choices exclude category unless a same-trip exact place more choice overrides that category. Existing activities unchanged.
- [ ] Choose specific place more using nested specific-place control; hard time limits still apply and other places retain category choice.
- [ ] Choose Future trips while history is off; saved choice inactive. Explicitly enable in Privacy & Security and confirm default applies; switch off to verify inactivity. Trip-only choices still work.
- [ ] Change/approve/pause/remove under My travel preferences > Recommendation preferences. Start a new trip: prior trip choices inactive, future defaults under consent. Reopen original trip: its approved choices apply again.
- [ ] Mark a synthetic activity Completed; go to Review completed experiences. Completion does not auto-create memory, skip/planned rows aren't learning prompts. Confirm a preference intentionally. Archived categories only visible under history consent.
- [ ] Reset recommendation preferences: removes only structured choices; prior memories/DNA/trips/feedback/reviews stay.
- [ ] Plan B: preference update refreshes choices; prior preview cannot be used. Back button returns correctly; no automatic changes.
- [ ] Temporary/sample isolation, privacy erase of only memory category, no unexpected network requests/CSP errors. Sample decisions disappear upon exit.
- [ ] Keyboard, dark/large text, 320/360/390/768/1440 px, open/closed details, no horizontal overflow. Actual Android/iOS testing still needed.
- [ ] Account logic simulated; do not activate real provider or enter credentials during QA.

Release acceptance: all code checks pass, required GitHub check green, public Pages serves matched runtime versions, local saved-data recovery intact, no blocking pilot usability or security defect.
