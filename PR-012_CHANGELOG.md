# PR-012 changelog
## New
- Context-aware Plan B screen via existing My trip and Ask Companion, no extra top-level tab.
- Scenarios for weather, closure, delay, comfort, budget and access, plus general change.
- Compare conditional replacement, move, addition and leave-free-time options; explicit confirmation and stale-preview guards.
- Across-trip recommendation diversity by unique titles/guide identities, category-variety preference and short flexible generic ideas matching selected interests when explicit time bounds leave catalogue slots empty.
- Planner reports open slots and preserves existing activities; no automatic changes to bookings.
- Regression suites and merge/security/roadmap/testing documentation.

## Intentional behavior change
Generation now checks estimated interval/gap conflicts even without DNA and avoids repeated suggestions; it may add fewer than the old fixed number. The PR-005 smoke assertion now verifies the safer count, preserved original records and no repeated guide/title. PR-011 browser expectation updated for distinct suggestions.

## Retained
Existing shell, themes, day selector, destination guide, history/consent, sample/temporary/guest recovery, review and feedback validation, pilot reports, navigation, account services, CSP, CI and storage key. No new backend.
## Limits
No live route, destination availability, prices, accessibility or weather. The rule engine estimates only. Physical device/real browser validation pending deployment.
