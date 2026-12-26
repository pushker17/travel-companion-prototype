# PR-009A — Adaptive UI & Smart Navigation
Built directly from the consolidated PR-009 package. It retains the original teal Classic style by default, all seven routes, the existing planning/discovery/assistant features, and PR-009 validations and local data. This is a static GitHub Pages snapshot, not a backend or live AI release.

## What you will see
1. **My Trip:** summary of trip/progress; collapsible profile and itinerary generator; day cards showing date, activity count, completion and skipped/postponed markers. Planning warning counts remain visible when a day is closed. On first viewing a configured trip, today's day is open if within the dates; otherwise day 1 opens. Existing undated activities remain visible in an unassigned plan. Jump to a day via sticky horizontal day buttons. Expand all / collapse all are explicit controls. More than one day can be open.
2. **Explore:** scrollable interest category chips plus existing All ideas / Destination guides / Activity ideas views. Saved places can collapse. Destination guides retain the exact curated facts/sources, show transport/parking/food/toilet/access/other status and key limitations at a glance, and expand History, Travel essentials, Explore nearby and Sources. The Back button returns to the actual origin (My Trip, Explore or previous guide) and restores the earlier scroll position. Nearby stays two categories.
3. **Retrospective / Feedback:** New/Edit and History views, with compact individual record details. The form stays mounted when switching History/New; any unsaved input is retained. Existing explicit save, validation, duplicate guard, edit/delete, discard warnings and memory approval rules are unchanged. History action buttons appear when expanding a record.
4. **Travel Memory:** approved vs awaiting approval categories, expandable lessons with source and action buttons. Approval remains explicit. **Assistant:** expandable issue history; existing trip context, quick prompts, chat, safe issue support and emergency warning.
5. **Appearance** (gear in header or Personalise on Home): Classic, Match my trip (family/solo), Family green, Solo blue, Comfort amber, Adventure purple; Light, Dark or device appearance; Standard/Larger text; Standard/Comfortable/Compact spacing; Reduce motion. Selecting an explicit style applies suggested text/spacing (Comfort = larger and comfortable; Solo = compact; Family = comfortable); adjust them freely afterwards. Restore original appearance resets appearance only, not expanded sections or trip records. No age or DOB required; modes never change recommendations or trip preferences.

## Data and privacy
UI settings and bounded section-open states use separate localStorage key `travelCompanion.ui.v1`. The existing `travelCompanion.pr004.v1` schemaVersion 1, all saved user data and export are unchanged. Preferences can be unavailable due to browser storage restrictions; the current appearance still works for the session and a message explains it. Invalid UI metadata falls back to Classic. Section state persists on the same origin/browser; scroll restoration works during a running session, not after reload or across devices. PR-009 backup exports travel records, not UI settings. Opening Settings does not recreate the current screen or erase unsaved input. Data is not transmitted.

## GitHub installation — replace the three matching files together
1. Extract the ZIP and open the inner `travel-companion-prototype-main` folder. Do not upload that folder itself or the ZIP.
2. In pushker17/travel-companion-prototype create **feature/pr-009a-adaptive-ui** from latest working **main**.
3. Replace root `index.html`, `js/app.js`, and `js/css/styles.css` at their exact paths. New cache version: `009a` for CSS and JS. Keep existing `js/data/` and unrelated files. The package is a complete runnable snapshot including PR-009 and PR-008.
4. Optionally upload PR-009A docs to repo root and tests/ to tests/ (earlier browser scripts updated to open the new sections/tabs).
5. Commit `PR-009A: adaptive UI and smart navigation`. Create pull request with base **main**, compare **feature/pr-009a-adaptive-ui**. Review any independent changes on main before overwriting.
6. Complete acceptance checklist on a local or staging copy, merge only after passing. After GitHub Pages deploys, refresh; if stale, hard refresh. Do not clear browser site data or mix file versions.

## Tests
From repository root, run:
```sh
node --check js/app.js
node tests/pr005-smoke-test.js
node tests/pr007-smoke-test.js
node tests/pr008-smoke-test.js
node tests/pr009-smoke-test.js
node tests/pr009a-smoke-test.js
python3 -m http.server 8765
```
All five smoke suites and syntax checks passed, including new state/route/appearance contracts. Real browser launch attempted but local Chromium executable incomplete. Provided Playwright browser scripts require a working installation; run all four browser suites and test actual Android/iOS devices, zoom, keyboard and assistive technology. Full visual, contrast and device validation is pending. No live GitHub change was made. The original seven-page UI shell is retained; no public site is created.

Next milestone: complete PR-009 and PR-009A acceptance and family/solo pilot before PR-010 secure foundation.
