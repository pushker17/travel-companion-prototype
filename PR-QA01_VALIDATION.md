# PR-QA01 — quality-gate candidate verification
**Baseline:** main d5e4d4ff51a9c0b24ab6226d477c64c2adda3203, merged PR-018A/B.

## Changes
- Correct QA-BUG-001: calculate inclusive calendar days independent of device timezone/DST. Protect both 31-day trip validation and 14-day itinerary generation.
- Add tests for DST, leap/year boundary and legacy invalid-length record recovery without rewriting bytes.
- Update pilot release label to PR-QA01 and all five cache-version tokens to prqa01. Adjust exact version assertions in inherited tests and offline configuration validator only. Existing CSP, script origins, CSS, account configuration, storage key and record schema remain unchanged.
- Introduce the automated QA workflow on PRs targeting main, pushes to main and manual runs; existing regression workflow remains.
- Default to required browser mode, print named expected test outcomes and failure details, retain blocked status for missing browser.

## Local verification
Full rerun on the release candidate: see the validation report supplied with the package. The original QA-BUG-001 reproduction and expanded DST edge tests passed. Local Chromium remains unavailable; browser coverage requires GitHub Actions. Do not certify the browser gate until the job has run and evidence confirms pass. Branch protection is not changed by this package.

## Scope
No real user records, external provider or production browser storage used. Tests have synthetic fixtures only. This is not a full penetration test or real-device compatibility audit. Existing journeys with 32 dates stored by the old bug are preserved byte-for-byte on read, not silently shortened. The existing displayed itinerary cap remains 31 days; date edits must comply with the maximum. No live deployment or merge by this candidate.
