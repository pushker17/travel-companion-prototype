# Travel Companion PR-010A — User Onboarding & Personalised Home
**Baseline:** Delivered PR-010 Secure Account & Data Foundation  
**Release date:** 26 December 2026  
**Branch:** `feature/pr-010a-user-onboarding` → `main`

This is a consolidated source package, not a redesign. It was built on the exact delivered PR-010 package, not the live GitHub main branch. Preserve independent fixes you made in GitHub when reviewing the diff.

## What changes
- A neutral, two-choice landing page: Continue as guest or Sign in / Create account. No trip names, histories or recommendations are displayed before entry.
- A first guest with no local travel data opens the empty Home. A returning guest explicitly chooses to open saved device-local records or start a completely blank **temporary** session. Temporary sessions do not overwrite previous trips; new temporary records disappear on exit/reload.
- A first-time account (or account with no saved travel records) opens the empty Home with Create a new trip, Explore, optional sample, guidance and privacy. Optional guest-copy is shown only when applicable. Nothing uploads automatically.
- Returning signed-in travellers open Home with their current trip, next actions, progress and a compact My journeys hub: Active, Upcoming, Past journeys and Planning. All categories are date-based; undated or reversed date ranges are Planning. Past dates are not proof that a trip or activity is completed.
- My journeys is also available under More and Help. Choose one category at a time, page through eight trips at a time, view an individual itinerary in a read-only detail panel, reopen an archived trip (after confirmation), or start a review of that trip. Reopening keeps the current trip in the archive if meaningful and preserves IDs, activities, issues, reviews, lessons and feedback. Older invalid/duplicate IDs are view-only.
- Recommendations on an account Home use current trip interests by default. Approved history and lessons may suggest interests only when history personalisation is enabled. Existing Explore/guide and assistant rules remain intact.
- Sign-out goes back to the neutral landing without exposing local guest or previous account trips. Reload also starts at welcome (PR-010 keeps credentials in memory, so signed-in users authenticate again).
- New CSS is scoped to welcome and journey components and uses existing theme tokens. Existing navigation, day view, application tour, responsive layouts, adaptive themes, destination guides, travel assistant, memories, feedback, privacy and PR-010 account security controls remain.

## 1. Merge into GitHub correctly
1. Open your repository: https://github.com/pushker17/travel-companion-prototype
2. Ensure the currently working PR-010 is merged into `main`. Download a backup of your current main. If you are not yet on PR-010, merge it first.
3. Create branch `feature/pr-010a-user-onboarding` from the latest `main`.
4. Extract the ZIP locally. Open the **contents** of `travel-companion-prototype-main/`; this top-level folder is not a new repository folder. Keep the existing directory structure.
5. Replace these four runtime files from the same package on the new branch, respecting exact paths:

| Package file | Destination from repo root |
|---|---|
| index.html | index.html |
| js/app.js | js/app.js |
| js/account.js | js/account.js |
| js/css/styles.css | js/css/styles.css |

The file upload order does not matter on the feature branch, but ALL four must be committed before opening/merging your PR. Do not mix old index.html, app.js, account.js and styles.css. The HTML references matching `?v=010a` asset versions. Verify `js/account-client.js` and `js/account-config.js` still exist from PR-010. No changes to those files are required. Existing data and guide files, SQL, scripts and account policy are unchanged.

**Important if you have configured Supabase on your main:** preserve the existing `js/account-config.js`; never overwrite it with the blank default in this ZIP. In the new index.html, preserve the exact existing Supabase project origin in the Content-Security-Policy `connect-src` directive. Alternatively run your existing `tools/configure-account.mjs` with the same public URL, publishable key and signup restriction after replacing index.html. See PR-010_BACKEND_SETUP.md. Do not weaken CSP or use a server secret. If your current PR-010 is guest-only, leave the supplied `connect-src 'none'` unchanged. No new SQL migration or database reset is needed.

6. Optionally upload the PR-010A Markdown files at repo root and updated tests under `tests/`. The docs and tests are not needed for GitHub Pages to render.
7. Open a pull request with **base main** and **compare feature/pr-010a-user-onboarding**. Inspect Files changed, especially the asset versions, project CSP and account configuration. Confirm no previously configured credentials, user records or independent fixes have been overwritten.
8. Run smoke tests and the manual checklist; merge only when accepted. Wait until GitHub Pages deployment succeeds, then open the existing site in a fresh tab/hard refresh. The site URL is unchanged. Do not clear browser storage to force an update.
9. If there is a regression, revert the PR merge as a unit. Do not delete local browser records, run destructive SQL or overwrite the configured account key. Account work and guest records use existing storage schemas.

## 2. Optional command-line verification
From the extracted directory (Node.js 18+):
```sh
for test in tests/*smoke-test.js; do node "$test" || exit 1; done
```
For detailed browser acceptance, install Playwright and a working Chromium on your development computer (do not commit node_modules):
```sh
npm install --no-save playwright
npx playwright install chromium
python3 -m http.server 8765
# In another terminal:
node tests/pr010a-browser-test.js
```
The new browser suite uses an intercepted, simulated provider; never enter real credentials. Follow PR-010_TEST_CHECKLIST.md separately for live provider security. Ten Node smoke suites passed at packaging, including the earlier nine and new PR-010A suite. Chromium could not launch here, so real browser/visual and live provider validation are outstanding. The default included config remains guest-only until the owner connects a backend.

See PR-010A_TEST_CHECKLIST.md for acceptance criteria.
