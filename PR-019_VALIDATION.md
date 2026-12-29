# PR-019 validation — 29 December 2026

**Result: PASS — 166/166 automated checks, 0 failures, 0 blocked, 0 skipped.**

Baseline: deployed PR-018C (#48), main commit `6fc16b1a6bad9a5c22dae254860b0d5db2ca56b6` in pushker17/travel-companion-prototype. The local baseline's 141 files were checked against their GitHub tree blob IDs. The package contains only the changed files, not the full repository.

## Executed quality gate

Command: `node tools/run-qa.mjs --browser=required` with local Chromium and Playwright available.
Environment: Node.js 24.24.0, Playwright 1.57, Chromium 143.0.7499.0; isolated localhost and synthetic records. Completed 2026-12-29T05:01:06.528Z UTC (duration 102.7s).

| Stage | Passed | Failed | Blocked | Skipped |
| --- | ---: | ---: | ---: | ---: |
| Static | 13 | 0 | 0 | 0 |
| Existing smoke | 39 | 0 | 0 | 0 |
| Integration (VM) | 77 | 0 | 0 | 0 |
| Real browser | 37 | 0 | 0 | 0 |
| **Total** | **166** | **0** | **0** | **0** |

All 148 pre-PR-019 checks run and pass; 18 new checks run and pass. The new integration and real-browser journeys are:

- **INT-066 — PASS:** Legacy and malformed consent default off; no cue before recovery
- **INT-067 — PASS:** Explicit opt-in and category changes persist only UI settings; ordinary stale UI saves preserve revocation
- **INT-068 — PASS:** Due and overdue counts respect dismissal, snooze, completion and archive; no private content
- **INT-069 — PASS:** Seven-day boundaries, invalid ranges and explicit lifecycle prevent misleading trip cues
- **INT-070 — PASS:** Recorded overspend, estimate overrun, reserve and unknown costs remain distinct
- **INT-071 — PASS:** Only applicable phases and stale destination checks are counted; no preparation task marked done
- **INT-072 — PASS:** Hide cues for today, restore, refresh at date rollover; Today filters respected
- **INT-073 — PASS:** Sample and temporary opt-ins never modify real data or real cue preferences
- **INT-074 — PASS:** Quota, malformed preference metadata, stale records and forged edits fail closed
- **INT-075 — PASS:** Account, corrupt data, and unavailable workspace do not produce cues
- **INT-076 — PASS:** Future opted-in entered-time overlap is surfaced; non-opted-in, snoozed and dismissed occurrences are not
- **INT-077 — PASS:** Forged or unavailable cue actions cannot navigate to an unselected category or modify records
- **E2E-032 — PASS:** Default off, enable, persist across reload, cross-tab opt-out preserves existing records
- **E2E-033 — PASS:** Four bounded categories, filters, no overflow and navigation through existing screens
- **E2E-034 — PASS:** Category controls and session pause/restore do not complete or reschedule commitments
- **E2E-035 — PASS:** Existing guest consent and records never transfer into sample; sample consent never overwrites real metadata
- **E2E-036 — PASS:** Failed UI metadata write leaves trip unchanged and cues off; recover on explicit retry
- **E2E-037 — PASS:** External record change removes stale cues without overwriting newer saved records

## Preservation and scope checks

- The application shell, theme and styles are unchanged other than the index script cache version. Existing navigation and release tests pass; responsive Chromium checks at 320, 390, 768 and 1280 px pass. Mobile-width and desktop visual inspection performed using synthetic records.
- Existing itinerary, PDF import, manual trip planning, budget ledger, readiness, priorities, archive/review, sample recovery and deletion guards remain covered by the previous test suite. Existing negative tests include malformed data, duplicate/reversed dates, invalid amounts, storage failure, corrupt and oversized PDF documents, unsafe user text and stale writes.
- Primary record key/schema unchanged; the new persistent fields are five opt-in/category booleans in the existing UI preference key, not new primary data or a migration. New tests verify underlying record bytes remain unchanged by cue interactions.
- Existing CSP is identical; existing account/broker config, PDF parser/vendor, CSS and workflows unchanged. No new dependency or endpoint. Existing browser CSP and security smoke tests passed. Local user-entered records remain local; no monitoring or automatic actions added.
- Initial app.js delta: +13,726 bytes uncompressed, +4,146 bytes gzip (measured with Python gzip). No additional runtime assets.
- No changes made to main or the production site. All tests used a disposable test workspace, not the user's stored data.

## Known boundaries and post-deployment gates

- Cues only evaluate while the app is open or foregrounded/refreshed. No push, emails, SMS, background service, device notification permissions, or destination time-zone tracking. Account-mode cues are deliberately disabled; sample/temporary opt-in is isolated and memory-only.
- Desktop Chromium and simulated mobile-width browser checks do not certify physical Android/iOS, Safari, assistive technology, or severe performance conditions. A full security audit is not implied by passing automated tests.
- Run both existing GitHub workflows on the proposed branch before merge and validate the actual GitHub Pages deployment afterward. Physical-device and accessibility checks are still recommended. No production storage was modified by development/testing.

The separate test-results CSV contains all 166 measured test outcomes and timings.
