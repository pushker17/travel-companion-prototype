# PR-018A/B acceptance checklist

Use a synthetic local staging checkout and the live sample mode after deployment. Never alter real saved data solely for testing.

## Pre-merge

- [ ] Confirm main baseline SHA and compare the changed-files manifest; no unrelated files replaced or deleted.
- [ ] Existing GitHub Actions regression job green; run all tests in `tests/*smoke-test.js`. New suite: `node tests/pr018-readiness-smoke-test.js`.
- [ ] `node tools/check-connected-readiness.mjs --require-offline`: account/discovery disabled; no provider contact; strict unchanged CSP and only local versioned assets.
- [ ] Browser acceptance when Playwright and Chromium available: from complete staging checkout run `python -m http.server 8765`; then `node tests/pr018-readiness-browser-test.js` (CHROMIUM_PATH if needed). This script refuses non-local target URLs.

## Live validation after merge

- [ ] Footer Pilot release PR-018A/B, no new main navigation tab. Existing Home, Today, My trip day/all days/settings, Explore/place guides, Plan B, Ask Companion, My Priorities, My journeys, Travel DNA, Review and account/Privacy & Security still work.
- [ ] Try sample Goa → Home or My Trip → Trip readiness → Destination essentials. Opening it alone creates no records. Add 7 suggested checks, mark a check, reopen it, add/edit/remove a custom check with before/during/after phase. Adding suggestions again does not duplicate/reset checked items.
- [ ] Add a synthetic public pharmacy reference with optional check date. Name, general locality, category and check date display. Blank check date clearly says not independently checked. Future/invalid dates are blocked on save; duplicate reference is blocked. HTML-like text is displayed literally, not executed.
- [ ] Change trip destination, then inspect readiness. Prior records remain, stale checks not counted complete; explicitly recheck the task. Editing a prior destination place requires confirmation. Cancel retains the old reference.
- [ ] Family/group tab: add generic role, add task, assign role; edit alias, check status; remove role clears assignment but not task/checked status. Try duplicate label. Add group starter checks; no duplicate/reset; roles are optional and independent of traveller count.
- [ ] Set public meeting point/date/time/fallback and general planning needs. Reject outside-trip meeting date. Change destination/date range, verify warning; edit or remove arrangement separately. No itinerary changes, automatic messages, sharing or live tracking.
- [ ] Review/Home/Today/My Trip/Explore show correct current readiness; browse a different destination in Explore and verify current-trip essentials label. Archived trip review shows its own counts; archive and reopen preserves readiness and budget and activities. No meeting details in read-only summary.
- [ ] Budget: set INR 40,000 with INR 2,000 reserve. Detailed page displays Total budget and Recorded spend once, and retains review variance. Link hotel check-in/checkout or airport pick-up, verify Accommodation/Transport defaults and ability to edit. Verify an already saved manual cost category doesn't change. PR-017 estimate/payment/refund, comparison, forecast, archive and privacy controls still work.
- [ ] Check desktop/mobile widths 320/390/768/1280, light/dark theme, large text, keyboard focus and no horizontal overflow. Back or tab switch from editor offers discard confirmation; cancel preserves existing records.
- [ ] Sample/temporary exit discards practice data. Legacy synthetic saved records recover after refresh, budget/priorities/itinerary unchanged. Verify failed storage/conflicting tab protects old bytes. Protected backup contains readiness; readiness-only removal leaves unrelated data intact. Do not delete actual records.
- [ ] Live privacy panel shows trip readiness deletion category, existing connected settings disabled, no unexpected requests/errors/CSP violations, no new permissions. No real provider or account-sharing claims.

Record observations and outstanding mobile/production/security gates. Test pass does not imply full security audit.
