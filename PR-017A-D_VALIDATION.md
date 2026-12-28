# PR-017A–D build verification — development only

Baseline: main commit 64d82ac9e49b3340d60daa3bd039fefe899f594b.
GitHub compare was identical to the validated PR-016 merge; each of the 14 existing replaced file blob hashes matched the baseline.
 
| Check | Result |
|---|---|
| Inherited regression suites | 36 / 36 passed |
| New PR-017 budget smoke suite | 1 / 1 passed |
| Total smoke suites | 37 / 37 passed |
| JavaScript syntax of new app and browser test | Passed |
| Public configuration / CSP offline readiness | Passed; account/discovery disabled, no provider called |
| Existing configured production account/provider security | Not run (services disabled) |
| Browser rendering / real mobile and desktop acceptance | Pending — Chromium executable missing in build environment; supplied local-only browser script |
| Live GitHub Pages deployment / actual saved personal data | Not run — merge by owner is pending |

All executed tests used synthetic data, not personal data. No full security or penetration-test guarantee.
  
## Baseline file hashes (Git blob SHA-1)
- `index.html`: `c1931dd51acd4ca43735b6adee4f62061e80af81`
- `js/app.js`: `7e556883ef6e49bbb8818b6ff545738b8d8b398e`
- `js/css/styles.css`: `b5324caa07255533a4a21106f294446c555ae5de`
- `tests/pr010-smoke-test.js`: `5aca053c30a847aad2c56b6fb1a2bcf6d7703682`
- `tests/pr010a-smoke-test.js`: `97b09979d6bff3ecc006ed18d2ffcb8035c0fb44`
- `tests/pr010a1-smoke-test.js`: `beafb67989086a5addcde941c40305ba18dfb76a`
- `tests/pr010b-security-smoke-test.js`: `86b64e2baf1009d3ebcdf40009b3e47a9e8fd0bb`
- `tests/pr010b-smoke-test.js`: `36a5c7212a3fc8dd5e5806a346151889662e5d53`
- `tests/pr014-smoke-test.js`: `f87d4c57427b5db99f39239ed96d1b466df679db`
- `tests/pr015-smoke-test.js`: `6d559f35c52a681e5e727c595653160da3be718f`
- `tests/pr016-browser-test.js`: `a28516499cbe4534bcd0ff88865a5f939a7d4f97`
- `tests/pr016-smoke-test.js`: `8fd2e66c891763441cd8b3005dd001bc10239e64`
- `tests/prp01-smoke-test.js`: `9c0d2e1ade4ad643f0812d71d3aa38290b8d608a`
- `tools/check-connected-readiness.mjs`: `e810bad33b015c49448d68ab6d9cfb96a3700669`
