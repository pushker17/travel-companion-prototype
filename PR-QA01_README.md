# PR-QA01 — automated end-to-end quality gate
**Baseline:** merged PR-018A/B, main `d5e4d4ff51a9c0b24ab6226d477c64c2adda3203`  
**Package type:** consolidated QA infrastructure and targeted QA-BUG-001 calendar-date fix. The only production logic change is inclusive date counting; the release label and cache versions are refreshed. Account configuration, CSS, storage schema, server broker and existing security workflow are unchanged.

## Why this is useful
One command runs the existing feature/security regressions, application syntax/configuration checks, new positive and negative whole-application integration cases, and actual Playwright browser journeys. It does not stop at the first failing test. It produces machine-readable and human-readable reports. The existing regression workflow stays in place.

### Coverage
| Stage | Entries | Purpose |
|---|---:|---|
| Static/security | 11 | Syntax, offline public configuration and CSP |
| Existing regression suites | 38 | All existing `tests/*-smoke-test.js`, including itinerary, discovery, learning, priorities, security, backup, broker, UX, budgets and readiness |
| Whole-app logic integration | 65 | 13 positive; 52 negative/edge cases; real app.js in a synthetic VM, not a browser |
| Real Chromium E2E | 21 | 10 positive; 11 negative; UI interactions, persistence, archive/reopen, records, privacy, responsive widths, and network/error checks |
| Total report entries | 135 | Counts old suites as one entry each; the suites contain multiple assertions |

The logic budget calculation case includes 250 reproducible generated ledgers, comparing actual application results with independent integer arithmetic. Tests run against a clean synthetic workspace. The browser suite creates a new context for each case, fixes the clock, blocks external requests, rejects unexpected dialogs, watches JavaScript errors and CSP violations and uses a temporary local HTTP server. It never reads or writes production or a user's existing browser profile. Connected services remain offline; existing synthetic/mock tests cover configured-provider boundaries but no real provider is activated.

## One package: how to deploy
1. Confirm the target repository is `pushker17/travel-companion-prototype` and use the latest main as your starting point. Current validated base is the commit above; review subsequent changes instead of blindly overwriting.
2. Extract this ZIP. Create a new branch `pr-qa01-release-quality-gate` from main. Upload the files at **exact repository-relative paths**, including the hidden `.github/workflows/qa-end-to-end.yml`. Existing files listed in the manifest also include app.js, index.html, the offline configuration verifier, and historical regression tests whose exact release/cache assertions were updated. The existing .gitignore has a small addition to exclude generated QA reports. Do not upload the ZIP itself, a node_modules directory, local test reports, real data, or secrets.
3. Create one PR from that branch to main. The existing regression workflow and new **Travel Companion E2E quality gate** run on PRs targeting main. The new workflow also runs on pushes to main and can be launched manually from Actions > Travel Companion E2E quality gate > Run workflow (once the workflow is on the default branch).
4. Inspect Actions > workflow run > end-to-end > Summary, plus the named case results in the step log. A missing browser is a blocked test, not a pass.
5. **QA-BUG-001 is corrected in this candidate.** INT-011 remains a real regression, with extra calendar/generation boundaries. Do not merge until the full browser-required gate is green; a missing browser is not a pass.
6. If desired, configure GitHub branch protection/rulesets so the existing smoke check and new end-to-end job are required before merge. This package adds workflows only; it does not itself change repository branch protection, merge main, or configure external services. Once merged, the app footer should show PR-QA01.

## Local execution
Prerequisites: Node.js 22+ (tested on Node 24), npm, supported Playwright Chromium installation. From the repository root:

```sh
npm install --prefix tests/qa --ignore-scripts --no-audit --no-fund --package-lock=false
node tests/qa/node_modules/playwright/cli.js install chromium --only-shell
node tools/run-qa.mjs --browser=required
```

On Linux, if browsers need system libraries, use `install --with-deps chromium --only-shell` (the workflow does this). To use a preinstalled Chromium binary, set `CHROMIUM_PATH` to its absolute executable path. The Playwright package version is pinned; package/binary installation was not verified in the restricted local environment. Browser-required mode fails the gate when the browser is missing. The runner defaults to browser-required mode. To intentionally run logic-only checks, use `--browser=off`. To attempt the browser without a missing-binary gate failure, explicitly use `--browser=auto`; report will be PARTIAL if the browser cannot start. Neither mode is full E2E evidence.

Reports are written to `qa-results/` (ignored by Git), or a directory specified with `--report-dir=PATH`:
- `summary.md`: counts, headline conclusion and failed/blocked case details.
- `summary.json`: full named case results, stage, status, duration and failure evidence.
- `test-results.csv`: sortable per-case result list.
- Per-suite logs (including browser probe and, when run, browser acceptance output).

Exit code 0 means no failing checks in the selected mode; in required mode all cases must run and pass. Exit code 1 means failure or required browser coverage blocked; exit code 2 means invalid command options. User-created local reports are not uploaded by this workflow; the Actions job exposes the summary and log. Tests are static/VM/real-browser combinations; a browser case is not interchangeable with a VM case.

## Maintenance for new PRs
Add new scenario IDs with explicit expected results, test both valid and invalid data, and assert old records are unchanged when a write is rejected. The runner automatically discovers future top-level smoke suites using the existing filename convention; add cases to the two QA scenario files for cross-module and UI workflows. Legacy per-release browser scripts remain in the repository; the gate uses one current consolidated browser suite rather than blindly treating outdated selectors or exact release strings in historical scripts as a product defect. Update fixtures if a documented schema changes. Keep synthetic dates and timezone testing, no personal data or remote-provider calls.

This is an initial comprehensive regression foundation, not proof of absence of every possible defect. Real device and Safari/Firefox coverage, accessibility audit, actual account authentication/sync against a secure test tenant, live discovery providers, network laboratory, load and penetration tests are future gates when applicable.

## Calendar correctness and compatibility
The 31-day saved-trip limit and the 14-day automatic generation limit now use inclusive civil-date arithmetic using UTC midnight representations of **validated date strings**, not elapsed local hours. Existing stored records are not rewritten. Legacy trips saved beyond the maximum are still recoverable and viewable; the existing 31-day itinerary render cap remains, and the next explicit date edit must meet validation. No migration, deletion or configuration change occurs automatically. New tests cover spring/fall DST, leap day, year boundary, several device timezones, 14/15 and 31/32-day limits, with both valid writes and rejected actions preserving existing data.
