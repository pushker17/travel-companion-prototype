# Travel Companion PR-010 — Secure Account & Data Foundation
**Baseline:** consolidated PR-009C • **Date:** 26 December 2026 • **Merge branch:** feature/pr-010-secure-account-foundation

## Release goal
Move from a functional browser prototype toward an authenticated MVP without redesigning the application. Existing GitHub Pages guest mode remains functional even if no account backend is configured. New accounts are optional; users retain full access to the existing features without signing in. The package was built from the delivered PR-009C ZIP, not a checked-out copy of your live main branch. Review independent changes on main before merging.

### What is preserved
- Original Classic teal visual identity, desktop and mobile navigation, welcome/intention cards, optional guided tour, adaptive colours/large text/dark mode/reduced motion.
- Focused day-by-day itinerary, All days overview, trip profile, suggested plan, manual activities, dates, scheduling and outcomes.
- Explore destination history snippets, source links, nearby discovery and personal suggestions, facilities, saved places.
- Rule-based Ask Companion and travel issue records; guided reviews, memory approval, and validated feedback forms.
- PR-009C restrictive CSP, safe event routing, local-data checks, temporary and sample sessions, privacy controls, consent, confirmed local deletion and protected backup exports.
- Existing guest data keys and guide files are unchanged. Existing device-local records are not automatically uploaded or deleted.

### What is new
- **More → My account**, also in the existing Help and Privacy & Security screens.
- Optional passwordless email-code sign-in using managed Supabase Auth, with invitation-only pilot configuration by default.
- Separate private account workspace: records are loaded using the signed-in user's identity, not by a client-supplied owner ID.
- **Save to account** strip when signed in. All existing travel forms operate on an in-memory account session. Save explicitly to commit a version to cloud storage. Sign-out/reload without saving discards staged records. No automatic sync or background upload in this release.
- Explicit, optional copy of existing device-local records into an empty account. A copy stays staged until Save to account; it does not overwrite a non-empty account or remove the device-local original. History consent remains off for copied records until explicitly enabled.
- Server-side owner-scoped Row Level Security; restricted revision-controlled write RPC, shape/size validation, stale-writer rejection, and versioned data erasure.
- Consent, backups, category deletion and typed all-data deletion distinguish guest data from account data. Account trip deletion is not account identity deletion. No family sharing.
- Account credentials live in session memory, not localStorage, sessionStorage, cookies, URLs or application files. Refresh is on demand; sign-out clears them locally and attempts provider revocation. Account sign-in must be repeated after reload.
- Device-wide appearance preferences are still saved on the device. Account-specific travel, consent and navigation metadata never get written into the guest record keys. Account navigation/tour progress is session-only.

## 1. Merge the guest-safe version first
Start with the latest working PR-009C on GitHub main.

1. Extract the ZIP and open the inner `travel-companion-prototype-main` folder. Do not upload the ZIP or inner folder as a nested project.
2. Create **feature/pr-010-secure-account-foundation** from the working **main**.
3. Replace the three existing runtime files, and add the three new runtime files together:

| Action | Repository-relative path |
|---|---|
| Replace | `index.html` |
| Replace | `js/app.js` |
| Replace | `js/css/styles.css` |
| Add | `js/account-config.js` |
| Add | `js/account-client.js` |
| Add | `js/account.js` |

All runtime assets now use the same cache suffix `v=010`. Don't mix earlier HTML, JS or CSS versions. Keep `js/data/` and unrelated files unchanged. In default guest-only configuration the CSP has `connect-src 'none'`; the account screen reports that the backend is not connected. Nothing needs to be entered for guest functionality.

4. Keep the following support files in the repository or your local project: `supabase/migrations/001_pr010_account_workspace.sql`, `supabase/tests/002_pr010_rls_acceptance.sql`, `tools/configure-account.mjs`, the existing `tools/decrypt-backup.mjs`, and `PR-010_*.md`. If using GitHub Actions, upload the complete `tests/` directory and these two tools and the updated `.github/workflows/pr009c-security.yml` together.
5. Commit **PR-010: secure account and storage foundation**. Open a PR with base `main` and compare `feature/pr-010-secure-account-foundation`.
6. Verify the guest-mode checklist before merging. After Pages deploys, check the site in a fresh private browser/window or do a hard refresh. Do not clear your ordinary browser's saved trip data.
7. Verify More → My account opens and reports backend is not connected. All other routes must work as before.

## 2. Enable real accounts in a separate reviewed change
The code and database migration are included but **no Supabase project was created or deployed**, no credentials have been configured, and no live identity/email or SQL isolation test has been run.

Follow `PR-010_BACKEND_SETUP.md` to create a dedicated test Supabase project, run the included migration, configure email OTP and restricted signup, run the two-user SQL isolation test, and connect the public project URL/key. Use a preview or dedicated test branch and fictitious trip data first. Do not connect to an unrelated existing database.

Once ready, make a separate branch such as `feature/pr-010-account-configuration` from merged main. The backend config helper updates exactly `index.html` and `js/account-config.js`, limiting CSP to the single project host. Review both before merging. **Never use a secret/service-role key in a static GitHub Pages application.** Supabase publishable keys are public by design; authorization rests on Auth, RLS and the restricted database function.

## 3. Operational notes
- In guest mode, all behavior is the same as PR-009C. For account mode, a form's save adds changes to the session; the visible Save to account action commits staged records. Save before sign-out or reload. A conflict preserves staged records and requires explicitly reloading the saved workspace; use a protected backup first if needed. There is no automatic merge.
- OTP delivery requires correctly configured provider email templates and sender. Supabase's built-in test SMTP is restricted to team addresses and low send volumes. External pilot users require a suitable custom email sender/SMTP. Do not assume email sign-in will work until tested.
- The SQL function derives the account identity on the server from the authenticated request. Other users should not see your workspace. Authorised project administrators and provider staff/operations may access managed database records; do not call the system end-to-end encrypted. Account data exists in browser memory while signed in. Guest storage is still plaintext localStorage; exported protected backups are the existing separate encryption feature.
- The browser is a public client; no account passwords or admin keys are collected or stored by this app. There is no new direct external AI, maps API, public feedback inbox, live travel data or family sharing.
- Account deletion removes the active saved trip snapshot, leaving a revision tombstone (owner ID, revision, timestamp) to prevent stale writers from recreating it. Identity closure requires an owner-admin flow; provider backup retention and downloaded files are separate. Guest wipe remains available only in guest mode.
- The app is not a production security certification. Independent security/privacy review, data protection requirements, backend backup/recovery, quotas/rate limits, abuse controls, operational monitoring and incident response remain launch gates. Never enter sensitive payment/identity/health information in the pilot.

## 4. Testing result and release gate
Nine Node smoke suites were executed from the packaged copy: the seven existing suites plus PR-010 account integration with a simulated provider and configuration/CSP test. Generated account and guest view snapshots were parsed to check markup. All passed. Browser automation was attempted but blocked by a missing Chromium executable in the development environment. The PostgreSQL migration and SQL RLS acceptance test are provided but not executed because no live database was provisioned. Complete actual browser, real email and two-account live API tests before collecting real user data.

Use `PR-010_TEST_CHECKLIST.md` for sign-off and `PR-010_DATA_MODEL.md` for storage, access and revision behavior. The revised delivery roadmap is in `PR-010_RELEASE_PLAN.md`.
