# PR-020A/B.1 — correction of PR #50, 29 December 2026

**PASS — 178/178 local automated checks, no failures, blocked checks or skipped tests.**
The original GitHub PR #50 job 162367755077 was 175/178. This document supersedes the earlier conditional validation document. The existing PR is still unmerged; this corrective package has not been uploaded or deployed.

Baseline: `pushker17/travel-companion-prototype` branch `pr-020ab-platform-offline-readiness`, exact commit `cc288a47d60639b6bb355f310f3ef921fcd8863f` (all 28 initially changed GitHub blob hashes matched the local baseline). The production PR-019 remains untouched. The same initial PR-020A/B release marker is retained because this is a pre-merge correction, not an upgrade of an already deployed PWA.

## Corrective findings
- E2E-038: asynchronous cache reinspection after keyboard reopening of Help intentionally disables the button until the safety check completes. Test waits for enabled state and still asserts data retention, default no cache and keyboard/viewport behavior.
- E2E-039: browser online reporting can be optimistic on reload. Offline navigation reads the hash-verified cached index, re-verifies its SHA-256 before adding one fixed HTML attribute to the ephemeral response; no cached HTML is mutated, CSP/headers preserved (stale content-size/encoding/validator fields removed), and the platform banner shows actual cache fallback even if navigator.onLine reports true. Reopening online clears the fallback marker. This accurately reports how the document was loaded, not continuous reachability.
- E2E-044: top-level reader module load and bundled PDF dependency load failures now give reconnect/reopen guidance independently of navigator.onLine; parser-start failures retain support/manual guidance. PDF validation for invalid, corrupt, password-protected, oversize, scanned, or excessive pages continues to use the existing messages. No PDF vendor change, no new network provider or caching scope.
- Regression tests assert actual fallback marker, online reload clearance, synthetic optimistic navigator status, failed vendor load, successful import after reconnect, unchanged original trip bytes; offline cached HTML tampering is rejected by the extended smoke test. Existing E2E-025 large fixture upload timeout extended to 30 seconds without altering its rejection or storage assertions.

## Executed QA
Command: `node tools/run-qa.mjs --browser=required`. Local Node.js 24.24.0, Playwright 1.57.0 / Chromium 143.0.7499.0, isolated loopback server (GitHub Pages project subpath); synthetic records only. Completion: 2026-12-29T09:00:21.760Z (371.4s). GitHub workflow uses repository-pinned Playwright 1.62.1; its separate required run is not yet confirmed.

| Stage | Passed | Failed | Blocked | Skipped |
| --- | ---: | ---: | ---: | ---: |
| Static | 16 | 0 | 0 | 0 |
| Existing smoke | 40 | 0 | 0 | 0 |
| Integration (VM) | 77 | 0 | 0 | 0 |
| Real browser | 45 | 0 | 0 | 0 |
| **Total** | **178** | **0** | **0** | **0** |

All existing test IDs retained. Required corrective browser results:
- E2E-025: PASS — Reject non-PDF, oversized, image-only and over-page-limit documents without data writes
- E2E-038: PASS — Default no worker or offline cache; manifest, Help controls, keyboard access and responsive layouts
- E2E-039: PASS — Explicit static shell preparation; offline full reload, recovery, navigation and existing data retention
- E2E-044: PASS — PDF parser remains lazy and online; offline import reports reconnect without mutating trips

## Preservation, security and size
- No new files removed, no storage keys, schema, record logic, preferences, account configuration, discovery settings, CSP, HTML design, CSS, worker/vendor PDF library, CI definition or dependency changes.
- Fixed 10-asset public cache (638,750 uncompressed bytes), only after explicit preparation. No caching PDFs, dynamic/private data, arbitrary URLs, or new cross-scope access. No broad network probe, new permissions or cloud activation.
- Net change across four application files: 1,744 uncompressed bytes, 648 gzip aggregate bytes. No new runtime dependencies.
- Existing recovery, cache isolation, record retention, PDF import, budget, readiness, priorities, security and responsive testing passed using synthetic records. Not a comprehensive security audit or verification of a user's personal records.
- Offline display remains informational; browser/storage support varies. Physical Android/iOS installation and production testing are pending. New PDF imports need the online reader assets; feature is not an app-store release.

## Upload only the following seven files to the existing PR #50 branch

- `js/app.js`
- `js/pdf-import.mjs`
- `js/platform.js`
- `sw.js`
- `tests/pr020-platform-smoke-test.js`
- `tests/qa/browser.cjs`
- `PR-020A-B_VALIDATION.md`

Do not create a new pull request or upload the ZIP directly. Upload each extracted file at the exact path (all directories already exist); replace the existing versions. Do not upload the separate CSV, vendor files or any data. Use the existing two GitHub testing workflows, and require all 178 checks to pass with no blocked/skipped tests. Only then merge. Check live Pages and actual devices with disposable records after deployment; do not clear browser storage. If branch or main advanced, compare before applying. See the original PR-020A/B README for pilot/rollback guidance.

The separate CSV is the final measured local test report.
