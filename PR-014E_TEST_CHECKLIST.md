# PR-014E release acceptance checklist

Baseline PR-014D.1 commit b788e560c14400783dadd56e4b39a4690ff55f1c (PR #36).
Run against a synthetic guest trip or disposable test account, not real user records.

## Automated evidence
- PASS — 28/28 Node smoke suites on Node v24.24.0, zero failed. Includes all prior functional, navigation, data, privacy and security suites; PR-014E tests new locality grouping, selection/confirmation, time windows, DNA daily/visit/gap constraints, unchanged fixed records, no-churn, invalid/duplicate IDs, unknown/stale locality, escaping, stale comparison, guest conflicts, rollback, recovery and temporary isolation. PR-010 adds actual optimiser preview/apply in a mocked account workspace, no network/upload until explicit Save to account. Mocked account tests do not establish live RLS.
- PASS — JS and MJS syntax checks. Structural comparison confirms no changes to existing CSS, auth/configuration, discovery broker or CI.
- PENDING — real-browser test: launch attempted but executable /usr/lib/chromium/chromium is absent. No browser-pass or production-pass claim.

From repository root:
```sh
for suite in tests/*smoke-test.js; do node "$suite" || exit 1; done
python3 -m http.server 8765 --bind 127.0.0.1
# In another terminal with working Playwright/Chromium:
node tests/pr014e-browser-test.js
# Optionally set CHROMIUM_PATH to an installed executable.
```
Run relevant existing browser suites in their documented configurations.

## Browser and device acceptance before merge
- [ ] Check existing teal UI and navigation: Home/Today, My Trip, All days, Trip settings, Explore, Plan B, Ask Companion, review, memories and Privacy. All days remains summary-only until Optimise itinerary is tapped; no horizontal overflow on small phone/desktop widths (320, 390, 768, 1440 px).
- [ ] Create a synthetic trip on two future dates. Add four named visits with two different locality labels mixed across days (e.g. Baner and Viman Nagar). Add a fixed booking/appointment as an ordinary planned activity; leave it unchecked. Set Travel DNA gap and time limits.
- [ ] Open My Trip → All days → Optimise itinerary. No automatic selection. Choose only four flexible visits. Compare and confirm before/after date/time, known locality count, gap and daily load. Verify localities aren't called nearby or treated as live route data. Check unavailable, unknown, unsupported and stale locality handling.
- [ ] Cancel or dismiss confirmation; no travel record write. Change window/selection or navigate after preview; previous preview cannot be applied. Re-open and compare. Apply only after explicit confirmation and verify only reviewed flexible date/time fields changed, fixed times and all names/statuses/feedback preserved.
- [ ] Try overlapping fixed items, unknown timing, short window, excessive daily load, no selected rows and already-grouped plan; no unsafe or partial change. Completed, skipped, postponed, reviewed, today and past rows cannot be selected. Verify Plan B and manual editing unaffected.
- [ ] Reopen/recover older guest data, archive/reopen histories, review individual completed named visits and existing learned preferences. Verify no migration, field loss or duplicate activity. Keep saved data; do not clear storage.
- [ ] Test storage failure, competing tab and sample/temporary workspace. For a configured test account, check explicit Save to account, conflict handling and two-user isolation; no auto-upload. Use synthetic data only.
- [ ] Verify no unexpected network, CSP or page errors, and no privileged keys. Check unconfigured `connect-src 'none'` and empty discovery-origin; no activation of live Google services.
- [ ] CI passes before merging. After deployment verify footer PR-014E and actual mobile/browser behaviour. Record any manual test failures and fix before acceptance.

Release boundary: offline locality grouping and estimated timing only; no real travel times, booking changes, prices, maps or availability claims.
