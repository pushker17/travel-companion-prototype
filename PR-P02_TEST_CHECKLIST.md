# PR-P02 — Acceptance & regression checklist

Run on a local/staging candidate with synthetic records before merge; validate the live deployment again afterwards. Never clear real browser storage or delete real priorities for testing.

## Candidate checks (automated results)

- [x] Exact GitHub main baseline matched on all nine replaced files.
- [x] All 30 Node smoke test suites passed.
- [x] JavaScript/MJS syntax checks passed.
- [x] P02 civil-calendar/status tests passed in Asia/Kolkata, America/New_York and Pacific/Auckland.
- [x] Generated priority form/list/edit markup passed structural allowlist, unique ID and escaped text checks.
- [x] Account simulation: guest priority and occurrence history not copied/transmitted; guest saved record preserved.
- [x] Default CSP, no new network/storage calls in priority module, no high-confidence secrets, existing CI/security policies retained.
- [ ] Real-browser suite (blocked locally by missing Chromium; not a pass).
- [ ] Physical Android/iOS and actual live deployment acceptance.

## Browser/manual acceptance

1. Recover a synthetic PR-P01 workspace with an existing trip, saved places, reviews, approved preferences, existing active and archived priorities; confirm no records disappear and viewing alone does not save or migrate.
2. Open My Priorities. Confirm existing card/More navigation, form, category labels, importance and travel opt-in look familiar; existing repeat choices work.
3. Add a one-time generic commitment; mark complete once. Confirm Completed, history entry and no next date. Archive and restore; verify history remains. Confirm deletion removes only the chosen entry.
4. Add monthly priority with 31 January 2024 anchor. Complete twice: next dates should be 29 February 2024 and 31 March 2024. Confirm original anchor unchanged. Test 31 January 2023→28 February→31 March, quarterly 31 January→30 April→31 July and yearly 29 February 2024→28 February 2025→29 February 2028.
5. Add daily and weekly priorities. Confirm next calendar day/week after completion, even across a DST transition. Check date-only priority remains due through the local date; timed priority becomes overdue after its time; future ones Upcoming.
6. Snooze an overdue occurrence to a later date/time; check Snoozed status, same original due date and repeat. Verify an invalid/past snooze is blocked. Clear snooze and confirm original status. Complete a snoozed occurrence and verify the next occurrence is not snoozed.
7. Edit only the notes/title; history and snooze preserved. Edit the due date/time/repeat; history preserved, snooze cleared. Verify existing completed dates do not reappear on edited schedules.
8. Archive/restore; check archived entries cannot be marked done or snoozed. Confirm status and sorted pending occurrences are correct; completed or exhausted schedules appear later.
9. Reload and explicitly recover guest. Confirm occurrence data and existing travel records are present. Choose blank guest/temporary/sample mode and verify saved priorities are not exposed and scratch mutations do not overwrite them.
10. In Privacy & Security export a synthetic backup and inspect priority occurrence history. Test selective priority deletion only on the synthetic workspace; verify travel data remains. Check logout/account mode does not expose guest priorities. Use only a separate test account, if configured.
11. Confirm legacy travel features: Home; create/reopen trip; itinerary generation and explicit review/apply; locality discovery; hotel or named restaurant/activities; Plan B; Today; Ask Companion; saved places; retrospective; travel learning; journey archive; appearance settings; entry and back navigation.
12. Test widths 320, 390, 768 and 1440 px: no horizontal overflow, usable date/time fields and buttons, no clipping, and no CSP or browser runtime errors. Try a synthetically malicious title/notes; display as plain text only. No new unexpected outbound requests.
13. Verify the live footer is PR-P02 after deployment. Recover existing real data only read-only for verification; do not use real data for destructive tests.

## Recovery

PR-P01 is backward-incompatible with the new nested history field. Keep protected backups and use a reviewed compatibility-preserving fix if rollback is required. Do not clear the old workspace to make the prior code open. See the README.
