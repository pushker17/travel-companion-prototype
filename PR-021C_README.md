# Travel Companion PR-021C — UI and journey simplification

**Development candidate; not merged or deployed.** Base: PR-021B, PR #51, main commit `6626fc7921aa8a18be11c62f54fb2c9b10d34007`. Date: 30 December 2026.

## Intended improvements
- Home and Today: ranked opted-in next action, earlier next activity and collapsed secondary reminders/progress; retain all existing actions and preferences.
- Budget: consolidated recorded/forecast/reserve summary; calculation, category breakdown, day and reconciliation detail expandable. Existing expense, refund, allocation and review controls remain.
- First trip: PDF or manual route accessible first; most important trip details ahead of optional budget and readiness. The existing PDF review workflow remains unchanged.
- Trip date labels derive from canonical start/end when present and valid; legacy labels retained if canonical dates absent. Incomplete or invalid canonical dates request review.
- Review: detailed trip summary expandable. Offline release version and verified public cache hashes updated.
- No new storage keys, data migrations, dependencies, external APIs or provider activation. Existing UI identity, navigation, security policies and records remain the baseline.

## Upload instructions
1. Open https://github.com/pushker17/travel-companion-prototype.
2. Check that main still contains the PR-021B baseline (commit above). If main has advanced, reconcile the changes; do not blindly replace files.
3. Create branch `pr-021c-ui-journey-simplification` from main.
4. Extract this ZIP. Upload the files in PR-021C_CHANGED_FILES.txt into exactly their original repository paths. Replace those paths only. Do not create a new enclosing folder or delete any existing files. GitHub upload retains directory paths when folders are dragged; otherwise upload each folder to its matching repository folder. The README, validation, hash manifest and CSV are reference artifacts and need not be committed.
5. Open a pull request into main with title PR-021C — UI and journey simplification.
6. Wait for both required E2E and regression/security workflows. Expected comprehensive QA: 197 passed, 0 failed, 0 blocked, 0 skipped. Do not merge on a blocked or failed case. Investigate any E2E-038 failure; the timing fix is not yet browser-proven.
7. After a green merge, verify live Pages version PR-021C and run the manual acceptance checklist on a disposable trip. If installed offline, go to Help > Install & offline and prepare the latest offline pack. Never clear storage to refresh the app.

## Scope boundary
PR-021D separately handles broader PDF field extraction and proposed allocation with explicit user confirmation. No changes to Mappls or hosting have been activated.
