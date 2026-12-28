# PR-016 acceptance checklist

## Before merge

- [ ] Confirm main equals `d78fc33d29df7e16f4b7775b8a70e9a43f741658` or review any newer changes.
- [ ] Match the changed-file manifest; no deletions or unexpected modifications.
- [ ] Run `node tools/check-connected-readiness.mjs --require-offline`. Account and discovery disabled, registration closed; no file writes.
- [ ] Run all `tests/*smoke-test.js` with Node (36 suites); both PR-016 suites included in existing read-only CI.
- [ ] With local Playwright Chromium available and local HTTP server, run `node tests/pr016-browser-test.js` (default local URL http://127.0.0.1:8765/). Never seed test data on hosted GitHub Pages.
- [ ] Compare existing CSP, CSS, data keys, schema, account-client/config, ignored private files and permissions against baseline.
- [ ] Verify no real API key, invite, backup, environment or customer data in the diff.

## Live browser after merge (sample mode)

- [ ] Welcome and release footer show PR-016; guest/sample mode continues to work.
- [ ] My trip → All days: day with 1 activity shows singular, 0 or more than 1 shows plural; counts unchanged.
- [ ] Home, Today and My journeys summaries handle singular totals correctly.
- [ ] More options → Privacy & Security → Location & account protection: expand Connected services; sample is paused. No new network request or permissions when expanding. In a non-temporary guest workspace, it shows local tools only. All other connected services not connected.
- [ ] No buttons activate a provider from readiness panel. Existing discovery description says it is not connected. Existing curated and general recommendations remain usable.
- [ ] PR-015 check-in, direct disruption reasons, safe Plan B, priority count/privacy, explicit confirmation and cancellation remain.
- [ ] Existing travel planning, itinerary, saved places, manual named visits, history, feedback, memories, retrospective, My Priorities and navigation remain.
- [ ] Existing storage protection, no automatic guest recovery, sample exit, privacy controls and old backup keys preserved; test only disposable records.
- [ ] Test appearance/accessibility at 320, 390, 768 and desktop widths plus actual Android/iOS browsers. Check keyboard and expandable details.
- [ ] No application exceptions or unexpected network/CSP violations.
- [ ] Confirm no connected accounts or provider services were enabled incidentally.

## Separate future connected-pilot gate — NOT part of merge

- [ ] Owner explicitly approves provider, scope, licence/attribution, data retention and spending plan.
- [ ] Provision staging account and server; server-only secrets, exact HTTPS origin, TLS, restricted key, owner-scoped access and no public registrations by default.
- [ ] Test cross-user access isolation, login/recovery/delete, data minimisation, cancellation/timeouts, quota limits, stale/partial/invalid results, error handling and rollback with disposable test data.
- [ ] Enforce provider-side quota, durable or single-instance request limits, spend alerts/caps, monitoring and incident disable procedure; document remaining risks. No automatic bookings or payments.
- [ ] Re-run configuration check and verify in controlled staging. Do not enable until owner approves separate release and policy checks pass.
