# PR-012 acceptance checklist
Use synthetic trips or sample/temporary sessions. Do not reset real user data.

| Test | Expected |
|---|---|
| Footer and shell | PR-012 / v=012; classic teal, welcome, sidebar/bottom nav and existing pages intact |
| Guest | Blank fresh guest even with saved records; explicit recovery restores prior trip |
| Diverse generation | Set 3-day Goa trip, food/leisure, 60-min visit, 4h/day, 60min gap. Distinct title/guide across trip. Flexible generic idea labeled, no fake venues. Fewer slots acceptable. Generate again: no repeats. |
| No DNA | Can still generate from selected trip interests; existing booked/completed/planned activities retained; conflicting slots stay free. Default estimated 30-min gaps; manual actions still available. |
| Plan B entry | My trip day view → Plan B, or planned activity → More actions → Find alternatives; Ask Companion → Open Plan B |
| Scenario selection | Weather, closed, delay30/60/120, comfort, budget, access and change. Only estimated suitable ideas; no claims of actual price/access/opening or live weather. |
| Weather | Food/rest flexible options only if fit and not repeated; verify shelter and safe conditions. A conditional move only on later day if it fits. |
| Delay | Earliest timed suggestion not before planned time plus selected delay (or 09:00 plus delay for open slot). |
| Confirm/cancel | On an eligible option select Review; cancel leaves all records unchanged. Confirm adds / moves / postpones as described; replacement retains original postponed. |
| Completed | No Plan B mutation for completed, skipped or postponed row; existing Reopen/Reschedule controls intact. |
| Unknown/blocked | No timed option when required date/time/duration is missing or intervals/limits conflict. Leave-free-time choice for a selected planned activity, otherwise empty-state advice. |
| Stale/rollback | New preview after changed plan. Simulated failed writes and conflicting tab changes do not overwrite existing records. |
| Back | Application Back and browser Back return to previous page; forward recomputes preview; no pending mutation or saved draft. |
| Consent and scope | Current-trip context always used; approved history only under consent. Sample/temporary changes are isolated. Signed-in staged save simulated; live RLS only if backend enabled. |
| Legacy regression | Trip CRUD/day selector; guide history, nearby and essentials, save places; assistant issues; review/feedback validation and reset; private pilot report; tour, appearance, privacy and backup controls. |
| Mobile | Check 320/360/390/768/1440 widths, dark/comfort; physical Android phone Back and iOS Safari. |
| Security | Existing CSP, no extra external scripts/network/storage, escaped HTML, known action enums/preview serial, read-only CI, unchanged keys/account files. |

Local verification: Node syntax plus all 16 smoke suites (includes simulated account provider). Real browser suite supplied, attempted but runtime lacked Chromium executable; no physical phone or live PR-012 verification yet. Live account backend is deferred.
