# PR-P03 — Travel-Aware Priorities

**Release candidate:** 28 December 2026  
**Baseline:** merged PR-P02, main commit `eb452f822dcd2cbdedaefa03ab9444d43c4e904d` (PR #39)  
**Suggested branch:** `pr-p03-travel-aware-priorities`  
**Roadmap:** Intelligent Companion v0.8, My Priorities MVP / Context

## Purpose and scope

Connect the user's own responsibilities to their current saved travel plan, without taking responsibility for payments, appointments, bookings, or other actions.

A compact, collapsed **Priorities around this trip** review appears in My trip (including trip settings) and My Priorities when the user has opted in at least one non-archived priority. The existing Home, Today dashboard, navigation, trip planner, and existing styles are unchanged. With no opted-in active priorities, the trip has no new panel; My Priorities offers a short opt-in hint. With invalid or missing current trip dates, the review explains how to set dates. It stays hidden in signed-in workspaces and during saved-data recovery failure.

The user can expand the review and its three sections:

| Group | Meaning | Example: trip 3–10 January 2027 |
| --- | --- | --- |
| Before trip | Seven days before departure, plus the earliest older unresolved date for an eligible priority | 2 Jan: check a family responsibility |
| During trip | From departure through return date, inclusive | 5 Jan: bill due; 7 Jan: family commitment |
| After trip | Seven days after return | 12 Jan: review a bill after returning |

Each group shows the number of matching unfinished scheduled occurrences (not number of distinct priorities). A repeated priority is grouped into one card per phase, listing all matching dates. Cards show title, category, importance, frequency, due time (if entered), reason, and a general user-controlled suggestion. The original due date remains visible even if the reminder is snoozed. If the user has entered a specific priority time and it lies inside a valid same-day planned activity interval, the review shows **Possible time overlap**. This is a planning cue, not a confirmed conflict or a request to change either schedule.

### Behavior decisions

- Scope is the current trip with valid saved start/end dates (1–31 calendar days). No automatic comparison against archived or cancelled/postponed/completed trips. Reopen a journey through the existing workflow if desired. Date comparisons are civil calendar dates; the seven-day margin may be shorter at calendar limits.
- Only explicit `travelRelevant: true`, non-archived priorities in the active local workspace are eligible. Completed one-time entries, completed recurrence dates and exhausted schedules are excluded. New priorities remain opt-out by default.
- All six PR-P02 recurrence frequencies are supported. Month-end, quarterly, yearly and leap-day anchors remain exactly as in P02. The earliest unfinished date is actionable only through My Priorities; later dates are clearly marked as projections. The review includes the earliest unresolved date if it precedes the seven-day look-back, not a list of every missed historical repeat.
- Snooze is still reminder metadata for the earliest unfinished occurrence. It does not alter the original deadline's group. The snoozed date/time and its before/during/after relationship to the trip are shown alongside that original deadline. Future repeats are unchanged.
- Overlap detection uses saved activities whose status is Planned, with a valid same-day start and duration. The priority's entered local time is compared to the interval start-inclusive, end-exclusive. No assumed priority duration, route times, time-zone conversion, or availability check; untimed priorities and invalid activity windows are not treated as confirmed conflicts.
- Changing saved trip dates, completing/archiving/editing a priority, or opting out is reflected on the next view render. No stored copy of the comparison or derived reminder records. Unsaved trip form fields do not change the display; it is labelled as based on **saved** dates. Open priority edit forms hide the comparison to keep the editor uncluttered.
- At most 31 trip days plus 14 surrounding days are considered. Lookup jumps directly to the occurrence index in the review window, with at most 45 candidate dates plus one older unfinished date per priority. The existing bounds of 200 priorities, history limits and storage limits remain.

PR-P03 does not add notifications, alerts outside the app, payment/booking integrations, actual family or medical arrangements, automatic rescheduling, account syncing, or background jobs. PR-P04 remains the Today/in-app reminder integration. Keep essential reminders separately.

## Data, compatibility and security

This is a **read-only projection** of existing PR-P02 data. No new persisted field, storage key, schema version, migration, network request, third-party dependency, permission, or token. Viewing the review does not write travel/priority records.

Existing trip dates, activities, archives, placed visits, retrospective, preferences, priorities, completion history and snooze are preserved. Only explicit existing edit/save controls can change records. P03 does not add new mutating actions; buttons use the existing validated navigation dispatcher. Existing priority validation, account staging/upload rejection, opt-in default, guest recovery, conflict/rollback logic, local backups, category deletion and whole-workspace deletion remain intact.

Guest priority data remains device-local. Signed-in workspaces cannot display P03 projections; guest travel copy excludes priorities and history. Temporary/sample sessions remain memory-only and isolated. The projection deliberately does not include priority notes, activity titles, account information, live location or private family/financial details. User titles are escaped through the existing view safety system. Local storage is not an encrypted vault; use generic titles only.

No changes to CSS, account runtime or configuration, server/broker, CSP, security parser, workflow permissions or external integrations. Index changes are the five local version/cache tags only.

## Merge instructions

1. Confirm main still points to the baseline above. If newer changes exist, review/rebase before applying the package.
2. Make a protected backup of your real app data via Privacy & Security and keep it private.
3. Create branch `pr-p03-travel-aware-priorities` from main.
4. Extract this ZIP and upload only the 15 listed files to their corresponding repository paths. Do not upload the ZIP or remove unrelated files. See `PR-P03_CHANGED_FILES.txt`.
5. Open a pull request against main, wait for **Travel Companion regression checks**, and review the diff. Run the browser/manual checklist on synthetic records before merging.
6. After GitHub Pages deploys, refresh the live app and check the footer **Pilot release PR-P03**. Recover your usual local records explicitly if needed; do not clear browser storage.

Local automated checks:

```sh
node --check js/app.js
for suite in tests/*smoke-test.js; do node "$suite" || exit 1; done
# Optional browser acceptance (Playwright + Chromium installed):
# python3 -m http.server 8765
# BASE_URL=http://127.0.0.1:8765/ node tests/prp03-browser-test.js
```

The package does not commit or deploy anything to GitHub.

## Rollback

PR-P03 adds no stored fields, so a reviewed source rollback to **PR-P02** retains compatibility with the same priority data. Keep an up-to-date protected backup; do not clear browser storage. The earlier restriction still applies: directly reverting to PR-P01 after PR-P02 occurrence data was saved may trigger that older validator's protected recovery mode.

## Validation

- All 31 Node smoke suites passed (30 previous plus P03), along with JavaScript/MJS syntax checks.
- All 10 replaced paths match the verified GitHub baseline. All other existing files are preserved in the overlay.
- New tests cover inclusive trip and margin edges, all recurrence frequencies, old backlog, year/month/leap limits, a 200-priority/31-day bounded review, opt-out, archive, completion exclusion, snoozed dates, safe overlap comparisons, saved trip date changes, no persisted projection, safe rendering and temporary/sample recovery.
- P03 suite passed in Asia/Kolkata, America/New_York and Pacific/Auckland.
- Existing account simulation verifies opted-in titles and history stay local even if an unexpected priority field is injected into an account workspace; existing network and account stage/save guards remain.
- Existing security regression checks and generated markup structural/escaped-text checks passed. Prior browser suite was adjusted to select the original priority heading rather than similarly named projection text.
- P03 browser test included, but the local Chromium executable was unavailable; browser/device acceptance and live deployment verification remain pending. Simulated account checks are not real cloud authentication or penetration testing.
