# PR-009 — Application stabilisation and data quality

Built from the consolidated PR-008 ZIP. No baseline redesign. The seven-section navigation, styling, discovery guides, assistant and existing local storage remain. This snapshot includes the preceding PR-004–008 functionality.

## What changes in the UI
- **Feedback:** fresh form; 1–5 experience rating; category; existing traveller, feature, future-use and comment inputs; validated Save, Clear form, New, history, Edit and confirmed Delete. Saved feedback remains on the current browser only.
- **Retrospective:** choose a current or archived trip, rate 1–5 and enter at least one reflection or proposed lesson. Fresh after save; explicit Edit/Cancel/Delete. Existing legacy records remain; no additional retrospective for an already-reviewed trip (edit its record instead). Earlier duplicate records are not silently removed. Older emoji ratings are shown as recorded; editing maps poor/okay/great to 2/3/5 and requires an explicit save.
- **Memory:** only a new or changed lesson creates an unapproved proposal; editing unchanged text does not duplicate it. Deleting or editing a retrospective never silently edits or removes existing memories. Manage those independently. A changed lesson may coexist with an older memory; only explicit approval controls use.
- **Issue outcomes:** the selected trip's recorded issue history appears in its retrospective screen.
- **Activity tracking:** Skip or Postpone requires a reason; reschedule postponed activities within saved trip dates, or reopen. Skipped/postponed are not counted as completed and are excluded from upcoming and feasibility calculations. Progress denominator remains all activities and the home summary shows skipped/postponed counts.
- **Backup:** Feedback → Export local data downloads the complete readable local JSON after a warning. It may include private travel data; store it securely. No automated restore/import is implemented.
- Unsaved edits to feedback/retrospective warn on navigation, New, Clear, Cancel or browser reload; failed writes retain draft and roll back the new record operation. Unreadable saved data is protected from overwriting. Older screens still have their existing interactions; comprehensive transactional validation of every legacy mutation is future work.

## Installation — one matched release
1. In GitHub, open pushker17/travel-companion-prototype and create **feature/pr-009-data-quality** from the latest working **main**.
2. Extract this ZIP; enter the inner **travel-companion-prototype-main** folder. Do NOT upload the inner folder itself or its ZIP to the repo.
3. Replace these three files together at their exact paths:
   - `index.html` (repo root)
   - `js/app.js`
   - `js/css/styles.css`
4. Keep existing `js/data/` and unrelated repository files. The ZIP includes js/data for standalone testing. Optional: upload PR-009 docs to root and tests/ files to tests/ (including updated PR-007 smoke test for the new form contract).
5. Commit on the feature branch: `PR-009: validate forms and improve record lifecycle`.
6. Create pull request: **base main**, **compare feature/pr-009-data-quality**. Review all changed paths; if main has unrelated custom changes, reconcile rather than blindly overwrite.
7. Run checklist on a staging/local copy. Merge only when it passes. Wait for GitHub Pages deployment; ordinary refresh or hard refresh loads version 009. Do not clear site/browser storage or use an incognito session to check existing saved data. Confirm app files all use version 009.
8. Revert the PR if a regression appears; previous fields are preserved at the same storage key, but older code does not understand Skip/Postpone or the new rating scheme. Back up before any rollback.

GitHub Pages remains a static site. No server, connected AI, new credentials, live location service, or external transmission.

## Test execution
From the extracted repository folder:
```sh
node --check js/app.js
node tests/pr005-smoke-test.js
node tests/pr007-smoke-test.js
node tests/pr008-smoke-test.js
node tests/pr009-smoke-test.js
python3 -m http.server 8765
```
All four smoke suites + syntax check passed on the package source. A browser launch was attempted but the local Chromium executable was incomplete. Browser scripts are provided (install Playwright and a working Chromium locally; use the local server URL via BASE_URL if needed). Actual browser/device acceptance, user pilot and GitHub merge/deployment are not yet verified. No GitHub repository was modified by this delivery.
