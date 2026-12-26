# PR-010 delivery and revised roadmap

## Backlog and acceptance
| Task | Feature | Delivery status |
|---|---|---|
| AC-001 | Preserve PR-009C UI, navigation, all local functional flows | Implemented; prior 7 Node suites pass |
| AC-002 | Managed optional email-code sign-in, invited-user default, guest fallback | Implemented, provider simulated; live OTP pending |
| AC-003 | Separate guest/account state, no persisted session credentials | Implemented, simulated tests pass |
| AC-004 | Owner-scoped workspace and revision-controlled database RPC | SQL migration supplied; live SQL/API acceptance pending |
| AC-005 | Account save strip, conflict and lost-response handling | Implemented, simulated tests pass |
| AC-006 | Explicit empty-account copy, no automatic guest upload | Implemented, simulated tests pass |
| AC-007 | Account-specific consent, retained encrypted backup, typed cloud deletion | Implemented, simulated tests pass |
| AC-008 | Exact configured CSP, public key only, secure guest fallback | Implemented, config test passes |
| AC-009 | Browser tests, database isolation script, setup and rollback | Supplied; browser + live deployment not executed |
| AC-010 | Launch gate: email delivery, independent security/privacy review, real two-account checks | Pending owner/backend setup |

## Release sequence
1. PR-001 through PR-009C: interface and functional prototype; local privacy/security hardening.
2. **PR-010 (this package): authenticated MVP foundation**. Merge guest-safe code first, configure dedicated backend and email, run live acceptance, then enable account pilot.
3. PR-011: intelligent travel knowledge and AI integration through secured backend APIs; add source dates and verification, controlled costs, model context minimisation and secrets management. Do not place provider API secrets in the frontend.
4. PR-012: cloud synchronization, per-trip normalized data, explicit sharing invitations/roles, family trip permissions, revocation and concurrency/merge. Account access must not imply access to another user's trip.
5. PR-013: owner feedback inbox/consented analytics, user-facing data export/import/identity closure and privacy workflows, operational monitoring, backup/recovery exercises, accessibility and public beta readiness. Prioritise these launch gates before broad real-user data collection.

## Release decisions
- Managed Supabase selected as the initial provider to keep GitHub Pages and avoid building custom authentication/password storage. No external project created.
- Email code instead of application passwords; closed pilot initially; provisioning and SMTP setup remain owner actions.
- Separate account mode, manual commit, snapshot revision instead of silent or automatic uploads/sync, no data migration on login. Existing records remain local until explicit choice.
- No real AI, location tracking, cross-account sharing or public user analytics in PR-010.
