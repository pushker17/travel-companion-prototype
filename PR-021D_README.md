# PR-021D — Intelligent PDF-to-Trip Integration

**Candidate only. DO NOT MERGE before GitHub completes all QA.**

Base: PR-021C.1, main commit `e79de069568caabd116e3367338b154283cca70f`.
Previous main workflow run 52680524541: 197/197 passed (job 163033238727).
Candidate development was offline/read-only against this source: all 84 runtime/test/configuration file Git blob SHA values matched the exact baseline. No GitHub file, branch, commit, or PR was created or changed.

## What's changed
- Existing PDF review now extracts explicit cost breakdowns and package quotes, groups selected estimates in the existing budget ledger, and automatically proposes the total allocation.
- Costs/categories/amounts are editable; optional or conflicting rows are unselected. Duplicate cost rows are consolidated/rejected; package and itemised estimates are mutually exclusive.
- The selected whole-trip costs are compared against the quote; mismatch requires acknowledgement. No assumed currency conversion, per-person multiplication, discount, extra tax, payment, or missing cost.
- Existing trip fields and activities are retained; explicitly labelled arrival / accommodation anchors are supported. Other terms are flagged as unsupported.
- A local SHA-256 fingerprint is kept with a created trip to prevent repeated imports, including renamed files. Old date/destination duplicate check remains.
- Existing local data, account/guest isolation, atomic confirmation and ten-file public offline shell remain; release marker and integrity hashes refreshed to pr021d. No change to CSP, offline caching scope, providers, or vendored PDF.js.
- Limits: 10 MB, 32 PDF pages, 60 activities and 60 cost suggestions; text PDFs only. No OCR, external analysis or raw PDF retention. Unpriced itinerary items remain unknown. Manual allocation remains editable.

## QA evidence and gate
Required runner executed: **157 passed, 0 failed, 55 blocked, 0 skipped (212 total)**.
Static/security 16/16; smoke 41/41; integration 100/100. Real-browser 0/55 (blocked by missing Chromium executable). Existing 197 cases retained; 15 new cases (1 smoke, 9 VM, 5 browser).
Supplemental local PDF.js text extraction checked two supplied layouts: one itemised quote with a discrepancy and one package-only quote. No personal PDF or real proposal values are bundled. This supplementary check is not browser-worker execution.
PDF.js vendor and existing security/offline hash validation passed. This is NOT full QA approval or real-device acceptance.

## Manual package upload — only the listed repository files
1. Download and extract this ZIP. Do not upload the ZIP itself.
2. Open https://github.com/pushker17/travel-companion-prototype. Verify main is still the stated baseline. If it has changed, stop and reconcile the changes before overlaying this candidate.
3. Create a new branch from main named `pr-021d-intelligent-pdf-to-trip`.
4. In that branch, upload the repository files listed in PR-021D_CHANGED_FILES.txt, preserving every directory path. Replace the same-path existing files, add the new smoke test. GitHub web interface: select the branch, open the target directory, Add file > Upload files, choose files for that directory only, commit to this branch. Do not put everything in repository root. The root files go to root, js files to js, tests files to tests, tests/qa files to tests/qa, tools files to tools. Do not delete unrelated files or upload node_modules, PDFs, source scratch folders, or the ZIP. The PR-021D documentation and QA CSV are for your review; uploading them is optional, not needed for app functionality.
5. Compare the branch against main. Open a pull request into main. Check changed files and expected branch base. No workflows have been changed. Required checks:
   - Travel Companion regression checks / smoke.
   - Travel Companion E2E quality gate / end-to-end (complete QA, pinned Playwright and Chromium).
6. Require **212/212 passed**, zero failed/blocked/skipped and both required workflows green. If any check fails, do not merge; send the job URL/logs for a correction. Do not weaken tests or security policy.
7. Only after reviewing and passing QA, merge manually. Then verify GitHub Pages release PR-021D; use disposable trips for itemised PDF, package-only, editable costs, mismatch, cancel, repeat import, offline preparation, airplane-mode saved trip/budget, reconnect, removal, Back and mobile/large text. Test Android and iPhone Safari separately. Never clear existing site data merely to refresh.

## Optional local validation after applying overlay
```sh
node tools/build-offline-pack.mjs --check
node tools/check-connected-readiness.mjs --require-offline
npm install --prefix tests/qa --ignore-scripts --no-audit --no-fund --package-lock=false
node tests/qa/node_modules/playwright/cli.js install --with-deps chromium --only-shell
node tools/run-qa.mjs --browser=required --report-dir=qa-results
```

## Exact upload file list
- `index.html`
- `js/app.js`
- `js/pdf-import.mjs`
- `js/platform.js`
- `manifest.webmanifest`
- `sw.js`
- `tests/pr010-smoke-test.js`
- `tests/pr010a-smoke-test.js`
- `tests/pr010a1-smoke-test.js`
- `tests/pr010b-security-smoke-test.js`
- `tests/pr010b-smoke-test.js`
- `tests/pr014-smoke-test.js`
- `tests/pr015-smoke-test.js`
- `tests/pr016-browser-test.js`
- `tests/pr016-smoke-test.js`
- `tests/pr017-budget-browser-test.js`
- `tests/pr018-readiness-browser-test.js`
- `tests/pr018c-pdf-import-smoke-test.js`
- `tests/pr020-platform-smoke-test.js`
- `tests/pr021d-pdf-budget-smoke-test.js`
- `tests/prp01-smoke-test.js`
- `tests/qa/browser.cjs`
- `tests/qa/integration.cjs`
- `tests/qa/pdf-fixtures.cjs`
- `tools/check-connected-readiness.mjs`
