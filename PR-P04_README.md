# PR-P04 — Today priorities and in-app reminders

**Release candidate:** 28 December 2026  
**Baseline:** merged PR-P03, main commit `c1fed3c56e90a6e4dd26c6fc229cf67adaffbba1` (PR #40)  
**Suggested branch:** `pr-p04-today-priority-reminders`  
**Roadmap:** Intelligent Companion v0.8, My Priorities MVP / Today

## Scope

A companion should remind the user about their own commitments, not take responsibility for bills, appointments, family care or travel decisions. This release integrates personal reminders into the existing Today screen, even without a current trip.

- From Home or My Priorities, select **Today’s priorities**. During a trip, the existing travel Today entry points also show the daily priorities card, below the existing activity summary.
- The card includes due-today and overdue priorities, whether or not Travel relevance is enabled. P03's separate before/during/after travel comparison still requires explicit opt-in.
- Each card shows title (not notes), category, importance, original scheduled local date/time and overdue/due-today status. The earliest unfinished occurrence per commitment appears, including timed occurrences later today. Completed, archived and future-dated commitments are excluded. A future snooze hides the occurrence until its chosen local date/time; the panel reports the number of due-but-snoozed reminders. The original due date and matured snooze date both remain visible.
- **Mark complete** uses P02's occurrence actions and completion history; recurring commitments advance without changing the original repeat anchor. One-time completion disappears from Today.
- **Snooze occurrence** uses P02's validated local date/time inputs. Only the occurrence's reminder is delayed; the original scheduled date and future repeat dates are unchanged. Manage hidden snoozes in My Priorities.
- **Dismiss for this session** is reversible and in-memory only. It hides this exact occurrence in Today for the rest of this local day while the active workspace/journey session continues. It does not change a commitment, its history, or storage. Restore dismissed reminders restores them immediately; reload, a new local day or workspace/journey session reset also restores visibility. If the occurrence is edited, the changed occurrence is reconsidered. The original reminder remains available in My Priorities.
- Up to five cards appear initially, with remaining due items in a collapsed section. Sort by effective scheduled/snooze time, then importance, then ID. Refresh time or reopen to update statuses; no timers, background notifications or permission prompts. Use independent alarms for essential commitments.
- Same 200-priority and completion-history bounds as P02. No limit increase or schema migration.

## Preservation and security

No stylesheet changes, redesign, travel logic rewrite, dependencies, account configuration changes, API changes or new stored keys. PR-P03 comparison is unchanged; old travel Today entry rules are retained. The small new entry buttons and Today card reuse the original design system. The signed-in account workspace does not expose or sync local priorities; sample/temporary workspaces remain isolated. Account files, server files, storage keys, backup format, CSP, security settings and CI workflow are unchanged. Only explicit complete/snooze/clear-snooze actions use the existing validated persistence/rollback path. Dismiss/restore and reading the Today card do not write priority data. Untrusted names are escaped as text, notes omitted from the dashboard; malformed dispatch actions and stale occurrence dates are rejected. Existing storage conflict and recovery guards continue to apply.

No automatic payments, bookings, medical monitoring, alerts or third-party data transfers. Local browser storage is not a secure vault. No claim of comprehensive penetration testing or real-device validation.

## Verification before packaging

- All 9 existing replaced files matched their GitHub blob SHA at the merged baseline.
- All 32 automated smoke suites passed after the final change, including earlier travel, storage, account, privacy and security checks and the dedicated `tests/prp04-smoke-test.js`.
- The dedicated suite passed under Asia/Kolkata, America/New_York and Pacific/Auckland time zones.
- Application and test JS syntax checks passed. Generated Today HTML was parsed: unique associated field labels/IDs; hostile title rendered as literal text; no injected markup, private note or inline event handler.
- Automated browser acceptance script is included, but Chromium could not start because its executable is missing in the build environment. Actual responsive layout, browser interactions and deployed version remain subject to post-merge verification. See checklist.

## Merge instructions

1. Confirm `main` is still at the merged PR-P03 baseline (if newer commits exist, review/integrate rather than blindly overwriting). Keep a protected local backup from Privacy & Security; never upload personal backups to GitHub.
2. From `main`, create branch `pr-p04-today-priority-reminders`.
3. Extract this ZIP and upload every file to the **matching path** in the new branch. The ZIP is a changed-file overlay, not a full application: do not delete other files or upload the ZIP itself, and do not create a nested project directory. Preserve the exact filenames and directory structure. The manifest lists every included file.
4. Create a pull request from that branch into `main`. Run/review the existing regression workflow; merge only if green and no unexpected differences.
5. Allow GitHub Pages deployment to complete; hard-refresh the live page and check **Pilot release PR-P04**. Test with disposable sample or temporary data, following the checklist. No clearing browser data.
6. Report the merge for independent live validation.

## Rollback

Revert the merge if required rather than clearing data. P04 persistence uses the existing P02/P03 format, so P03 remains compatible with completion and snooze updates made by P04. Dismissals never persist. Preserve backups. As before, do not downgrade directly to P01 if P02 occurrence history exists.
