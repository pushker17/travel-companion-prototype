# PR-021D QA summary (candidate)

| Stage | Passed | Failed | Blocked | Skipped |
|---|---:|---:|---:|---:|
| Static / security | 16 | 0 | 0 | 0 |
| Smoke | 41 | 0 | 0 | 0 |
| Integration VM | 100 | 0 | 0 | 0 |
| Real browser | 0 | 0 | 55 | 0 |
| Total | 157 | 0 | 55 | 0 |

The complete required-mode runner was executed, but the browser probe could not launch Chromium. Browser tests were **not run**, not skipped or passed. No CI sign-off is claimed. The prior main verified 197/197, not the candidate. The fixed 10-asset release manifest and public CSP gate passed. The new smoke and all nine new VM cases passed; five new browser cases await CI. Local supplementary checks extracted text with unchanged PDF.js from two proposal shapes; only synthetic fixtures are included.
