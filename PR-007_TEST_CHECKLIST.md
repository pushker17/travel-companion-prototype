# PR-007 — Test Checklist

## Checks executed successfully
- `node --check js/app.js`
- `node tests/pr005-smoke-test.js` — original planner exercise adapted for the PR-006 assistant title.
- `node tests/pr007-smoke-test.js` — seven route renderers, More menu logic, existing PR-004 storage migration, Explore filters, saving/adding a recommendation, quick prompts/custom question, issue history, retrospective, memory approval, feedback and persisted state across reload.
- HTML verifies all seven navigation route names, unique IDs, matching local script and stylesheet file paths.
- ZIP integrity test.

## Still required in a real browser before merging
The workspace did not contain a working Chromium binary, so actual visual, touch, keyboard and browser interaction regression checks could not run here. The optional Playwright test in tests/pr007-browser-test.js can run against a local static server with Playwright and Chromium installed (set CHROMIUM_PATH if needed). Inspect desktop, tablet, 390px and 320px mobile widths.

- [ ] Home loads (not just the header) with trip name, progress and all quick actions.
- [ ] Desktop: all seven sidebar items are accessible.
- [ ] Mobile: Home, Trip, Explore, Assistant work; More reveals Retrospective, Travel Memory and Give Feedback.
- [ ] No content overflows horizontally, bottom nav does not cover controls, forms and buttons remain readable.
- [ ] Save trip preferences; generate itinerary; edit/add/delete/complete activities; inspect warnings.
- [ ] Explore filters, Save, Add to trip, saved-place removal.
- [ ] Assistant quick prompts, typed question, navigation and issue outcome history.
- [ ] Retrospective, memory approval/revoke/edit/delete, feedback.
- [ ] Reload without clearing site data; old and newly saved records remain.
- [ ] No console errors or failed CSS/JS requests.
