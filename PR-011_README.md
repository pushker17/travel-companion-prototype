# PR-011 — Travel DNA & Intelligent Personalisation
**Base:** working PR-010B.1 package (same PR-001-derived interface, previous features retained).  
**Branch:** `pr-011-travel-dna` → pull request into `main`.

## What is new

- In Explore > Travel DNA > Personalise, Trip settings > Travel DNA, or More > My travel preferences, choose **This trip** or **My defaults**. All choices are optional.
- Nine controlled preferences: pace, favourite experience, walking comfort, step-free preference, preferred transport, cost preference, maximum activity time plus gaps per day, maximum time per activity, minimum gap.
- Save explicitly. Unset trip choices inherit defaults; select **No preference / limit for this trip** to override a default without changing it. Clear trip choices to inherit defaults again; clear defaults separately.
- Explore ranks current trip interests, compatible shorter visits and explicit DNA matches. If history consent is on, approved positive lessons may add weight. Existing nearby history functionality and its consent rules are preserved. The new DNA ranking does not infer age, disability, income, location or preferences from identity.
- Cards show why a place is suggested, a time-limit mismatch or what must be checked. Details retain existing source-backed history, nearby discovery and facilities. Transport, prices, terrain, parking, opening hours, toilets and accessibility are not live-verified. These are not suitability guarantees.
- Build plan considers known estimated durations, user-selected limits and planning gaps, fixed suggested slots, existing scheduled activities and duplicate activity titles. It leaves unfilled slots when necessary, without changing existing activities. If an existing activity lacks time or usable duration, it does not auto-fill that day. The daily limit is the sum of activity durations plus minimum planning gaps, not elapsed day length or route time. You can still manually add/edit activities; the focused day view highlights time-limit or gap violations.
- Same shell, navigation, guest/recovery, sample, temporary sessions, tours, previous UI themes, forms, private feedback, data validation and existing account security. No new nav tab, network call, secret, API key or provider. The default recommendation and generation paths remain unchanged when DNA is not configured.

## Merge instructions (GitHub browser)
1. Open https://github.com/pushker17/travel-companion-prototype, choose `main`; verify its deployed footer is **PR-010B.1**. If main already has newer changes, compare rather than blindly replacing.
2. Create **pr-011-travel-dna** from main. Extract the ZIP locally. Open the inner `travel-companion-prototype-main` folder. Do not create a duplicated folder with this name on GitHub.
3. Upload/replace these three runtime files in precisely the matching repository directories, all in the new branch:
   - root → `index.html`
   - `js/` → `app.js`
   - `js/css/` → `styles.css`
4. In `tests/`, upload the tests folder's files (old cases retained, release/cache-bust assertions refreshed; new `pr011-smoke-test.js` and `pr011-browser-test.js`). Upload the five PR-011 markdown files to the repository root. Existing docs remain.
5. Do **not** replace account-config.js, account-client.js, account.js, js/data, supabase, tools, .gitignore or .github/workflows: unchanged, and overwriting a configured account may disable it. The existing read-only regression CI automatically detects new smoke suites.
6. Compare the branch, create PR to main, wait for GitHub checks, review, merge. All three runtime files need to be merged together; do not mix old app.js/index.html/styles.css. File upload order within the branch does not matter. If main differs substantially from the package baseline, stop and reconcile.
7. Wait for Pages build, then reload (close/reopen or hard refresh). The footer should show PR-011. Do not clear browser storage; use explicit guest recovery for prior records. If live site is not as expected, revert the PR in GitHub (not a destructive data reset).

## Verification before pilot
Run `node --check js/app.js` and `for suite in tests/*smoke-test.js; do node "$suite" || exit 1; done`. Follow PR-011_TEST_CHECKLIST. The new Playwright test requires Chromium; start `python -m http.server 8765` at repo root, then `CHROMIUM_PATH=/path/to/chromium node tests/pr011-browser-test.js`. It is included but was not executed successfully here because the browser executable is absent. Test on a physical Android phone and iOS Safari after deployment. Live Supabase is deferred; simulated account tests are not live RLS verification.

## Rollback
Revert the merge commit in GitHub and allow Pages to redeploy. Optional fields are backward-compatible with PR-010B.1's generic data shape; do not erase user data. A rollback hides the feature and loses its behaviour, not necessarily its saved keys. Never replace the storage key or manually clear data.
