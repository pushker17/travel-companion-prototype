# PR-009C change log — 26 December 2026

| ID | Change | Status |
| --- | --- | --- |
| SEC-001 | Bounded stored-record validation, supported schema, prototype-key rejection, safer input limits, rollback on write failures and stale-tab checks | Implemented; Node tests pass |
| SEC-002 | Early HTML CSP, referrer policy, removal of executable event attributes; explicit typed event dispatcher; escaped text and template structural assertions | Implemented; browser verification pending |
| SEC-003 | Existing storage key preserved, fail-closed recovery rather than overwriting invalid data; isolated temporary session | Implemented; Node tests pass |
| SEC-004 | Privacy & Security screen in Home, Help and More; device storage, location and account limitations explained | Implemented; browser verification pending |
| SEC-005 | Confirm category deletion and typed confirmation for complete local app deletion, preserve unrelated storage | Implemented; Node tests pass |
| SEC-006 | Explicit optional history personalisation, independently approved lessons, immediate current-session opt-out; history-aware nearby copy reflects consent | Implemented; Node tests pass |
| SEC-007 | Password-protected encrypted backup (PBKDF2 + AES-GCM), explicit plaintext alternative, offline recovery tool, no uploaded credentials | Implemented; crypto regression tests pass; browser download pending |
| SEC-008 | GitHub defense checklist and optional dependency-free smoke-test workflow | Provided; owner must configure repository settings |
| SEC-009 | Six prior smoke suites + PR-009C security suite; browser acceptance script and manual checklist | Node suites passed; real-browser pending |
| SEC-010 | Threat assessment, release/acceptance gate, PR-010 backend security requirements | Documented; not a production security audit |

PR-009B baseline retained. Security-related changes necessarily replace the HTML action wiring and JS together. Static guide catalogue and js/data/ remain unchanged. No migration to an accounts database, no new dependencies in runtime, no change to repository main, and no claim that normal browser storage is encrypted.
