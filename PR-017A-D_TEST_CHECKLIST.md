# PR-017A–D acceptance checklist

Use synthetic records on a local staging checkout, then sample mode on the live release. Do not create or alter real trips merely to test.

## Before merge

- [ ] Confirm main baseline matches README before overlay. Compare all changed paths, no unintended deletion; account config/client and broker unchanged.
- [ ] GitHub Actions existing regression job green (runs all smoke suites including PR-017).
- [ ] Inspect index CSP: connect-src 'none', self-only script sources, unchanged security policies.
- [ ] Run `node tools/check-connected-readiness.mjs --require-offline` — accounts disabled, discovery disabled, no provider contacted.
- [ ] Run `node tests/pr017-budget-smoke-test.js` (and all `tests/*smoke-test.js`). Use Node 24 or compatible modern Node.
- [ ] With Playwright and Chromium available, serve full staging checkout on localhost with `python -m http.server 8765` and run `node tests/pr017-budget-browser-test.js` (set CHROMIUM_PATH if needed). Browser acceptance must not target production.

## After deployment

- [ ] Footer shows Pilot release PR-017A–D; no new primary navigation tab.
- [ ] Existing Home, My trip (Day/All days/Settings), Explore, Plan B, Today, Ask Companion, My priorities, My journeys, Travel DNA, Review, Feedback and Privacy & Security work. Existing styles and navigation retained.
- [ ] Sample trip → Home → Trip budget → Set budget. INR 40,000, reserve INR 2,000; cards show total, recorded spend, left after recorded spend and provisional projected balance. Unpriced activities visible as unknown, not free.
- [ ] Try costs in every category, including expected only, paid only, deposits with refund, explicit zero, cancelled pending and settled. Verify invalid negatives, decimal overflow, refund greater than paid, invalid currency/settled blank blocked. Verify no duplicate per linked item.
- [ ] My trip → activity More actions → Add activity cost, then Edit activity cost. Link stay/arrival when named in Journey locations. Move an activity and confirm one cost still exists; delete/change its venue and confirm the record is retained and flagged. Check daily and category totals.
- [ ] Use README example: hotel estimate 14,000 paid 4,000 refund 1,000; lunch 1,000; known projected 15,000. Save planning forecast; compare all-in lower/higher alternatives after confirming the same basis. Check difference and projected balance with/without reserve, incomplete forecasts labelled provisional. Apply estimate only; no duplicate cost or actual change.
- [ ] Mark all entered obligations settled, resolve missing/changed links; mark trip complete. Verify savings/overspend against original allocation, known forecast and category variance. Edit allocation; original allocation retained. Archive/reopen via My journeys; archived budget is read-only and transfers with trip. Confirm previous trip review shows that trip's budget, not current trip.
- [ ] Only if final, approve archived future budget reference explicitly; check display in new budget setup, no auto-applied amounts. Remove approval and check not shown.
- [ ] Check at 320/390/768/1280 widths, light/dark themes, larger text, keyboard focus, button labels, no sideways overflow. Check Back warns of open unsaved editor; Cancel does not save.
- [ ] Exit sample/temporary; actual saved data unchanged. In protected synthetic saved guest test, refresh/recover keeps records; existing backup/export includes budget record. Budget-only removal in Privacy & Security preserves other trip data. Test separate tab edit conflict and failed storage writes using synthetic state only.
- [ ] Inspect console for errors and CSP events; no provider requests or new network connections. Existing live services remain disabled. No new browser permissions.
- [ ] Confirm existing data only with user consent; use sample mode for live validation. No full security guarantee or actual provider/account end-to-end claim.
