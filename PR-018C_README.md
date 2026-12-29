# PR-018C — lightweight PDF itinerary import

**Validated baseline:** `pushker17/travel-companion-prototype`, merged PR-QA01, main `3cad2f327454d18ea10894ffd2093f422f77afae` (PR #47).  
**Scope:** one optional local import within existing trip settings. No deployment, merge, live provider activation, new tab, separate account screen, OCR, cloud AI, booking, payment, or storage migration.

## User flow

1. Open **My trip → Trip settings → Trip details → Import itinerary (PDF)**.
2. Pick a readable text-based itinerary PDF. The PDF reader starts only after selection.
3. Inspect the proposed destination, trip dates, traveller count and day-wise items. Expand **Edit item** to correct day, title, category, time and duration; uncheck unwanted items. Labels identify source pages. Correct any uncertainty or conflicting instructions; not all PDF formats or fields are recognised. Missing time/duration remains unknown. Visa/entry rules, insurance, inclusions/exclusions and missing flight details are not interpreted or automatically verified; check them manually in the existing readiness and trip screens.
4. An optional accommodation anchor is provided only when a single stay is clear. Multiple stays may be represented as itinerary items. When a clearly labelled quoted total is found, the optional budget section lets you enter your own allocation and add that estimate **once**, not as money paid. Avoid counting included components twice. Any remaining item costs must be entered through the existing budget feature.
5. Select **Create new trip from review**, then explicitly confirm. This uses the existing trip and activity shapes, atomic record write and archive pattern. The active trip and activities are archived with their associated records intact if present. Your priorities, memory, existing archive and other workspace records remain unchanged. The new ordinary trip is editable in the existing UI.
6. Cancel without saving at any time; Back/navigation asks before discarding an unsaved preview. Duplicate destination/date trip and duplicate included items on one day are rejected. Invalid fields, stale storage, cancelled confirmation and failed writes must leave saved records intact.

## Deliberately small scope

- Text PDF, max 10 MiB, 32 pages, 60 suggested items; bounded extracted chars/item counts and 20-second reader watchdog. Scanned/image-only, password-protected, invalid and over-limit documents are rejected with a manual entry fallback.
- PDF.js 5.6.205 is pinned and self-hosted under `js/vendor/pdfjs-5.6.205/` with upstream Apache-2.0 licence and SHA-256 hashes. No deployment-time dependency installation and no CDN. The vendored parser and worker plus import module add ~1.69 MB uncompressed (~497 KB gzip) only when a PDF is selected. Initial app.js delta is 17,483 bytes (~5,381 bytes gzip); normal UI assets and CSS are unchanged beyond release cache markers and the small import entry point.
- No original PDF or filename is stored, uploaded or sent to another service. Suggestions filter apparent URLs, emails and long contact-like numbers in item titles, but a PDF can contain personal information; review before saving. Confirmed trip fields become normal workspace records and follow existing storage/backup/account rules. No automatic account sync is added.
- **Security review required:** `worker-src 'none'` becomes `worker-src 'self'` to use a dedicated same-origin module worker. All other CSP directives are unchanged (including `connect-src 'none'`, `script-src 'self'`, `script-src-attr 'none'`, no external/inline script permission, no data/blob workers). Worker network APIs are disabled as defence in depth. PDF.js options disable eval, WASM, worker fetching, XFA and font rendering; no PDF links/HTML are rendered. This is not a formal sandbox or a penetration-test guarantee. Maintain the pinned dependency and review security fixes.
- Existing public account/discovery configuration and broker remain gated; no remote requests are introduced. No new permanent storage key or version migration.

## Deploy one package

1. Check your repository: https://github.com/pushker17/travel-companion-prototype. From current main, create branch **`pr-018c-pdf-itinerary-import`**. If main has changed since the validated SHA, inspect conflicts before replacing anything.
2. Extract the ZIP and upload **every file listed in PR-018C_CHANGED_FILES.txt** to the same repository-relative path, replacing like-named originals. Do not upload the folder itself or the ZIP. Paths in the manifest are relative to repo root. GitHub web upload supports a group of files into each existing directory; create the new `js/vendor/pdfjs-5.6.205/` path and place all four vendor files there. Do not rename `.mjs` files to `.js`. Include **both tools files** and **both tests/qa files**; otherwise release checks may fail.
3. Raise a single pull request from `pr-018c-pdf-itinerary-import` to `main`. Review the diff: no CSS, server, config, storage migration, workflow or old data file modifications. Only the listed files change. Current workflows automatically test the PR. Do not upload the roadmap PDF, separate test report, original itinerary PDFs, node_modules, credentials or QA runtime artifacts.
4. Wait until the existing smoke workflow **and** Travel Companion E2E quality gate are successful; inspect the browser-required summary. Review the CSP change and vendor hashes. Test on a physical Android and iOS browser if available (file chooser, narrow-screen preview and cancel, import speed/memory, accessibility). Do not merge if checks are failed, blocked or skipped.
5. After you merge, GitHub Pages should show PR-018C after refresh and deploy. Verify from the published app, preferably on a browser with disposable test data, before moving to PR-019. Do not clear site data to refresh; hard refresh or open a separate testing profile. Existing local saved data is not migrated. Only a new-trip confirmation should archive the old trip.

## Local QA

From repo root, use the existing QA runner and pinned Playwright configuration:

```sh
npm install --prefix tests/qa --ignore-scripts --no-audit --no-fund --package-lock=false
node tests/qa/node_modules/playwright/cli.js install chromium --only-shell
node tools/run-qa.mjs --browser=required
```

If needed on Linux install the browser with `--with-deps chromium --only-shell`. For an installed Chromium executable use `CHROMIUM_PATH`. Inspect `qa-results/summary.md` and `test-results.csv`. The consolidated E2E suite retains its earlier cases and adds PDF cases; historical smoke suites are retained. Test updates to exact release/CSP/cache expectations reflect this release, not removal of previous controls. See PR-018C_VALIDATION.md for evidence and acceptance limitations.

## Rollback

If a defect is confirmed, stop rollout and revert the PR through a new GitHub PR. Because there is no schema change, confirmed imported trips use existing trip/activity fields. Do not delete localStorage or remove backups. Recheck a disposable workspace after rollback; an imported item with unknown duration may be displayed under the previous release's default planning conventions.
