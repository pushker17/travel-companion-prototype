# PR-020A/B — conditional candidate validation, 29 December 2026

**FULL RUN PENDING — do not merge until GitHub required QA passes.**
Baseline: deployed PR-019 commit `964ee0b5061a27046013e2a1e3ce4d24c5cd80d5`.
No repository writes, production validation, or device certification.
Executed checks and scoped evidence:

| Stage | Passed | Failed | Blocked | Skipped |
| --- | ---: | ---: | ---: | ---: |
| Static | 16 | 0 | 0 | 0 |
| Existing smoke | 40 | 0 | 0 | 0 |
| Integration (VM) | 77 | 0 | 0 | 0 |
| Real browser | 8 | 0 | 37 | 0 |
| Total | 141 | 0 | 37 | 0 |

The final candidate passed all 133 static, smoke and integration cases. All eight new Chromium scenarios passed across targeted runs; six passed before the final Help status correction, and the affected eviction/reconnection cases were retested after correction. The complete final browser run is not certified. The separate CSV states each result and the provenance of targeted evidence. No assertion that all 178 checks passed or that the release is ready to merge.

## Preservation and scope

- PR-019 app design, storage keys and schema retained. No data migration, personal record caching, connected provider activation, dependency, CI-permission, account configuration, or PDF vendor change.
- Exact existing CSP retained; opt-in fixed SHA-256 verified shell only (10 public files, 638,055 bytes uncompressed).
- Corrected stale offline status after browser cache eviction when Help reopens.
- Offline cache is not a backup. Fresh PDF imports need internet. Android/iOS actual installability and physical-device pilot remain pending; PWA-first, not a native store release.
- Upload one ZIP on a new branch and run both existing required GitHub workflows; do not merge until every check has passed. After deployment, verify Pages assets and real-device pilot per README. Do not clear site data.

## Cases requiring attention
- E2E-001: blocked — Final full regression still running; result not confirmed.
- E2E-002: blocked — Final full regression still running; result not confirmed.
- E2E-003: blocked — Final full regression still running; result not confirmed.
- E2E-004: blocked — Final full regression still running; result not confirmed.
- E2E-005: blocked — Final full regression still running; result not confirmed.
- E2E-006: blocked — Final full regression still running; result not confirmed.
- E2E-007: blocked — Final full regression still running; result not confirmed.
- E2E-008: blocked — Final full regression still running; result not confirmed.
- E2E-009: blocked — Final full regression still running; result not confirmed.
- E2E-010: blocked — Final full regression still running; result not confirmed.
- E2E-011: blocked — Final full regression still running; result not confirmed.
- E2E-012: blocked — Final full regression still running; result not confirmed.
- E2E-013: blocked — Final full regression still running; result not confirmed.
- E2E-014: blocked — Final full regression still running; result not confirmed.
- E2E-015: blocked — Final full regression still running; result not confirmed.
- E2E-016: blocked — Final full regression still running; result not confirmed.
- E2E-017: blocked — Final full regression still running; result not confirmed.
- E2E-018: blocked — Final full regression still running; result not confirmed.
- E2E-019: blocked — Final full regression still running; result not confirmed.
- E2E-020: blocked — Final full regression still running; result not confirmed.
- E2E-021: blocked — Final full regression still running; result not confirmed.
- E2E-022: blocked — Final full regression still running; result not confirmed.
- E2E-023: blocked — Final full regression still running; result not confirmed.
- E2E-024: blocked — Final full regression still running; result not confirmed.
- E2E-025: blocked — Final full regression still running; result not confirmed.
- E2E-026: blocked — Final full regression still running; result not confirmed.
- E2E-027: blocked — Final full regression still running; result not confirmed.
- E2E-028: blocked — Final full regression still running; result not confirmed.
- E2E-029: blocked — Final full regression still running; result not confirmed.
- E2E-030: blocked — Final full regression still running; result not confirmed.
- E2E-031: blocked — Final full regression still running; result not confirmed.
- E2E-032: blocked — Final full regression still running; result not confirmed.
- E2E-033: blocked — Final full regression still running; result not confirmed.
- E2E-034: blocked — Final full regression still running; result not confirmed.
- E2E-035: blocked — Final full regression still running; result not confirmed.
- E2E-036: blocked — Final full regression still running; result not confirmed.
- E2E-037: blocked — Final full regression still running; result not confirmed.
