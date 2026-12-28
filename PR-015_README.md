# PR-015 — Contextual Intelligent Companion

**Release candidate:** 28 December 2026  
**Baseline:** merged PR-UX01-06, PR #42, main commit `b587f9896e980240b7c87551b9cb8222d56453e5`  
**Branch:** `pr-015-contextual-companion`  
**Roadmap:** Intelligent Companion v0.10 (budget PR-017A–D planned)

## What changes

- Home retains its current design, trip progress, priorities and next action. A compact Companion check-in inside the existing next-action card gives stage-aware guidance and reports only the count of unresolved/partially resolved issues recorded for the current trip. New guidance respects explicit completed, postponed and cancelled trip status.
- Ask Companion displays a contextual next step and two prompts: Explain my next step and Check trip priorities. The priority response shows occurrence counts before/during/after the trip and possible entered-time overlaps, using only the existing P03 opt-in review model. No personal titles, notes or identifiers are copied into this response. Other existing prompts, issue history, retrospective and approved learning remain available.
- On Today, expand **Has something changed? Compare Plan B**. Choose a reported delay (30, 60 or 120 minutes), weather concern, unavailable venue, slower plan, access/transport concern or cost concern. This opens the existing Plan B with the selected reason, today's next/unfinished activity or a safe open slot. Check the chosen activity; no change has yet been made. Existing Today filters are respected.
- Plan B shows a brief reason-specific verification checklist. Proposed time intervals display possible overlap with opted-in, unfinished, timed priority occurrences in the trip window. The warning compares the original entered due time using a half-open activity interval. It ignores untimed commitments, does not assume commitment duration, and checks neither travel time nor actual availability. Snooze does not change the original deadline. An updated priority-time projection invalidates the old preview. Confirmation mentions overlaps when present. All existing plan choices and safeguards remain, and nothing moves a commitment or changes a booking.
- Fixed the small Explore singular/plural display (1 idea). Existing recommendation logic is unchanged.

## Boundaries and preservation

This is a local rule-based prototype. No live weather, closure, route, transport or price detection; no automatic intervention, new background task, push notification, booking or payment. New guidance is read-only. Only existing explicit and confirmed Plan B actions can change itinerary records, through the existing persistence/recovery/rollback checks. Existing storage keys, schema, backup format, account/server configuration, CSP, CI permissions and dependencies are unchanged. Context and previews are transient and current-workspace scoped. Guest priorities remain device-local and are not copied into account workspaces.

Budget work is deliberately deferred to PR-017A–D: budget setup, estimates and recorded spending, itinerary costing, option comparison, and retrospective. No new financial fields or misleading price estimates in PR-015.

## Candidate verification

- All 11 existing replaced files matched their merged main blob SHA. No unexpected deletions or modifications.
- All 34 smoke suites passed (33 inherited plus the new PR-015 suite). Dedicated suite also passed in Asia/Kolkata, America/New_York and Pacific/Auckland. JS/MJS syntax checked. Prior security tests passed; new contextual block has no network calls, storage writes or inline executable handlers.
- The new local Playwright acceptance script is included but cannot run in this build environment: the installed wrapper lacks the Chromium executable. Actual responsive layout and live behavior remain acceptance gates. No claim of a complete penetration test or proof of access to the user's personal saved records.

## Deployment instructions

1. Confirm main is still at the stated baseline. If it advanced, review and integrate rather than overwriting newer changes. Keep a protected local backup from Privacy & Security; never upload personal backup files to GitHub.
2. Create one branch `pr-015-contextual-companion` from main.
3. Extract this ZIP and upload every included file to its exact matching repository path, including README, tests and manifest. The archive is a changed-file overlay, not the full repo; do not delete other files or upload the ZIP itself.
4. Open one PR into main. Review the diff, run CI and exercise the acceptance checklist; merge only after required checks pass.
5. Allow GitHub Pages deployment, refresh the live site without clearing data, and confirm the **Pilot release PR-015** banner. Validate using disposable practice records. The roadmap PDF is reference documentation, not a deployment file.
6. Ask for post-merge validation before the next roadmap release.

## Rollback

Revert the single merge if necessary. There is no schema migration; previous UX release understands the same itinerary and priority record formats, including existing confirmed Plan B updates. Keep backups and do not clear browser storage.
