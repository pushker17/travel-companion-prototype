# PR-P01 — Acceptance checklist

Run using a disposable browser profile and synthetic information. Do not clear an existing user's browser storage. Code and smoke validation are complete; browser and production acceptance remain pending.

## Before merge

- [ ] Main/branch base matches PR-014E commit `0f6b5607a0073f0d846b020966087438591fd9b3`.
- [ ] Changed files match `PR-P01_CHANGED_FILES.txt`; no unrelated deletions or new secrets.
- [ ] GitHub regression checks pass all 29 smoke suites.
- [ ] Serve the branch locally with `python3 -m http.server 8765` from repository root.
- [ ] With Playwright and Chromium installed in the test environment, run `BASE_URL=http://127.0.0.1:8765/ node tests/prp01-browser-test.js`. Set CHROMIUM_PATH only if a working Chromium executable is available. No real data is used.

## My Priorities workflow

- [ ] Blank guest Home retains existing travel cards. My Priorities is optional. Open from Home, then from More on desktop and mobile.
- [ ] Empty state and add form render. Required title/date, optional time and notes; category, importance and recurrence controls render. Travel relevance is unchecked by default.
- [ ] Add “Review electricity bill”, Financial, 2027-01-05 10:30, Monthly, High. Confirm it appears in the active list with selected metadata.
- [ ] Add “Family check-in”, Family care, 2027-01-02, no time, Weekly, Normal. Confirm chronological order, “Time not set”, distinct stable IDs.
- [ ] Edit the bill title/date/time, importance and travel relevance; save. Name changes only for that priority; other priority/trip unchanged.
- [ ] Cancel an edit and navigate away/back after declining the discard prompt; the original record remains unchanged.
- [ ] Archive a row, expand Archived priorities, restore it; archive does not delete. Delete with confirmation then test cancelling a delete.
- [ ] Invalid or blank title/date, invalid time, overlong notes are rejected. Literal HTML-like name/notes appear only as text. No unexpected script, images or policy violations.
- [ ] 320, 390, 768 and 1440 px widths; readable fields, no horizontal overflow, keyboard focus, dark mode and large text.

## Storage and security

- [ ] Old PR-014E records with no priorities load via Recover saved guest trips. Existing trip/archive, venue, visit review, memories and Travel DNA remain unchanged.
- [ ] Save a synthetic priority in a guest workspace; reload, choose Recover saved guest trips and confirm the same values.
- [ ] With data present, Continue as guest starts blank temporary session. Add a temporary priority; reload/exit and recover real workspace, confirming only real records.
- [ ] Sample/temporary changes never alter actual records. Start a new trip; priorities survive.
- [ ] A second tab's newer record is not overwritten. Simulated quota/failure restores previous in-memory state.
- [ ] Privacy & Security count includes archived priorities. Export protected backup; use existing offline decrypt utility to inspect synthetic priority data. Delete only priorities after explicit confirmation and verify travel data is preserved. On disposable profile only, test Delete all app data.
- [ ] Connected account simulation excludes guest priorities from copy/upload and blocks unexpected priority payload. In unconfigured live pilot, accounts remain disabled; no live authentication test assumed.
- [ ] Content Security Policy and discovery config unchanged; no new network requests, background services, credentials or permissions.
- [ ] P01 clearly states recurrence is metadata only; no recurring occurrences, snooze, reminders, trip-conflict suggestions or automatic transactions.

## Existing application regression

- [ ] Home, My trip day/all-days/settings, itinerary generation, manual activity/venue details, PR-014E preview/apply/cancel, Plan B, Explore, Today, Ask Companion, Travel DNA, visit feedback/retrospective, help, privacy, journey archive and recovery remain as before.
- [ ] Final manual check on desktop and mobile; after approval and merge, verify live release PR-P01. Recheck saved data through explicit recovery on the user's device. Do not overwrite actual records during testing.

## Test evidence

29/29 local smoke suites passed; syntax checks passed. Real-browser test could not launch here because the Chromium executable was missing. Run the provided acceptance test in a browser-capable environment or follow the live checklist after merge. No real account data or privacy-sensitive records were accessed.
