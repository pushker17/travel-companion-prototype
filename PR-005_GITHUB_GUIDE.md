# PR-005 GitHub Upload and Merge Guide

## Before starting
Confirm that the current `main` branch is the working PR-004 version and that the website loads. Do not start PR-005 from an older or mixed branch.

## Create the feature branch
1. Open the GitHub repository.
2. Select the current `main` branch.
3. Create `feature/pr-005-intelligent-trip-planner` from `main`.
4. Switch to the new feature branch before uploading files.

## Upload the application change
1. Extract the PR-005 ZIP.
2. In the repository root, open the existing `js` folder.
3. Open its `app.js` file and replace it with the package's `js/app.js`.
4. Do not replace `index.html` or any CSS file. They are intentionally not included as application changes.
5. Upload the PR-005 documentation files and `docs` / `tests` folders if you want the test and design records stored in GitHub.
6. Commit with: `PR-005: add intelligent trip planner and itinerary features`.

## Open the pull request
- Base: `main`
- Compare: `feature/pr-005-intelligent-trip-planner`
- Title: `PR-005 – Intelligent Trip Planner`

## Before merging
1. Open the branch's GitHub Pages preview if Pages is configured to publish that branch, or test the branch locally.
2. Run through `PR-005_TEST_CHECKLIST.md`.
3. Confirm the PR-001 visual baseline and all seven navigation areas still work.
4. Confirm PR-004 saved data remains present in the same browser profile.
5. Merge only after review and successful manual browser/mobile checks.

## Important
The ZIP does not update GitHub automatically. You must upload/commit the files and create the pull request. The app continues to use browser-local storage; clearing browser site data can remove prototype data.
