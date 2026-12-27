# PR-014C — Intelligent journey location and logistics (offline foundation)
Baseline: merged PR #33 on `main`, signed commit `921d119821f51a593149f8e7a831e9d89bc59337` (PR-014B). Local baseline runtime file hashes matched GitHub. This package is a changed-files overlay, not a replacement repository. Do not delete existing files or deploy as an isolated project.

## What is new
- **My Trip → Trip settings → Journey locations:** enter accommodation name and neighbourhood, arrival type (airport, railway station, bus terminal, road, other), arrival name/optional locality and transfer mode. Save explicitly.
- **Optional arrival-to-accommodation estimate:** manually enter distance in km and travel time in minutes if known. Each is optional. No automated geocoding, road routing, traffic or opening-hour claims. Both named endpoints and a specific mode are required for an estimate.
- **My Trip day view / All days:** collapsed journey locations summary with separate arrival transfer and unknown hotel-to-planned-visit distances/times (first four planned activities on the selected day in day view). An archived trip shows its saved details read-only.
- **Explore your area:** contextualise existing recommendation categories around the user’s saved locality. Exact first-component catalogue locality matches in the same covered region are highlighted and ranked after existing suitability/learning constraints. Other ideas remain general, not actual verified nearby places. A different browsed city never inherits this trip's locality.
- **Ask Companion:** responds about the saved arrival-to-accommodation leg and transparently labels manually supplied estimates. Other routes remain unknown.
- Location editing and deletion affect only this trip’s manual fields. Prior provider-ID references from PR-014B stay intact.

## Data / security
Storage key `travelCompanion.pr004.v1`, schema version 1, account config, broker, provider API settings, authentication, CSP, backup encryption, navigation shell and existing record paths remain unchanged. The optional trip-level `journeyContext` object contains only user-entered data; no coordinates, provider responses, billing or tracking. It travels with the trip through archive/reopen, deletion and backups; it stages without uploading in account mode until explicit account save. It is absent from old records and not created on load or browse.

Fields: `destination`, `stayName`, `stayArea`, `arrivalName`, `arrivalArea`, `arrivalType`, `mode`, optional `transfer` (`distanceKm` numeric 0–5000 and/or `minutes` integer 1–4320). Text fields <=120 characters, control characters disallowed. Arrival name and type must agree; arrival locality requires a named arrival. A trip destination must be saved. The destination is bound by normalized exact text (not geocoding). Changing destination makes old data inactive; replacing it requires consent. Changing any endpoint detail or mode discards old transfer values upon explicit save; a new estimate can be entered after that save. Failed or concurrent writes roll back. Existing recovery guards and sample/temporary isolation apply. Text is escaped and rendered through the existing DOM allowlist.

User-supplied details and estimates are private travel records, not verified source data; don't enter booking references, room numbers, identifiers or contact data. Guest storage is device-local, not encrypted or authenticated at rest; the existing encrypted export option remains available. Public website code is visible. No security certification is implied.

## Roadmap gate
PR-014C is intentionally the provider-independent/offline slice of the v0.6 route-context roadmap. Automatic distance/ETA, disambiguated geocoding, route matrices, live traffic and named local venue discovery remain gated by provider licensing, consent, coverage, budget and secure broker activation. Keep PR-014B.1 disabled until those gates are met. A subsequent connected routing slice can use the chosen anchors/mode without replacing existing user data; this package does not implement or activate such a connector. PR-014D intelligent source-grounded discovery and PR-014E geographic optimisation remain planned, not delivered.

## Upload
1. Create a new branch from the current merged `main`: `pr014c-intelligent-journey-context`.
2. Upload only the files in this ZIP to their exact relative paths. Use root for index and the two PR-014C markdown files, `js/` for app.js, `js/css/` for styles.css and `tests/` for test files. Existing smoke assertions are updated only for release-version cache queries, plus added mocked account staging assertions.
3. Review diff. The server, config, authentication, CI workflow and all unrelated files must remain present and unchanged. In particular `data-discovery-origin=""` and `connect-src 'none'` remain unchanged.
4. Create a pull request to `main`. Wait for the existing Travel Companion regression checks workflow and verify the accompanying manual acceptance checklist before merging. Do not activate or configure Google services.
5. After deployment use a hard refresh or fresh profile (do not clear site storage). Verify footer `Pilot release PR-014C`, then check existing trips through explicit recovery. If a blocker arises, revert PR via GitHub; do not delete data or mix runtime asset versions.

## Validation
All 25 Node smoke suites (including PR-014C and mocked account staging) and JS/MJS syntax checks passed locally. Git diff whitespace checks passed. A Chromium/Playwright browser test is provided; it must be run in an environment with a working browser. See PR-014C_TEST_CHECKLIST.md for the status and remaining device tests.
