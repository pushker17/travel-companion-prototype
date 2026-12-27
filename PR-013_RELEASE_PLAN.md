# PR-013 Release plan

Purpose: make the app useful during travel, not only while planning.

| ID | Delivered change | Acceptance |
| --- | --- | --- |
| TC-013-01 | Compact Home Today entry | Only for active trip; blank guest and other trip stages unchanged |
| TC-013-02 | Read-only schedule/time/progress | Correct device-local dates, latest clock on manual refresh, no assumption of actual completion |
| TC-013-03 | Attention and concise plan | Unknown times, elapsed starts, prior days, unassigned plans, unresolved current-trip issues; bounded items and full-day navigation |
| TC-013-04 | DNA preparation + guides | Explicit preferences guide prompts; facts and facility status not invented |
| TC-013-05 | Today-aware Plan B | Correct current day on entry, no elapsed suggestions, no automatic updates, stale proposal rejected |
| TC-013-06 | Security and regression | Original data model and CSP, guest isolation, escaping, rollback and earlier smoke suites; CI identity unchanged |

Dependency: existing PR-012/012A baseline and configured branch protection. Package uses prior baseline code, not a fresh pull of main; check independent work in branch diff.

Release gate: all local smoke suites, GitHub required smoke check, successful Pages deploy, practical mobile and desktop acceptance, test fresh guest and explicit recovery. Do not clear storage to refresh. Use synthetic trip or sample for destructive tests. Revert PR as one coherent change if serious issue; never clear user data or restore older schema by running old migrations (there are none).

Deferred: verified door-to-door travel time, wearable/device notifications, live location, traffic and weather, backend real-time sync and external sources. Consider these only after pilot feedback, provider choices, privacy consent and cost/security review.
