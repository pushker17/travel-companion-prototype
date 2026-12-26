# PR-010 — Owner setup: Supabase Auth and private workspace

**Do this after guest-mode regression passes.** Use a dedicated development/pilot project, not your personal or business production database. Owner creates and controls all external accounts. No external account has been provisioned by this package.

## A. Create and secure a project
1. Create a Supabase organization/project from https://supabase.com/dashboard. Select a region appropriate for your users, data-handling requirements and available plans. Keep the database password private. Enable MFA/2FA for the project-owning account and restrict admin access.
2. From the project SQL Editor, review and run the entire file `supabase/migrations/001_pr010_account_workspace.sql` **once** as the database owner. It is transactional and intentionally fails if its named schema/table already exists. If it fails, check the error and do not blindly rerun against unrelated data. It creates private helper functions, `public.tc_workspaces`, a SELECT-only RLS policy for authenticated owners, and one controlled write function. No existing guest browser records are uploaded.
3. Check the Table Editor shows RLS enabled on tc_workspaces. Review the Security Advisor and permissions. The only public application table created by PR-010 is tc_workspaces. No direct write access to anon/authenticated; RPC determines owner server-side. Do not add unrestricted policies, public reads or public writes. Do not make the private helper schema exposed in Data API settings.

## B. Configure one-time email codes
4. Enable the Email authentication provider and email confirmation. Configure the site's URL to your actual HTTPS GitHub Pages URL (including repository path), with only necessary allowed redirect URLs. The application submits a numeric one-time code and does not process magic-link URL tokens.
5. In Authentication email templates, edit **Magic link or OTP** and **Confirm sign up** to show the one-time code variable rather than only a clickable link. Example:
```html
<h2>Travel Companion sign-in</h2>
<p>Your one-time code is: {{ .Token }}</p>
<p>Enter this code only on the Travel Companion sign-in screen. Do not share it.</p>
```
   Verify expiry and provider rate limits; use a short suitable code lifetime supported by your settings, not unlimited codes. Supabase's default email sender is intentionally limited to project team email addresses and a very low send quota. For an external family/friends pilot, configure a trusted custom SMTP provider, verified sender/domain, delivery policy and appropriate rate limits. Keep SMTP secrets only in the provider dashboard, NEVER in GitHub files.
6. For the initial pilot, **disable public signups at Supabase Auth configuration** and keep `allowNewAccounts:false`. Create/invite the approved test identities using the Auth dashboard and ensure each tester legitimately controls their email. Two distinct test identities are needed. The client-side flag alone is not a restriction because a public client can be modified. Do not give testers Supabase project admin/team permissions just to enable test email; configure an appropriate email sender for non-team users.
7. Review abuse controls and email delivery/rate limiting. Public self-registration is outside the initial pilot. If deliberately enabled in the future, enable signups in the provider, retain email verification, add suitable bot/rate controls, and use the config helper's `--allow-signups` option only after review. This package does not implement CAPTCHA.

## C. Verify the database before exposing it to real users
8. Create **two disposable confirmed Auth test users**. Copy their UUIDs (not emails or passwords) from Authentication → Users. In the included `supabase/tests/002_pr010_rls_acceptance.sql`, replace the two placeholder UUIDs. Run the entire script in the SQL Editor as database administrator on the test project. It checks anon denial, two-user read separation, revision-controlled write/erasure, denied direct writes and malformed record rejection; rolls back. It refuses to touch accounts with existing workspace rows.
9. Check all assertions pass. The SQL test simulates authenticated claims as administrator; actual provider JWT authentication and the hosted Data API still need a live two-browser test. Keep the test IDs separate from real travellers.

## D. Set only PUBLIC application configuration
From Supabase project settings, find Project URL (`https://<project-ref>.supabase.co`) and **publishable API key** (prefix `sb_publishable_`). The provided tool intentionally rejects other keys and origins. Never use `sb_secret_`, a service-role key, database connection string, password, access token, SMTP credential or admin API key. Do not put those in this conversation, repo or ZIP.

From a local terminal (Node.js 20+) in the extracted repo:
```sh
node tools/configure-account.mjs https://YOUR_PROJECT_REF.supabase.co sb_publishable_YOUR_PUBLIC_KEY
```
Replace both placeholders with your actual public values. The tool changes only `index.html` (exact CSP origin) and `js/account-config.js` (project URL/publishable key/default invitation-only). The frontend is a public client; even a publishable key must be used only with properly enforced RLS and permissions.

For a manual GitHub web-only workflow, make exactly the equivalent changes in your new configuration branch:
- `js/account-config.js`: set `url` to your exact HTTPS project URL, `publishableKey` to the publishable key, `allowNewAccounts` to false.
- `index.html`: replace only `connect-src 'none';` with `connect-src https://YOUR_PROJECT_REF.supabase.co;` (actual project host, no path/wildcard). Retain every other CSP directive.

Do NOT add more script sources, allow arbitrary connect origins or weaken CSP. Preview the two changes together. The CSP continues to block third-party runtime scripts and all other resource types as in PR-009C.

## E. Live acceptance and deployment
10. Run a localhost preview (from repo root: `python3 -m http.server 8765`) or an isolated HTTPS preview. Keep production main guest-only while validating if possible. 
11. In two separate test-browser profiles, sign in with test email A and test email B using real one-time codes. Create clearly fictitious account trips and save. Confirm reload/sign-in returns A's own data, B cannot see it, and vice versa. Confirm actual Data API authorization fails for anonymous calls, direct writes and cross-user row queries. Test revision conflict and confirmed account deletion with sample/fictitious data only. Follow `PR-010_TEST_CHECKLIST.md`.
12. Verify expiry, invalid code, wait/retry, logout and no credential storage. Account session is memory-only: page reload returns to guest mode; sign in again to load saved account data.
13. Only after passing the live test and security review, merge the configuration branch and monitor the pilot. There is no production SLA in this package. Cost, data region, SMTP quotas, billing and provider permissions are the owner's choices.

## Disable account connection / recovery
```sh
node tools/configure-account.mjs --disable
```
This restores blank config and CSP `connect-src 'none'`. It does not delete cloud data, revoke all provider sessions or touch guest records. If a provider security issue occurs, revoke sessions or disable authentication/project access in the dashboard as appropriate and follow incident response procedures. For rollback of frontend regressions, revert the complete PR runtime file set together. Do not drop the cloud database or remove its access controls as a frontend rollback.

## Official references
- Passwordless email OTP: https://supabase.com/docs/guides/auth/auth-email-passwordless
- Email templates: https://supabase.com/docs/guides/auth/auth-email-templates
- Custom SMTP and limits: https://supabase.com/docs/guides/auth/auth-smtp
- Rate limits: https://supabase.com/docs/guides/auth/rate-limits
- Public vs secret keys: https://supabase.com/docs/guides/getting-started/api-keys
- Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- API grants and RLS: https://supabase.com/docs/guides/api/securing-your-api
- Database function security: https://supabase.com/docs/guides/database/functions
- Session behavior: https://supabase.com/docs/guides/auth/sessions
