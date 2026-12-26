# PR-010A — Implementation and release plan
| Task | Scope | Acceptance |
|---|---|---|
| 010A-01 | Neutral landing and mode guard | No pre-entry travel data; only intentional entry routes allowed |
| 010A-02 | Guest choose/resume/isolate | New guest blank, old data retained, isolated fresh mode cannot overwrite |
| 010A-03 | Account sign-in & sign-out route | First login blank, returning login isolated, no automatic upload |
| 010A-04 | Home and journey categorisation | Existing Home retained, four categories, compact count-based navigation |
| 010A-05 | Journey library | Filter, paginate, read detail, reopen atomically, review by ID |
| 010A-06 | Consent and visual compatibility | Reuse existing rules/theme, no new backend or schema |
| 010A-07 | Regression and packaging | All smoke suites pass; browser & real account checks before merge |

Dependencies: PR-010 main, configured Supabase only if online accounts desired, PR-009C data safety, PR-009B guidance. No new API keys or database migration. Branch: feature/pr-010a-user-onboarding. Merge into main only after manual acceptance. Rollback by reverting the entire merge, retaining local and cloud data.
