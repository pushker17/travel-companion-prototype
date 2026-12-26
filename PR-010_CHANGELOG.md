# PR-010 change log — Secure Account & Data Foundation
- Added My account route to More and Help, optional account-only save/status strip, account context in Privacy & Security.
- Added disabled-by-default public config, first-party Auth/Data API transport, scoped session handling, explicit save/reload/copy/delete/logout.
- Retained all PR-009C guest/local features and paths; cache version 010. CSS extends the original tokens only for account widgets.
- Database migration adds private validation helpers, RLS owner-specific SELECT, restricted transactional revision write/erase function, no direct client DML.
- Added two-user SQL acceptance script, exact-origin public config helper, PR-010 simulated integration test, config test and browser acceptance script.
- Previous 7 smoke suites plus new 2 suites pass. 45+ generated screen snapshots structurally checked. Browser runtime and live provider/database checks remain pending.
- No deployment or external project/account was created or modified. Master PDF not modified; this release includes a roadmap addendum.
