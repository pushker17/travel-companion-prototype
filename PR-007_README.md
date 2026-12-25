# PR-007 — Travel Companion UI/UX Modernisation

A consolidated update that includes PR-005 Intelligent Trip Planner and PR-006 Context-Aware Smart Travel Assistant. This package starts from the repository ZIP provided by the project owner, plus the saved PR-006 release. It is not a live GitHub checkout.

## Deploy (use all three matched application files)
1. Back up the current working GitHub branch and any important local browser data.
2. Create `feature/pr-007-ui-ux-modernisation` from the latest `main`.
3. Extract this ZIP. Open the folder `travel-companion-prototype-main`.
4. Replace repository-root `index.html`, `js/app.js`, and `js/css/styles.css` with the versions from this package. **Do not mix them with files from older packages.** Both HTML resource links use the correct `js/` paths and a PR-007 cache-busting query.
5. Optionally copy the PR-007 documents and tests. The bundled unchanged `js/data/` files do not need replacing if already present.
6. Commit to the feature branch. Create a PR with base `main`, compare `feature/pr-007-ui-ux-modernisation`. Use the checklist in PR-007_TEST_CHECKLIST.md; merge only after checking.
7. Wait for GitHub Pages to finish deploying. Open the usual URL again and refresh: https://pushker17.github.io/travel-companion-prototype/

If PR-006 was not merged, its functionality is already included in this update. There is no need to upload PR-006 separately. If the repository has unrelated changes after the saved snapshot, review the GitHub diff before replacing any file.

## Local preview
Open the extracted index.html or (recommended for consistent storage behavior) run `python3 -m http.server 8000` in the extracted repository directory and open http://localhost:8000. No build step, fonts, images, or external API is required.

## Data compatibility
Storage remains `travelCompanion.pr004.v1`, schemaVersion 1. Existing stored trips, activity completion, issues, saved places, retrospective, memories and feedback are retained by the existing loading logic. Storage is origin-specific, browser-local only; avoid clearing browser/site storage if you want to retain data. Chat messages remain session-only, as in PR-006.

## Scope and limitations
This is an original visual refresh, not a rebuild of the app. All seven sections remain; mobile More opens Retrospective, Memory and Feedback. The home dashboard, recommendation cards and responsive shared controls have been modernised. Explore uses category-based illustrated cards (no live photos). The planner, assistant and recommendations still use local sample logic, with estimates rather than verified live data. No new API, account, backend, bookings or cloud sync is supplied.
