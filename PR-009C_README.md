# Travel Companion PR-009C — Security & Privacy Hardening

## Release intent
Make the public prototype safer for pilot users without changing the Classic teal design, guided first-run journey, selected-day trip navigation, Explore catalogue, appearance settings, feedback validation or assistant logic. Built from the consolidated PR-009B package, not a fresh GitHub main checkout. The current product remains a static, browser-local prototype.

## What users will see
- **More → Privacy & Security**, accessible also from the header Help menu and first-visit Welcome. Explains device-local storage and the limits of the prototype.
- **History personalisation is off by default.** Existing travel history and memory approvals are preserved. Opt in to use completed visits, saved places and individually approved lessons in recommendations; turning it off leaves current trip recommendations working.
- **Temporary session** starts with empty travel data. New travel records are memory-only and discarded on exit or reload. Existing trip records return on exit. Appearance and onboarding/tour preferences are shared intentionally; this is not an anonymous/private browser session.
- **Download backup** offers password-based authenticated encryption on the device, with a match-confirmed 12–200 character passphrase. A separate explicit confirmation is needed for plaintext export. No password or records are sent to a server. Lost passphrases cannot be recovered.
- **Delete selected records**: saved places, feedback, recorded issues, trip reviews and travel lessons. Reviews and travel lessons are independent. **Delete all** requires typing DELETE and another confirmation; removes this app's dedicated primary, preferences and old prototype keys. Other sites, devices, and downloaded backups are not affected.
- Sample mode remains isolated. Export/deletion of real records is disabled during sample or temporary mode.

## How to merge (GitHub manual workflow)
1. In [travel-companion-prototype](https://github.com/pushker17/travel-companion-prototype), ensure the last **working PR-009B** is on main. Compare any independent edits made on GitHub since PR-009B; this package is not a live main checkout.
2. Create branch **feature/pr-009c-security-privacy** from that main branch. Download and extract the ZIP; open the inner `travel-companion-prototype-main` directory. Do not upload the inner directory itself or ZIP file as application content.
3. Replace these three runtime files together at their exact existing paths:

| From extracted package | GitHub path |
| --- | --- |
| index.html | `index.html` |
| js/app.js | `js/app.js` |
| js/css/styles.css | `js/css/styles.css` |

Do not mix PR-009B/009A/older HTML and JavaScript with PR-009C. Index now refers to app.js and styles.css with cache version **009c**; inline event handlers were replaced by explicit routed actions. Existing js/data/ files are unchanged.
4. Keep the offline `tools/decrypt-backup.mjs` from this ZIP on your computer so you can recover encrypted exports. The runtime does not need this tool. It is optional to upload it to the repository along with `tests/` and PR-009C Markdown files. To use the included GitHub Actions smoke-test workflow, upload **all** `tests/`, `tools/decrypt-backup.mjs` and `.github/workflows/pr009c-security.yml` together. Review the workflow first; the default Pages site does not execute it.
5. Commit with message **PR-009C: security and privacy hardening**. Open a pull request with base main and compare feature/pr-009c-security-privacy. Review Files changed, run the checklist on a local copy/preview, verify tests, then merge. Do not upload personal backups, test exports, credentials or passphrases.
6. After GitHub Pages deployment completes, open the site and hard refresh or use a fresh private window to check the updated interface. Verify More → Privacy & Security and one complete trip/Explore/review/feedback workflow. Do not clear the saved site data on your everyday browser just to refresh. Use an isolated browser profile for destructive tests.
7. If the deployed app has a blank screen or broken buttons, do not randomly mix files: check that all three paths were replaced and both asset references in HTML contain v=009c. Revert the complete PR if needed.

## Offline recovery of password-protected backups
Use Node.js 20+ from an interactive terminal in the extracted folder:
```sh
node tools/decrypt-backup.mjs travel-companion-protected-YYYY-MM-DD.json recovered-travel-data.json
```
Use the actual downloaded filename. The utility prompts for the passphrase without echoing it and refuses an already existing output file. It authenticates and decrypts the backup locally and writes plaintext JSON to a new file. Keep it private; the prototype does **not** automatically restore this file or support in-app import. If the browser reports encryption unavailable, use a supported browser over HTTPS or localhost; there is no automatic plaintext fallback.

## Testing status
All seven Node smoke suites passed from extracted release code. This includes six prior releases and PR-009C: delegated event contracts, escaped user text, malformed/oversized/incompatible saved-data handling as applicable, local save conflicts, rollback, consent, isolation, category deletion and all-data deletion, authenticated encrypted backup round-trip, wrong password and ciphertext modification rejection.
Generated screen snapshots were independently parsed for unexpected template tags/attributes. Browser acceptance scripts are included but browser execution was blocked in the build environment because Chromium is missing. Real-browser navigation, layout and download checks are therefore pending. No live GitHub settings or deployment were changed. This is not a penetration test or security certification.

## Known constraints
- Ordinary records are stored unencrypted in localStorage on this browser origin. The encryption applies to exported backups only. A shared browser profile, same-origin scripts, browser extensions, compromised devices and anyone with a plaintext backup can expose records.
- The Content Security Policy is a meta policy for static hosting. It blocks inline JavaScript and unexpected network resource types, while retaining inline CSS for the existing UI. Same-origin scripts are still allowed. CSP is defense in depth, not a guarantee; clickjacking headers, HTTP-level policies, request controls and real accounts require a suitable host/backend.
- Cross-tab conflict checks reduce accidental overwrites; localStorage is not a transactional database. Reload other open tabs after changing consent or deleting data; previously rendered content on another tab may remain visible until reload. Backups and other browser profiles/devices are not erased.
- Do not enter real passport numbers, payment details, passwords, sensitive health information, exact home addresses or private family details in this prototype. User data in normal localStorage is not an authenticated vault.
- No authentication, authorization, server-side validation, secure cloud database, sync, remote feedback, location collection, or real AI integration is included. PR-010 is the planned authenticated backend foundation.
