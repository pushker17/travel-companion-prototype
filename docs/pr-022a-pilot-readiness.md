# PR-022A — Pilot readiness and product stabilisation
**Status: pilot preparation / candidate.** No participant recruitment, live deployment or physical device acceptance is implied.
Baseline: merged PR #60, main `36e6347b3ef6343a2cdea493f02fda14f1f14a3c`, 288/288 pre- and post-merge tests. Branch/release gate: new combined PR-022A/025A. Existing release marker remains PR-021D.5 because public app bytes are unchanged.

## Objective and scope
Validate the product that already exists. Do not add new screens, onboarding steps, remote feedback collection, analytics, accounts, mapping or communication permissions. Use the existing Pilot help & reports page (More > Improve this app > Report an issue / suggestion; or existing Help entry). Use the existing sample trip for practice. Default to synthetic trips; real personal data is optional and stays in the participant's saved workspace unless they independently choose to share a reviewed report.

PR-022A delivers this runbook, blank private observation template, regression protection for recovery, report preview/edit/cancel/privacy and an isolated regression for non-activation of PR-025A. PR-022B is the actual supervised pilot; no results are manufactured.

## Release entry gate (owner)
- [ ] Both GitHub workflows green; complete current QA total, zero failed, blocked and skipped. Confirm Pages serves the validated main version.
- [ ] Existing Android phone: open saved trip (do not clear storage or reimport), inspect itinerary, budget estimate, recorded payments, outstanding and genuine extra expense handling. Confirm Explore is discovery-only.
- [ ] Make a private protected export using Privacy & Security if needed; no automatic restore feature exists. Do not share it with pilot owner or put it in GitHub.
- [ ] On Android Chrome/PWA and iPhone Safari, prepare offline access online. Reopen in airplane mode, including after closing the app; confirm saved trip, Today, itinerary, budget and local help. Reconnect and verify unchanged data. New PDF extraction/maps/connected services may require internet. Test on a synthetic trip where changing records is required.
- [ ] Screen reader / touch / keyboard and narrow-width visual review: Home, Trip, Explore, Ask and More; controls reachable without horizontal scroll or clipped critical labels; check modal focus and return. Smartphone and desktop smoke; record OS/browser version, not unique device identifiers.
- [ ] User understands local storage and temporary/sample sessions; test recovery before a real trip. Do not clear site data or force a migration.
- [ ] Mappls mock stays loopback-only, public origin blank, account/cloud not activated. No third-party call, cost or live price reliance.

If any mandatory gate fails, stop invitation and remediate. Physical acceptance is not implied by automated tests.

## Cohort and method
10–20 consenting adult volunteers in India, balanced between family travel planners and solo travellers; varied Android/iPhone device classes and at least one person unfamiliar with the app. Participation voluntary; do not collect child data, addresses, phone numbers, booking references, payment details, screenshots of personal trips, login credentials or raw exports. Explain prototype limitations (no bookings, live routing assurances or rescue service). Ask them to use a synthetic test trip or their own voluntarily kept local data. Provide a private owner contact channel outside the app; nothing is sent automatically. Do not create a feedback inbox or analytics integration.

Run a 20–30 minute unassisted first session, then a second voluntary session within 7 days. Record completion without prompting, time, blockers, and optional qualitative observations. Offer help only after recording the unsuccessful attempt, and record it as assisted. Use random participant codes and coarse device/OS versions; avoid identifiable details.

| Task ID | User task | Observable success |
|---|---|---|
| P01 | Start guest, try sample, create a fictional two-day trip with preferences | Understand sample is temporary; saved trip not replaced accidentally |
| P02 | Add activities, choose area, explore place and add it to itinerary | Day plan correct; context preserved; navigate back |
| P03 | Import provided synthetic text PDF; review extracted dates, cost and category fields; confirm | Under 5 min target; no duplicate; uncertain fields reviewed |
| P04 | Inspect planned budget, enter payment against existing transport, add separate taxi expense | Outstanding reduces; extra adds estimate; no double count; compare amount clearly |
| P05 | Mark trip check and group meeting plan; use Ask / Plan B | Understand advice is local/curated and not execution/live routing |
| P06 | Prepare offline, close/reopen disconnected, view saved records, reconnect | No loss or cross-workspace leak; accurate offline/connected boundary |
| P07 | Locate and prepare a non-sensitive report, revise/cancel and optionally send reviewed text | No auto-send; discard/clear affects only unsent draft; choice respected |
| P08 | Complete review on fictional trip; open archive and personal priorities | No accidental archive deletion; user can understand reflections and preferences |
| P09 | Return within seven days without reminders beyond the agreed invitation | Observe return and ask whether they intend to use it again |

No real payment, real trip deletion or unsupported booking action is part of testing. Observe budget and existing scenarios without altering actual financial records.

## Feedback and triage
Use existing review-before-sharing report. Example: title “Unable to find my day plan”; details “On Android Chrome I selected My trip, then ...”; expected result; coarse OS/device and release only. User explicitly chooses copy/share/download. Report is not automatically scrubbed: manually redact private details. Report handling is private; never upload reports to the public source tree or GitHub issue with identifying information. Do not solicit sensitive data. Owner receives only agreed information; restrict access; propose deleting raw pilot reports and participant code links within 30 days after pilot analysis, or earlier on withdrawal. Keep aggregate anonymous counts and agreed non-identifying defect reproduction cases. If sensitive data arrives, restrict access and delete/redact promptly; acknowledge security/privacy incidents privately.

Severity: P0 security/data loss, privacy breach or serious misleading safety claim — pause pilot and fix before restarting. P1 task prevents trip creation/recovery/offline or wrong actual budget — block next release pending fix. P2 meaningful friction — prioritise observed frequency/impact. P3 polish or unvalidated enhancement — backlog. Validate changes against main, use manual upload and all CI gates. No speculative additional UI.

## Measurement (targets are not outcomes)
Compute unassisted completed / all consenting participants who attempted the task (include incomplete attempts; report people who declined/skipped separately); time from start to reviewed import, note assisted attempts separately. Report numerators/denominators; 10–20 is a directional pilot, not population evidence.
- ≥80% unassisted trip creation; reviewed usable synthetic text PDF under 5 min (record median and count meeting goal).
- ≥70% report suggestions helpful, ≥60% return within 7 days, ≥70% say they would use again; denominator and non-response separately.
- Zero test-record loss, confirmed privacy breach or critical security defects. No silent duplicate costs or incorrect outstanding balance in tasks attempted.
- Record top three frictions and top three useful features; compare family and solo participants descriptively; no small-cohort identity disclosure.

The adjacent blank CSV is a template only. Copy OUTSIDE the repository to private storage before use. Record one row per task attempt, at most coarse device category/version; separate optional usefulness/intent answers; no names or identifiers. Do not commit completed observations.

## Exit gate
PR-022A ends when documentation, automated gates and actual physical validation are reviewed. PR-022B ends after consenting pilot results and severity triage, with zero open P0/P1 and owner decision. This does not authorize Mappls live activation or PR-025B native integration.
