# PR-021B - Cross-functional intelligence

**Baseline:** verified main commit `a5c07323a70c0b5c441e0e462b141d512f66a37a` (PR #50, PR-020A/B + .1).
**Status:** candidate only. 142 local tests passed; 47 real-browser cases blocked by unavailable local Chromium; 0 failures or skips. Merge only after required GitHub CI passes all 189 cases.

## Changes
- Ask Companion handles budget questions using the existing integer-minor-unit ledger. Allocation, net spend, remaining recorded allowance, known forecast, projected shortfall, reserve and missing/unsettled amounts are distinguished. Plan B cost concern shows the same context. Comparable user-entered quotes are not live prices or prices for generated ideas.
- Upcoming activity selection uses valid trip dates plus time, not time alone. Elapsed, untimed, unmatched and inactive records are not called upcoming; no status changes are inferred.
- Explicit focus uses the existing read-only prioritisation rules, opted-in priorities, readiness, timing and budget. Existing automatic cues remain opt-in; paused/disabled categories and snoozed/dismissed priorities are respected.
- No new tab, storage key, schema, dependency, network permission or provider activation. CSS, PDF parser, account configuration, ledger model, stored records and existing UI are retained. New public release token `pr021b` keeps cache versions separate; fixed public asset hashes refreshed.

## Upload steps (do not replace the repository)
1. Ensure main still points to the verified baseline above. If main has changed, do not apply the package without rebasing and testing.
2. Create a GitHub branch from main named `pr-021b-cross-functional-intelligence`.
3. Extract this ZIP locally. On the branch, upload/replace **only** the files listed in PR-021B_CHANGED_FILES.txt, retaining each exact relative path. Use one commit or ensure all commits are included before opening the PR. Do not put js/app.js at the root. No deletions.
4. Open a pull request to main (do not merge yet). Check both existing workflows: Travel Companion regression checks and Travel Companion E2E quality gate. The latter must report 189/189 passed, zero failed/blocked/skipped.
5. Once validated, review diff and merge. Verify Pages deployment, PR-021B release marker, Ask budget and Plan B, itinerary chronology and focus. Use disposable records, not your own real trip.
6. If Help > Install & offline use reports incomplete or old offline files, reconnect, remove **only** the offline public files through Help, close app windows, reopen online and prepare again. Do not clear browser storage. Verify airplane-mode reopen/reconnect using disposable records.

## Quick acceptance example
INR 40,000 allocation, INR 5,000 net paid, INR 42,000 forecast, INR 2,000 reserve:
- Recorded balance INR 35,000
- Projected over allocation INR 2,000
- Reserve-adjusted shortfall INR 4,000
- Unknown amounts stay unknown; generated Plan B ideas are not priced.
Reviewing the budget and Plan B preview does not change records. A past planned activity cannot appear as upcoming on Home or Ask; earlier starts remain planned pending explicit user status. Ask "What should I focus on next?" to check a ranked recommendation.

## Out of scope
PR-021C Budget and journey UI consolidation; PR-021D intelligent PDF extraction, review and auto-population; provider activation; physical iPhone testing. These remain roadmap items.

PR-021B_VALIDATION.md and PR-021B_Test_Results.csv are for review, not required repository files. Do not upload personal test records, secrets, or files outside the changed-file list.
