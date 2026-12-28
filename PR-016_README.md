# PR-016 — Secure connected-services foundation (PR-016A/B)

**Release candidate:** 28 December 2026  
**Verified baseline:** merged PR-015, GitHub PR #43, main commit `d78fc33d29df7e16f4b7775b8a70e9a43f741658`  
**Suggested branch:** `pr-016-secure-connected-foundation`  
**Roadmap:** Intelligent Companion v0.10, stage 6 (PR-016A/B). One deployment overlay. No provider activation authorised.

## PR-016A — Secure readiness

- Privacy & Security → Location & account protection → **Connected services**: a compact expandable status showing configured, not connected or paused. It reports local configuration and session mode, not provider uptime, account connectivity or a live quote. There are no new navigation tabs, network calls, permissions or background monitoring.
- Existing optional destination-discovery requests are checked against the selected locality, selected category and selected/saved place references. Unknown operations, extra fields, wrong locations/categories and unselected detail IDs are denied before a request. A mismatched detail response or outdated workspace/selection/origin cannot populate the current view. The existing invite and explicit-search workflow is retained.
- The existing server-side broker reserves the full upstream-call allowance before starting an operation: one slot for region or detail lookup, two for category search. If insufficient quota remains, no partial paid lookup starts. Reserved attempts are not refunded on failure or cancellation. It rejects malformed attribution metadata and mismatched detail IDs, retains the upstream size limit and stops further requests after cancellation. Whole-operation and per-provider time limits are imposed; an HTTP disconnect cancels the active fetch. Provider calls already issued may still incur a charge.
- New **read-only** operator check:
  `node tools/check-connected-readiness.mjs --require-offline`.
  Checks the public account config, exact configured HTTPS origins, complete CSP, local scripts/styles with the current version, and no-referrer policy. Rejects inconsistent values and changes nothing; never contacts a provider or prints configuration credentials. Without `--require-offline` it can check the existing configuration tools' output in a controlled future pilot.

The broker runs on Node 20.3+ (Node 24 used for tests). Its quotas remain in-process and restart on server restart; they are not a distributed billing cap. Do not expose it directly to the internet, deploy multi-instance or treat this as production-ready.

## PR-016B — Service readiness and activation decision

| Capability | Current decision | Remaining gate |
|---|---|---|
| Optional email-code account, owner-scoped cloud workspace | Preserve existing implementation; public configuration remains blank | Provision separate test environment, verify owner isolation, RLS, OTP/rate limits, retention, recovery, deletion, privacy and support |
| Destination/place discovery | Existing broker hardened; origin remains blank, no real provider calls | Confirm licence, attribution, permitted retention/usage, restricted server credentials, per-user authentication or time-limited invite, provider/project quota, hard spend limit, monitoring and control, TLS and CORS |
| Live routes, weather and transport status | Not connected; existing manual times, estimates, curated content and stated limitations stay | Validate reliability, geographic coverage, licensing, provenance, freshness, affordability, safe failure and explicit user consent |
| Hotel/restaurant prices, comparative trip budgets | PR-017A–D offline foundation first, later connected pricing conditional | Comparable total stay/party costs, taxes, currency, availability, cancellation and source time; provider agreement and verified quotes |
| Connected AI | Not connected; PR-015 local rule-based companion remains | Decide model/provider after privacy minimisation, safety, consent, spend and reliability checks |
| Bookings, payments, continuous GPS or account linking without user approval | Out of scope | No activation from this release |

These are requirements/decisions, not verified vendor terms or vendor selection. No account creation, cloud deployment, secret creation, live network integration, billing enrolment or data upload was performed. Live activation requires a separate owner-approved gate with restricted credentials stored only on the server, independently tested access controls, durable quotas/spend alerts, provider-specific attribution and data retention approval, abuse monitoring and an emergency disable switch. GitHub Pages cannot host the broker. Do not upload keys, private data, invite codes, backups or local environment files to the public repository.

## Minor bug fix

All-days and day itinerary summary now shows **1 activity**, **0 activities** or **2 activities** as appropriate. Related Today, Home and My journeys count labels use singular when the total is one. No counts, statuses or stored records change.

## Preservation and verification

- Base was verified against current GitHub main before development. The 13 existing replaced files' blob hashes matched the merged baseline exactly.
- Existing stylesheet, visual design, navigation, local data schema and keys, account client/config, consent and backup recovery paths, PR-015 companion, My Priorities, itinerary logic and CI permissions remain intact. No storage migration or dependencies.
- 36 smoke suites passed (34 inherited plus 2 new); existing assertions retained except precise release token or corrected grammar expectations. New tests cover preflight, read-only UI, payload filtering, response isolation, saved-data preservation, quota reservation, concurrency, cancellation, attribution, response size and HTTP abort (mock provider).
- All JS/MJS syntax checks and offline readiness preflight passed. Dedicated client suite tested across three time zones.
- Real-browser acceptance script is supplied but not executed successfully in the build environment: the Chromium executable is missing. GitHub Actions, live desktop/mobile rendering and actual configured account/provider security checks remain acceptance gates. No full penetration test or access to personal saved records is claimed.

## Deployment (one package)

1. Verify main is still the stated PR-015 commit; if other changes have landed, review and integrate them rather than overwriting. Save a protected local backup from Privacy & Security, never on GitHub.
2. Create branch `pr-016-secure-connected-foundation` from main.
3. Extract the ZIP and upload every file at the matching repository path. It is a changed-file overlay; do not delete unlisted files, upload the ZIP itself, or replace the entire repository. Include README, checklist, tests and manifest.
4. Open a single PR into main. Confirm that GitHub Actions passes; check the diff against PR-016_CHANGED_FILES.txt and run the checklist locally where possible. Do not run the account/discovery configuration tools to enable live providers as part of this merge.
5. Merge, allow GitHub Pages deployment, and refresh the live site without clearing site data. Confirm **Pilot release PR-016**. Use sample mode for live checks.
6. Request post-merge validation. Budget PR-017A–D is the next feature sequence, not part of this package.

## Rollback

Revert the single PR merge if necessary. No schema migration, new saved records or backend activation is introduced. Existing protected backups remain compatible. Do not clear browser storage to roll back. If a future operator enables connected services, independently disable public origins and roll back the server deployment through the separately approved pilot process.
