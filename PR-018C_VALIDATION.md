# PR-018C — evidence and acceptance
29 December 2026 (India time). Candidate based on verified merged main 3cad2f327454d18ea10894ffd2093f422f77afae (PR-QA01 / GitHub #47).

## Automated results: PASS
The release-candidate run used `node tools/run-qa.mjs --browser=required` with a local loopback server, Playwright 1.57 and Chromium 143.0.7499.0. The repository's pinned CI Playwright version is unchanged. Test contexts were disposable with synthetic data; the workflow did not touch production storage or enable connected services.

| Stage | Passed | Failed | Blocked | Skipped |
|---|---:|---:|---:|---:|
| Static/security | 13 | 0 | 0 | 0 |
| Existing smoke regression suites | 39 | 0 | 0 | 0 |
| Integration (whole app in VM) | 65 | 0 | 0 | 0 |
| Actual Chromium browser journeys | 31 | 0 | 0 | 0 |
| **Total report entries** | **148** | **0** | **0** | **0** |

All 135 baseline entries retained, plus two new module syntax checks, a PDF-specific smoke suite, and ten new browser cases. Existing smoke suites are each one report entry containing multiple assertions. Old functionality, stored-data protection and offline configuration remain covered. The existing CI workflows must still pass on the proposed GitHub branch.

### New browser cases
- E2E-022: select real synthetic PDF, lazy-load parser only on file choice, edit and save, preserve old trip plus budget/readiness/priorities/history, include one optional quote as estimate, no original PDF retained.
- E2E-023: cancel preview or reject create; bytes unchanged.
- E2E-024: reject reversed dates and duplicate activities/trip; bytes unchanged.
- E2E-025: invalid, oversized, image-only and excessive-page PDFs; bytes unchanged.
- E2E-026: detect concurrent workspace write; preserve external change.
- E2E-027: malicious markup stays text; responsive widths 320, 390, 768, 1280 px; guarded navigation discard.
- E2E-028: synthetic quota failure; prior records and editable preview preserved.
- E2E-029: password-protected and corrupt PDFs rejected; bytes unchanged.
- E2E-030: second supported quote layout extracts dates/activities and flags conflicting return direction.
- E2E-031: sample-practice import never modifies real stored records.

The browser harness blocks unexpected external requests and fails on uncaught application errors or unexpected CSP violations. The PDF smoke suite checks parser heuristics, unknown dates/duration, conflicting totals, bounded inputs and exact vendored asset SHA-256 hashes. The separate CSV lists individual report entries; it and private source documents are not in the GitHub upload.

## Supplied itinerary samples
Separately, both previously supplied travel quote PDFs were opened locally in disposable Chromium contexts as read-only previews. The 22-page (~6.9 MB) and 17-page (~1.9 MB) samples both suggested Bali, 10–15 March 2027 and five travellers. They yielded 10 and 15 suggested itinerary items respectively; one quote estimate was detected and the second layout's contradictory return-transfer direction flagged. Desktop headless extraction was roughly 2.1 and 0.8 seconds. Both previews fit a 390 px viewport, with no uncaught application errors, unexpected external requests or CSP violations observed. Browser PDF.js font warnings did not prevent text extraction. No source document or real user record is included in this package. These observations do not prove field completeness, mobile speed or accuracy on unseen layouts. Dates, prices and details must be reviewed. Visa/entry, insurance and absent flight details remain manual checks using existing screens.

## Change and performance boundary
- No new nav item/dashboard, CSS changes, storage schema/migration, account configuration, external provider, server or workflow changes.
- Only significant security-policy change: same-origin module workers permitted via `worker-src 'self'` rather than `'none'`. All other CSP directives preserved. The worker blocks common network APIs, and parser options disable eval, WASM, worker fetch and XFA. PDF text is not rendered as HTML or links. Pinned dependency/hash/licence included. This is layered risk reduction, not a guarantee against every parser vulnerability.
- New file assets fetched lazily: 1,692,380 bytes of JavaScript (approximately 497 KB gzip). App orchestration delta 17,483 bytes (~5.4 KB gzip). New import entry point does not request the parser until file selection. No need for runtime external service or install.
- Current code limits 10 MiB, 32 pages, 60 rows, 160,000 extracted chars, 40,000 text items, 20-second parsing watchdog. No raw PDF or filename persisted; confirmed trip data follows normal workspace rules.

## Pending release gates
1. Review the intentional CSP change and pinned third-party library. Both GitHub CI checks must be green on the proposed PR, on the current main baseline.
2. Physical Android/iOS testing: file picker and cancellation, actual memory/import duration, usability/accessibility and device browser compatibility. Desktop viewport emulation is not a physical mobile, Safari, or accessibility audit. Offline extraction works with local files and same-origin code once assets are available; fresh completely offline imports are not guaranteed without a service-worker/cache plan.
3. Recheck live release and a disposable saved-data workspace after merge. No merge or deployment was performed for this candidate. Real account sync, live discovery/routing and booking/payment services are not enabled or tested.
