# PR-P02 — My Priorities: Recurrence & Completion

**Release candidate:** 28 December 2026  
**Baseline:** merged PR-P01, main commit `c292ba785437387fba0e62fb7783a3cdd543a872` (PR #38)  
**Suggested branch:** `pr-p02-priority-recurrence-completion`  
**Roadmap:** Intelligent Companion v0.8, My Priorities MVP

## Scope

My Priorities remains a lightweight, optional list of responsibilities. This release activates the repeat choices already saved in PR-P01, without redesigning the travel application.

- One-time, daily, weekly, monthly, quarterly and yearly schedules.
- Earliest unfinished occurrence, with Upcoming, Due today, Overdue, Snoozed or Completed status.
- Explicit Mark complete action and per-priority completion history; one-time entries do not repeat.
- Snooze an individual occurrence to a later local date and time; clear snooze when desired. The original anchor and future cadence do not change.
- The existing add, edit, archive, restore and delete controls remain. Completed one-time items stay available until archived or deleted.
- Existing priority metadata, category, importance, notes and opt-in travel relevance are preserved.
- Existing Home, Explore, planner, Today, Ask, review, travel preferences, journeys, appearance and account controls are not redesigned.

Example: a monthly priority starting 31 January has scheduled occurrences on 28/29 February, 31 March and 30 April. Completing February or snoozing it does not alter March's scheduled date.

## Calendar and explicit user decisions

- Original entered due date is the calendar anchor. Day/week arithmetic advances civil calendar dates, not 24-hour elapsed durations in the device's time zone. Month/quarter/year calculations clamp to the final valid day of the target month and return to the original anchor day where valid. Leap-day yearly recurrence returns to 29 February in leap years.
- Date/time fields remain local wall-clock values; changing time zone does not move the entered dates or times. A completion stores an ISO UTC timestamp and displays it in the device's local time zone. There are no background timers; statuses are evaluated when the My Priorities view renders. If a local wall-clock time is skipped by a daylight-saving transition, it becomes overdue once the device clock passes it.
- The earliest outstanding date is shown even if multiple occurrences are overdue. Complete them individually; past obligations are not skipped or marked done automatically. Early completion is allowed. Repeated actions targeting the same completed occurrence are rejected.
- Snooze must be later than the current local minute and the original scheduled time (midnight for an untimed date). It may extend past future scheduled dates, but does not skip them or modify their dates. When an untimed occurrence is not snoozed, it is due through the end of its scheduled date.
- Editing the title/notes/category/importance/travel relevance preserves history and snooze. Editing the date, time or recurrence clears pending snooze but keeps past completions. A date already completed for the same priority is not offered again, even after a schedule edit. To intentionally start a separate commitment on the same date, create a different priority.
- Archive pauses actions without discarding history or snooze; restore makes the same schedule available again. Delete requires confirmation and removes that priority, its history and its snooze. Privacy & Security still allows separate priority deletion and whole-workspace deletion.
- The existing 200-priority cap remains. Each priority retains up to 1,000 completion entries. At that cap, further completions for that priority are blocked with an explanation (no silent history pruning). Create a new priority for future commitments. The existing full-workspace size and structural limits still apply.

No background/push notifications, calendar synchronization, payment processing, booking, healthcare monitoring, external search or autonomous tasks. Travel relevance is still an explicit opt-in; trip-aware responsibility checks belong to PR-P03 and in-app reminder integration to PR-P04. Set essential reminders independently.

## Compatibility, data and security

The same `travelCompanion.pr004.v1` localStorage key and schemaVersion 1 are retained. PR-P01 priority records (and pre-P01 workspaces without priorities) remain valid without migration or a write on view.

Each priority retains the original required fields. An optional `occurrences` object is written on completion/snooze:

```json
{
  "completed": [
    {"dueDate":"2024-01-31","dueTime":"09:30","completedAt":"2024-01-31T10:00:00.000Z"}
  ],
  "snooze": {"dueDate":"2024-02-29","date":"2027-01-05","time":"09:00"}
}
```

`snooze` is null when inactive. All occurrence data is bounded and validated, completion dates are unique per priority, malformed persisted records fail closed without overwriting the original bytes. Completion/snooze/clear use the existing atomic mutation, validation, stale-tab and quota rollback protections. No new storage keys or eager migration. Guest backup/export includes nested completion history and snooze. Existing encrypted/plain export remains unchanged; there is no new backup import mechanism.

Priorities and their occurrence history stay device-local. Existing signed-in account stage/save guards reject any priorities field; explicit guest travel copy removes it and leaves the guest record untouched. Demo/sample and temporary workspaces remain memory-only. No real-account service was activated or tested. Local guest storage is not an encrypted vault: use generic titles and avoid private health, bank, credential or family information.

The CSS, account runtime/configuration, provider/broker/server files, allowlisted view parser, CSP, CI and permissions are unchanged. No new libraries, external requests, tokens, secret keys or notification permissions. The index changes are five local cache tags only.

## Package and merge

1. Confirm main remains at the baseline above. If another PR is merged first, review/rebase before applying these files.
2. Take a protected backup of existing app data using Privacy & Security. Keep it private.
3. Create branch `pr-p02-priority-recurrence-completion` from main.
4. Extract the ZIP. Upload only the 14 listed changed/new files to their matching repository locations; do not upload the ZIP itself and do not delete other files. See `PR-P02_CHANGED_FILES.txt`.
5. Open a pull request against main and wait for **Travel Companion regression checks**. Review the file list and run the checklist with synthetic data, ideally a local or staging copy. Merge only after acceptance.
6. After GitHub Pages deploys, refresh the live application. Footer should show **Pilot release PR-P02**. Recover saved guest records explicitly if needed; do not clear browser storage.

To run locally:

```sh
node --check js/app.js
for suite in tests/*smoke-test.js; do node "$suite" || exit 1; done
# Optional: with Playwright and a compatible Chromium installed:
# python3 -m http.server 8765
# BASE_URL=http://127.0.0.1:8765/ node tests/prp02-browser-test.js
```

The package does not commit or deploy anything to GitHub.

## Rollback (important)

The PR-P02 reader can read P01 records, but PR-P01's older strict validator rejects the new optional nested `occurrences` field. Once P02 occurrence data is saved, directly reverting all the way to P01 may put that workspace into protected recovery mode; the bytes remain intact, but it may not open. **Do not clear browser storage, delete priorities, or overwrite a backup to resolve this.** Keep the protected backup; prefer a reviewed forward fix or a rollback that retains the P02-compatible reader, then revalidate. Source rollback is not a data restore.

## Local candidate verification

- All 30 Node smoke suites passed (29 previous plus P02). Syntax checks passed.
- P02 suite also passed with Asia/Kolkata, America/New_York and Pacific/Auckland time zones.
- Existing P01 and travel regressions, synthetic account copy/save isolation, CSP and secret scan passed; previous release/cache expectations updated. No security assertion removed; the pilot no-network/no-storage check now explicitly covers both pilot and priority blocks.
- Generated form, list and edit markup parsed against the existing allowed tags/attributes, with hostile text escaping and unique IDs checked.
- Browser acceptance test is included. It could not run because the execution environment had no Chromium executable. Actual responsive rendering, browser interaction and post-deployment checks remain pending. Simulated account tests are not live authentication or a penetration test.
