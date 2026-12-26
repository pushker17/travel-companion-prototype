# PR-010 acceptance checklist (before enabling real pilot accounts)

Use an isolated profile and fictitious records only. Keep a protected backup of real guest data before destructive testing. Never run the account erasure tests against real users.

## A. Automated checks (passed in package validation)
From the extracted repository root (Node.js 20+):
```sh
node --check js/app.js
node --check js/account-config.js
node --check js/account-client.js
node --check js/account.js
node --check tools/configure-account.mjs
for suite in tests/*smoke-test.js; do node "$suite" || exit 1; done
```
7 prior regression suites + 2 new smoke suites. PR-010 account API is simulated in Node; tests check state separation, email flow contract, public configuration, copy/save, token storage, prior snapshot safety, stale write, lost response, newer staged changes during save, consent, sample/temporary isolation, logout, typed deletion. These do not validate actual hosted RLS or provider authentication.

## B. Browser checks (pending: Chromium unavailable in build environment)
Run localhost static preview and Playwright with a working Chromium:
```sh
python3 -m http.server 8765
# in another terminal
node tests/pr010-browser-test.js
node tests/pr009b-browser-test.js
node tests/pr009c-browser-test.js
```
The PR-010 browser script simulates the provider and rewrites the public configuration and exact CSP only via Playwright intercept. It uses dummy identities/records; no emails or remote writes. For live provider testing use ordinary manual browser checks below.

- [ ] Default unconfigured ZIP: Home, four core routes, More, Welcome, tour, Day/All days, Explore guide and nearby tabs, Ask, feedback and review, consent, backup, tmp/sample, all appearance options still work at mobile/desktop sizes.
- [ ] My account route is usable without backend; no network request or automatic upload. The GitHub Pages deployed assets all use v=010. Browser console has no CSP/JS/blocked-view errors.
- [ ] Account-only save strip does not cause overflow at 320/390/768/1440 px; text resizing/dark mode still work. Primary navigation and day tabs unchanged.
- [ ] Existing user records persist after upgrade. Check old record data in a private/dedicated profile, not real production records.
- [ ] PR-009C encrypted backup round-trip passes; account snapshot export is staged data and does not disclose account password/OTP/access tokens.
- [ ] Account temporary/sample modes cannot save, reload, migrate, export or delete real account data; exit restores account session, guest local data unchanged.

## C. Live Supabase acceptance (pending owner provisioning)
- [ ] Apply the migration in a dedicated test project, verify RLS enabled, read-only grants to authenticated, no anon grants or direct DML, private helper schema not exposed, write function has no user-supplied ID or unrestricted role grants. Review Security Advisor.
- [ ] Two disposable user UUIDs exist and SQL acceptance script runs to PASS with rollback.
- [ ] Email provider configured to send numeric codes (both Magic Link/OTP and Confirm signup templates). Public registration disabled at provider for pilot; valid test addresses only. Set up custom SMTP for external testers and rate limits; no admin key in repo.
- [ ] Valid OTP sign-in; invalid/expired OTP fails; generic request text does not reveal account existence; wait/resend controls; provider email-rate protections. Repeated sign-in after reload can load account data. Actual Sign Out returns guest mode.
- [ ] Verify account A and B in separate browser profiles. Save distinct fictional data. Each sees only personal account data, never other person's. From DevTools/test API client, use the verified token for A to attempt GET B's owner ID (should return no rows); anon GET denied and direct PATCH/INSERT/DELETE denied. Do not share/log actual tokens. The normal RPC must reject stale revision and malformed records.
- [ ] Fresh account starts blank. Your original local trip is unchanged after sign-in. Copy local records only if account empty and after confirmation, then explicitly Save. Reject copy into an account with a saved workspace. History consent defaults off, prior individual memory grants retain their content and status.
- [ ] Save record inside a form: status says staged; backend only changes when Save to account clicked. After explicit save, logout and sign-in again should restore correct data and account consent.
- [ ] Use two signed-in tabs for same test identity, save distinct versions; stale writer refused; export staged changes and reload saved snapshot after confirmation. Network failure must not claim write succeeded. No automatic merge.
- [ ] Turn history consent off and Save to account, then reload account and verify history suggestions still off. Current preferences still used without past-history consent.
- [ ] Type incorrect DELETE ACCOUNT DATA, cancel correct confirmation, then confirm only for disposable data; verify data=null and bumped revision in DB, sign-in identity still exists, guest local record and other test user's records untouched. Stale writer after deletion blocked.
- [ ] No credentials/OTP/tokens in localStorage or sessionStorage, app source, GitHub history/logs or URLs. Guest records and local appearance metadata remain separate from account snapshot.
- [ ] HTTPS and exact CSP project host configured. Network panel shows only chosen account-host calls and user-initiated external guide/map opens; no third-party AI.
- [ ] Verify provider session expiration/refresh and remote logout behavior. Account access token may remain valid until expiry after logout according to provider behavior; local credentials must clear. 
- [ ] Check provider backup, erasure/retention, access and admin account security; independent security review before collecting real personal data.

## Release gate
Guest-safe code may merge after B passes. Live account configuration must not be enabled for real users until C passes including actual browser/JWT/RLS tests. Roll back all runtime files together or disable account connection by helper; keep backend controls/data intact for investigation.
