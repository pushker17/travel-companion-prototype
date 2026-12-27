# PR-013A scope and release gate

| ID | Feature | Acceptance |
| --- | --- | --- |
| TC-013A-01 | Why this? explanation | Existing cards remain; collapsed panel explains reason, time estimate, preferences and unknowns |
| TC-013A-02 | Explicit positive/negative choice | More/less, place/category, trip/future, visible confirmation, no direct itinerary change or automatic learning |
| TC-013A-03 | Apply preference to decision logic | Trip overrides future; exact place within scope; less auto-excluded, more boosted, manual browse retained; hard limits and verified context unchanged |
| TC-013A-04 | Review completed experiences | Bounded category prompts without assumed enjoyment; archive only with consent; no new records until approved |
| TC-013A-05 | Management and data lifecycle | Change direction, pause, approve, remove, structured-only reset and legacy privacy erase |
| TC-013A-06 | Regression and security | Guest/source isolation, stale rejection, rollback, existing key/schema, no net request or permission, 18 smoke suites, account transport simulation |
| TC-013A-07 | Deployment | Baseline commit diff review, green compulsory GitHub smoke, Pages release marker, actual browser and pilot acceptance |

Scope deliberately excludes automatic inference, passive choice telemetry, crowd prediction, live traffic and AI providers. Future PR-014 expanded destination catalogue; PR-014A offline; PR-014B budget; PR-015 group travel remain planned.

The GitHub Pages generated upload-artifact warning is outside our app's own required smoke workflow. Do not replace its deployment configuration as part of this feature. 
