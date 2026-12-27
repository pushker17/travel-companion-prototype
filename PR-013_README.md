# PR-013 — Intelligent On-Trip Companion (Today)

**Base:** PR-012 package plus PR-012A workflow/tool layout reported merged. No direct repository write or retrieval of a newer main was performed. Before merging, review the branch diff against main; preserve any independent changes.

## What changes

- An active trip Home displays a compact Today's plan card rather than duplicate upcoming summaries. The original header, bottom navigation, appearance, trip hero, journeys, tour and other screens remain.
- Tap **View today** on Home, or **Today dashboard** in My trip when the device date is one of the trip dates.
- See progress, current scheduled window or next pending activity, a planning-buffer readiness reminder, a short list of upcoming/unfinished activities, outstanding items and practical preparation.
- Facilities & transport opens the existing matched destination guide (where available). It does not assert that facilities are open.
- Plan B from Today uses the current day and excludes already elapsed proposed starts. Existing review and explicit confirmation still apply. Ordinary Plan B on other screens is unchanged.
- Refresh time recomputes using device local clock. It does not fetch traffic, send alerts, track the user, infer completion or modify the trip. Reminders are planning estimates, not departure or travel-time calculations.
- Pilot help & reports supports selecting Today dashboard.

## Merge (GitHub web)

1. Start on the latest **main** and create branch **pr013-today-companion**.
2. Extract the ZIP. Open the inner **travel-companion-prototype-main/** folder. Upload contents into the matching repository paths; do not upload the ZIP or create a second nested project folder.
3. Replace together:
   - root `index.html`
   - `js/app.js`
   - `js/css/styles.css`
4. Upload `tests/` into the existing tests directory (not tests/tests), especially new `pr013-smoke-test.js` and `pr013-browser-test.js` and changed release-version expectations.
5. Update existing **.github/workflows/pr009c-security.yml**. GitHub may hide dotted folders on your computer. Open .github, then workflows and replace the existing file. Do not create a root workflows folder. Same workflow/check identity; checkout action updated to immutable v7.0.1 commit. Keep the current tools and account files, Supabase, .gitignore and other files intact. The full baseline is included for reference; no need to reupload unchanged files.
6. Upload the five PR-013 markdown files at repository root (documentation).
7. Create a PR with **base main**, **compare pr013-today-companion**. Review the diff for any unexpected baseline changes or loss of new independent work. Wait for **Travel Companion regression checks / smoke**, already configured as required from the previous release. Merge only with a green check.
8. Wait for Pages deployment, refresh or close and reopen the app. Confirm the footer says **Pilot release PR-013** and the five local asset URLs use `v=013`. Do not clear site data; use explicit recovery for saved guest trips.

## Verification

Run from the repository root:
```sh
node --check js/app.js
node --check js/account-config.js
node --check js/account-client.js
node --check js/account.js
node --check tools/configure-account.mjs
node --check tools/decrypt-backup.mjs
for suite in tests/*smoke-test.js; do node "$suite" || exit 1; done
```
Real browser script: serve the project using `python3 -m http.server 8765`, run `CHROMIUM_PATH=/path/to/chromium node tests/pr013-browser-test.js` with Playwright installed. Chromium launch was attempted, but the local executable was unavailable. Real browser, phone and actual deployed GitHub checks remain pending. Account transport tests remain simulated, not production Supabase tests. No live weather/traffic APIs, credentials or new dependencies.
