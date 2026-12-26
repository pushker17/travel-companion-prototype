# Acceptance checklist — before merging / after Pages deployment

Use a separate browser profile or a private window and fictitious travel information. Back up genuine records before testing if present. Do NOT delete your real browser data to run the checklist.

## Local automated regression checks
From the extracted inner folder (Node.js 20+):
```sh
node --check js/app.js
node --check tools/decrypt-backup.mjs
for f in tests/*smoke-test.js; do node "$f" || exit 1; done
```
Seven smoke suites passed in the packaging environment. Browser tests are separate:
```sh
python3 -m http.server 8765
# From another terminal, with Playwright and a working Chromium installed:
node tests/pr009c-browser-test.js
node tests/pr009b-browser-test.js
```
A local localhost URL is needed for Web Crypto secure-context features. Browser execution was blocked by missing Chromium in the build environment; complete these checks before merging. The browser tests can also use BASE_URL for an HTTPS preview. Do not execute destructive tests against real records.

## Manual pilot acceptance
- [ ] Fresh browser loads Welcome, not just header/footer; no script errors. Select each intent and complete guided tour, pause/resume, use Help; check Desktop/Mobile More.
- [ ] Confirm a working baseline trip remains after upgrade: days, All days, setup, generated itinerary, add/edit/delete, place saving and guided reviews/feedback. Appearance/dark mode/text size remain usable.
- [ ] More → Privacy & Security opens on both desktop and mobile. Default consent OFF even for older approved memories. Enable it, check Nearby recommendations and Ask Companion; switch OFF and confirm current interests still work and saved memories remain. Reload to verify the saved preference.
- [ ] Enter Temporary session and add an activity, saved place or feedback record; it stays in that session only. Real records are restored on exit; reload while temporary discards them. No saved-record deletion/export while temporary/sample.
- [ ] Enter a benign HTML-looking trip name such as `<em>My trip</em>`; verify it renders as literal text and all navigation works. Console must not report CSP failures or blocked view structure.
- [ ] Download a protected backup with a chosen test passphrase. Mismatched/short passphrase is rejected; password is cleared when the modal closes; no plaintext is downloaded automatically. Use the offline tool to decrypt, test a wrong passphrase, and retain only the sample ciphertext or delete test files.
- [ ] Explicit advanced plaintext export displays a warning and requires confirmation.
- [ ] Create dummy feedback/review/lesson, cancel selective deletion (unchanged), then delete only feedback. Other records remain. Confirm input clearing on new feedback/review and validation of required fields.
- [ ] Try all-data wipe with incorrect confirmation (nothing changes), then exact DELETE and cancel the confirmation (nothing changes). With dummy records only, confirm both; verify empty trip state and preferences reset. Reload and confirm no saved records.
- [ ] With two test tabs, edit and save records in first, then attempt a conflicting change in stale tab; stale write is blocked and reload shows newer data. Reload all tabs after consent/deletion.
- [ ] Responsive check at 320, 390, 768, 1440 px and increased text size: no clipped controls or horizontal page scrolling.
- [ ] Verify browser network panel: app makes no external API/AI requests. Map/source links open only on action; those external websites have separate policies.
- [ ] GitHub deployment has v=009c for both scripts and CSS. Protect main, review optional workflow, require checks as available, confirm HTTPS, no sensitive records or secrets in Git history.

## Release gate
Only merge when the review branch/preview is functional. After Pages deploy, repeat critical checks. If a regression appears, revert all three runtime files together via a revert PR; do not mix releases. PR-010 real-account work is blocked until architecture and ownership rules are agreed.
