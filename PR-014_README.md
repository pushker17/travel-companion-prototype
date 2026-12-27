# PR-014 — Intelligent Destination Discovery & Suitability

Baseline: freshly downloaded GitHub main, PR #28 / PR-013A (114 files, compared byte-for-byte with the verified deployed main snapshot on 27 December 2026). No repository write or deployment has been made by this package.

## What changes
- Explore now has **16 curated guides**: eight North Goa, four Jaipur, and four Lonavala-region places. The six original guides, historic identifiers, stored activity references and original public-source facts remain.
- Enter a supported trip destination to see relevant named guides on Explore, itinerary generation and Plan B. Recognised aliases are curated; unknown or multiple supported regions receive generic ideas only. North Goa is a small regional catalogue, not a claim that every Goa place is close.
- Expand **Browse all covered destinations** to manually read any guide without changing your trip destination or filtering state. Regions are collapsed. Existing categories, saved-place list, show-more pagination, navigation and discovery modes are retained.
- On a guide, expand **Visit suitability** for estimated visit duration, walking/terrain, regional seasonal guidance, source-dependent time-of-day/cost/admission references and practical tips. Display explicit unknowns. Match current interests and travelling type without demographic inference. No automatic recommendations of documented-climb guides under an explicit low-walking or step-free preference; manual add is available after confirmation. Unknown access is not a verified fit.
- Nearby discovery stays within the guide's curated region: new places versus personalised suggestions, still controlled by approved history and trip-only/future learning. Maps point to the correct locality and open externally only when requested.
- Sources include guide content review dates (legacy guide content: 2026-12-25; new summaries and region-season sources: 2026-12-27). Editorial source review is not live verification. The Jantar Mantar fee is a labelled reference from Rajasthan Tourism, not a current price; every unsourced amount/amenity is explicitly unknown. No guessed GPS, route time, parking, toilets, accessibility or open-now status.
- No additional top-level screen, storage key, account change, external service, analytics, service worker, caching strategy or paid API. Full offline support remains PR-014A.

## Upload and merge
1. In GitHub create **pr014-destination-intelligence** from the latest **main** (not a prior feature branch). If main has been independently changed after this package's source snapshot, review the differences first.
2. Extract the ZIP, open the inner `travel-companion-prototype-main/` folder. It is a complete snapshot for reference; do **not** create a nested folder in your repository. Do not mix release versions.
3. Replace these three files at their existing paths together: `index.html`, `js/app.js`, `js/css/styles.css`.
4. Upload the contents of the included `tests/` folder to the existing `tests/` folder, replacing release-coupled test fixtures and adding the two PR-014 tests. Do not upload tests in a nested tests/tests folder. The tests cover the new directory separately from recommendation cards.
5. Add the five `PR-014_*.md` documents in the repository root. Keep `js/account-config.js`, `js/account-client.js`, `js/account.js`, `.github/workflows/pr009c-security.yml`, `.gitignore`, `tools/` and all other existing files unchanged; the complete package contains their baseline copies only for reference.
6. Open a pull request: base **main**, compare **pr014-destination-intelligence**. Wait for green **Travel Companion regression checks / smoke**. The workflow already runs all tests/*smoke-test.js; no workflow or Node change is needed. If checks fail, do not merge; send the failing log.
7. Merge the verified PR, wait for GitHub Pages deployment, refresh the application and confirm **Pilot release PR-014** at the bottom. All five local asset references use `v=014`. Do not clear browser storage; use guest/sample practice or explicit recovery.
8. Check the live UI using PR-014_TEST_CHECKLIST.md and existing pilot flows. Request post-deployment verification before inviting more users.

## Regression and data protection
The existing storage key and schemaVersion remain unchanged; previous place indices and keys remain valid. A saved record is modified only by the existing explicit save flow. The new catalogue is read-only. Account configuration, CSP, privacy and auth code, backup logic, .gitignore and existing CI are unchanged. No credentials in the frontend. Additional static source-link hostnames are allowed for explicit outbound HTTPS links; no connection-src expansion. No independent production security or accessibility sign-off is claimed.

**Rollback caution:** a prior release may reject a learned exact-place preference for a newly added guide because its catalogue does not know that key. Do not downgrade the runtime or clear storage once PR-014 users start creating new guide preferences. Preserve a protected backup; if a rollback becomes necessary, repair forward or maintain catalogue/learning-key support in a compatibility fix. No old record schema migration is needed for the forward upgrade. Existing user data should not be deleted.

## Evidence
- Run `node --check` on runtime/account/tool JS and `for suite in tests/*smoke-test.js; do node "$suite" || exit 1; done`.
- 19 Node smoke suites (18 existing and one new) and seven syntax checks passed, including existing security regressions; the final package was checked without writing to GitHub.
- Real-browser test included: serve repository `python3 -m http.server 8765`; run `CHROMIUM_PATH=/path/to/chromium node tests/pr014-browser-test.js` with Playwright installed. It was attempted but Chromium executable is unavailable locally. Real-browser/physical device and GitHub post-merge checks remain pending. Supabase is deferred; simulated account isolation is covered.
