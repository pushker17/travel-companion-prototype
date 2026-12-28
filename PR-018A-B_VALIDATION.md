# PR-018A/B development verification

Baseline: main commit a328969b76ca9d8a5217335ac7cf25eb86ed4489.
GitHub compare confirmed main was identical to the validated PR-017A–D merge; each of the 15 existing replacement file blob hashes matched the baseline.
 
| Check | Result |
|---|---|
| Inherited regression suites | 37 / 37 passed |
| New PR-018 readiness and budget-UX suite | 1 / 1 passed |
| Total smoke suites | 38 / 38 passed |
| New app, browser test and readiness checker syntax | Passed |
| Public configuration / CSP offline readiness | Passed; account/discovery disabled, no provider called |
| Live browser acceptance / mobile and desktop rendering | Pending — Chromium executable missing in build environment; supplied local-only browser script |
| Live deployment / actual saved personal data | Not run — owner merge pending |
| Production accounts, group sharing, live services | Not run or enabled; no sharing functionality introduced |

Tests used synthetic records only, not personal data. No full penetration test or guarantee of all production conditions.
  
## Baseline file hashes (Git blob SHA-1)
- `index.html`: `9b27b3df7167063844a6d0d1a3f45b2b154cf508`
- `js/app.js`: `124681b970c754b86674696708ca96e30c9175cd`
- `js/css/styles.css`: `341036b956de454d59b736bb785ae9871b9c8ab1`
- `tests/pr010-smoke-test.js`: `0773e6f83a960d505b8adf3a85d1e311d99f2c7d`
- `tests/pr010a-smoke-test.js`: `746d7a1945cabe696e98081564af05bb0148dcf4`
- `tests/pr010a1-smoke-test.js`: `b85a6bce8d10fe671de6b868c59e6c0beaa5c598`
- `tests/pr010b-security-smoke-test.js`: `7833e6e68cd6b9aebefbc52d4bfe1bc1931570d3`
- `tests/pr010b-smoke-test.js`: `7ebf7d4c15b85bd70028b97b136faecc51b932b8`
- `tests/pr014-smoke-test.js`: `d0b9fec7a0e3738b2f5837f4e37a666fc529f5cf`
- `tests/pr015-smoke-test.js`: `4254f1dbe872771579c569fc82e942a6ad48bf30`
- `tests/pr016-browser-test.js`: `d5a8895e4ed79453b41b054ed749e14deaed0d66`
- `tests/pr016-smoke-test.js`: `b9c7c52e5cdb85a6bc92c659e2485d80c8996390`
- `tests/pr017-budget-browser-test.js`: `88ae0744604befe54e4bb33b01a5a19dafec23df`
- `tests/prp01-smoke-test.js`: `e2909a6f9192aef1189354fc6e2346d7ef1aeb35`
- `tools/check-connected-readiness.mjs`: `95c79f074dba9167018e516652f62f8e9a12aa20`
