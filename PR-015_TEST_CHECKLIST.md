# PR-015 candidate and post-merge QA

## Automated evidence
- [x] 11/11 existing replaced paths match main at PR #42 before changes.
- [x] 34/34 smoke suites pass, including all previous UI/travel/priorities/security tests plus PR-015.
- [x] Dedicated PR-015 tests pass in three time zones; JS/MJS syntax checks pass.
- [x] Tests verify explicit trip lifecycle, unresolved/partially resolved current-trip issues, no notes in summaries, typed actions, time-aware Plan B, opt-in overlap, half-open interval, changed preview rejection, declined confirmation, failed persistence and preserved records.
- [x] CSP, account and server config, existing schema and storage keys, CI, dependency set unchanged.
- [ ] Real-browser local acceptance: Chromium binary missing. Script provided for any environment that has Playwright and Chromium.
- [ ] Live post-merge acceptance and real-device mobile validation (including remaining UX01–06 check).

## Run locally
From repository root:
```sh
for f in tests/*smoke-test.js; do node "$f" || exit 1; done
node tests/pr015-smoke-test.js
```
If Playwright and Chromium are available, serve local candidate in another terminal: `python -m http.server 8765 --bind 127.0.0.1`. Run `node tests/pr015-browser-test.js` (optional `CHROMIUM_PATH`). The script uses synthetic local records only and rejects production URLs.

## Manual browser and deployment verification
- Confirm release banner, classic UI, desktop and mobile menu, existing paths and controls. No real personal records in a test session. Check widths 320/390/768/1280, dark theme, large text, keyboard focus, reduced motion and horizontal overflow.
- Home and Ask: no trip, before/during/after, completed/cancelled/postponed. Verify next action and issue counts scoped to current trip. No personal title or private issue note in new summary; existing issue history remains available.
- Today: during a sample trip, expand disruption shortcuts; choose delay, closure, weather, comfort, access and cost. Verify chosen reason, correct activity or open slot, no elapsed device-clock slot and no automatic save. Personal-only agenda hides this travel panel; no-trip priority mode still works.
- Plan B: compare options; verify reasons and advisory overlap for opted-in timed commitment only, not opted-out, archived, completed or untimed. Original deadline and recurrence stay unchanged. Reject cancel, edit priority when appropriate, stale preview, recovery/rollover. Confirm an option explicitly and ensure only intended itinerary change persists.
- Existing itinerary, saved places, guide, Explore filters, learning consent, quick and guided review, current/archived trips, recurring priorities, snooze, dismiss/restore, backups and recovery.
- Verify exact changed-file diff, CI green, no injected markup or unexpected network; do not enable online services in this release. Never change authentication or clear browser records for testing.
