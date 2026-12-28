# PR-UX01–06 — Understand at a glance

**Candidate:** 28 December 2026  
**Baseline:** merged PR-P04, main commit `7b41b52bafd3f03eaea258b3e5819a969fbd75b5`  
**Branch:** `pr-ux01-06-at-a-glance`  
**Roadmap:** Intelligent Companion v0.9

One changed-file overlay, one branch, one pull request, one deployment. No six separate PRs. This is an incremental UX enhancement, not a replacement design.

## Scope

- **UX01 Smart Home:** early attention counts and departure countdown; direct Today and My Priorities links; grouped More navigation. Home deliberately shows personal counts rather than names and notes.
- **UX02 Daily agenda:** Today combines travel activities with due/overdue priorities and All / Travel / Personal filters. Original trip next action, Plan B, full date lists and priority actions remain accessible. Chronological order, overdue first; unspecified times are not invented. Extra personal rows remain expandable.
- **UX03 My Priorities:** compact groups for needs attention, upcoming and snoozed; completed and archived sections collapse. Completion and edit remain direct; history, notes, snooze, archive, restore and delete are available via More details and actions. Add form shows core schedule fields first; optional fields remain accessible.
- **UX04 Trip and Explore:** trip stage, planned activity and planning warning counts; primary activity filters and expanded existing filters. Original itinerary, destination, suitability and learning logic unchanged.
- **UX05 Retrospective:** optional one-page quick review; existing guided review remains the default. Same fields, validation, draft and learning-consent behaviour; visit review accessible.
- **UX06 Responsive and accessible layout:** existing colour/theme and UI tokens; local CSS additions, responsive grouping, wrapping, focus indicators, reduced-motion rules and 44px controls on new surfaces. Existing five primary mobile tabs retained; Today is also in the mobile More menu.
- **Bug fix:** old Today snooze confirmations no longer survive navigation, refresh or other priority-management updates and misleadingly imply a current snooze. Session dismissals retain their original model.

## Preservation and security

No new data fields, storage keys, schema changes, network requests, dependencies, server changes, CSP changes or account changes. Device-local data and workspace boundaries, backup and recovery, access and mutation guards, recurrence history, original travel functionality and explicit consent remain intact. New view preferences are transient; read-only navigation and filters do not persist data. Personal titles, including hostile markup, use existing escaping. The prototype does not provide background notifications, payments, medical monitoring or bookings.

The replaced files were compared to their merged main blob IDs before work. The build environment cannot run Chromium because its executable is missing. The included real-browser acceptance script remains to be exercised; no claim of a complete visual, device or penetration test.

## Deployment

1. Check main is still at the stated baseline. If main has advanced, integrate/review changes rather than overwriting newer work. Keep a protected local backup from Privacy & Security; never upload a backup or personal data to GitHub.
2. Create **one** new branch, `pr-ux01-06-at-a-glance`, from main.
3. Extract the ZIP. Upload all files from it at their exact matching repository paths (manifest included). Do not upload the ZIP itself, create a nested project directory, or delete existing files. This is not a complete repository replacement.
4. Open **one** PR from this branch into main, review the diff and run the existing CI. Run the new dedicated Node suite as well, and exercise the browser/device checklist before production merge where possible.
5. Merge only after required checks and acceptance. Allow GitHub Pages to deploy. Hard-refresh and confirm the banner says **Pilot release PR-UX01-06**; do not clear site data.
6. Test with sample or temporary records, then request independent post-merge live validation. The roadmap PDF is reference documentation, not a deployment file.

## Rollback

Revert the single merge if necessary. Existing priority and travel record formats, backup formats and storage keys have not changed; PR-P04 remains compatible with persisted records. Do not clear browser storage. Preserve local backup and any new user-entered records.
