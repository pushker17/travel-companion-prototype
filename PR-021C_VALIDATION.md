# PR-021C validation — 30 December 2026

## Local execution
| Stage | Passed | Failed | Blocked |
|---|---:|---:|---:|
| Static | 16 | 0 | 0 |
| Existing smoke | 40 | 0 | 0 |
| VM integration | 91 | 0 | 0 |
| Browser | 0 | 0 | 50 |
| Total | 147 | 0 | 50 |

Browser-required execution returned an unsuccessful overall status because the Chromium binary is unavailable in this workspace. This is not successful release QA. All 189 PR-021B cases remain, with five new VM tests (INT-087–091) and three new browser tests (E2E-048–050), total 197. Existing browser scenarios affected by the new disclosures were updated to exercise the appropriate user interactions. E2E-038 now synchronizes with the native details toggle and waits for readiness status and enabled control, reducing a potential race. It has not been re-executed locally.

## Post-CI physical acceptance on a disposable trip
- Home and Today: primary cue and next chronological activity accessible without scrolling on 412 x 839 target; expand other reminders; confirm paused/disabled/snoozed cues remain excluded; confirm actions route correctly.
- Trip setup: new guest has manual and PDF path at top; try canceling an import and validate date errors, save a valid manual itinerary, reload and verify data.
- Budget: verify one top-level summary; expand calculation and category/day/reconciliation. Check recorded spending, refund, reserve, known/unknown forecasts, actual entries, and review against known values. Do not count quotes as spend.
- Existing features: confirm Help, Explore, My Priorities, retrospective, guest isolation, saved records, back navigation; no horizontal scroll at 320/390/412/768/1280 widths and no theme regression.
- Android Chrome: install/reopen, offline preparation, airplane-mode Home/Today/My Trip, safe disposable offline edit, reconnect and verify persistence; verify removal and reconnect PDF. Test iPhone Safari independently.
- Check Pages asset versions and offline pack after merge, never clear trip storage.

Previous PR-021B verification is separate evidence: 189/189 on rerun after an intermittent E2E-038 failure. PR-021C has not passed browser, physical or deployment gates.
