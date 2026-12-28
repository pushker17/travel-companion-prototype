# PR-P01 — My Priorities Foundation

**Release candidate:** 28 December 2026  
**Baseline:** merged PR-014E, main commit `0f6b5607a0073f0d846b020966087438591fd9b3` (GitHub PR #37)  
**Suggested branch:** `pr-p01-my-priorities-foundation`  
**Roadmap:** Intelligent Companion v0.8, section 02 (My Priorities MVP)

## Purpose and scope

Start the optional My Priorities pillar without turning Travel Companion into a super app. Users can manage responsibilities even when no trip exists. One generic priority model supports family care, bill/financial reminders, personal commitments and other tasks.

- My Priorities is accessible from a compact Home card and desktop/mobile More options.
- Add, view, edit, archive, restore and explicitly delete an entry.
- Required title (1–100 characters), category and due date; optional time (local HH:MM), optional notes (300 characters), importance (high/normal/low), repeat preference and explicit travel relevance (off by default).
- Repeat choices: one time, daily, weekly, monthly, quarterly and yearly. **P01 saves metadata only.** It does not compute recurring occurrences, mark them complete, snooze or deliver reminders. Those capabilities belong to PR-P02/P04. Trip conflict detection is PR-P03.
- Active list is sorted by recorded date/time, with importance breaking ties. Archive is reversible; delete prompts for confirmation.
- 200 total priority entries, including archives, with input and structural validation, unique IDs, escaped text, and no new network requests.

Example: add “Review electricity bill” for 5 January, with monthly repeat preference and travel relevance enabled. The app shows the recorded commitment, but does not pay the bill, create calendar events or yet deliver notifications.

## Data and security boundary

An optional top-level `priorities` array lives inside the existing version-1 local workspace (same `travelCompanion.pr004.v1` key). Existing guest records without the field remain valid and do not gain the field just from viewing the feature. New priority operations preserve all other travel fields. A new trip does not reset priorities. No schema version bump, data migration, or new storage key.

Each priority contains exactly:

`id, title, category, dueDate, dueTime, recurrence, importance, travelRelevant, notes, archived`

Dates use YYYY-MM-DD (1900–9999); real calendar dates only. A blank optional time is allowed; otherwise HH:MM in 24-hour format. No timezone conversion or recurrence expansion in this release. Date and time remain as entered.

Guest priorities are included in existing protected/unencrypted backup exports. Privacy & Security supports deleting all priorities (including archived) separately from travel records. Delete all app data includes priorities. The backup mechanism has not been changed; the application still has no backup-import feature.

Guest records use the existing stale-tab and storage-failure guards. Temporary/sample sessions remain memory-only and do not open or overwrite real guest priorities. Recovery is explicit. Local browser storage is NOT an encrypted vault; generic titles/notes only. No account numbers, credentials, health details, private family information or addresses.

**Account choice:** P01 is device-local only, pending a later explicit connected-storage review. A signed-in account sees an availability message, not guest priorities. An explicit guest-travel copy excludes the priorities field; original guest data is not modified. The account stage/save guards reject unexpected priority payloads. Authentication client, security policy, provider configuration, server/SQL and CI workflow remain unchanged. No external API, notification permission, payment or booking.

## Changed-file package: merge instructions

1. On GitHub, ensure `main` still contains the validated baseline above. If main has advanced, rebase/review the package against that newer baseline before applying.
2. Create a new branch from main named `pr-p01-my-priorities-foundation`.
3. Extract the ZIP on your device. Upload **only** its contents to the corresponding repository paths on this branch. Do not upload the ZIP itself, or create an additional enclosing folder. Keep all other repository files intact.
4. Upload/replace `index.html` at the root, `app.js` and `account.js` in `js/`, six updated smoke suites in `tests/`, and the two new tests in `tests/`. Add the three PR-P01 documentation files at the root. See `PR-P01_CHANGED_FILES.txt`.
5. Create a pull request against main; wait for **Travel Companion regression checks** to pass. Review changed files and verify no additional deletions or configuration changes.
6. Run the browser/device checklist with synthetic records. Only then approve the merge. Verify the live footer says **Pilot release PR-P01** and confirm existing saved records using your own device's explicit recovery flow.

For a local checkout, extract the ZIP into a temporary directory and copy these paths over the corresponding paths in the branch. Run:

```sh
node --check js/app.js
node --check js/account.js
for suite in tests/*smoke-test.js; do node "$suite" || exit 1; done
```

The production GitHub repository has not been changed by this package creation.

## Rollback

Before deployment, keep a protected backup of existing app data and note the current main commit. If regression occurs, revert the PR via GitHub rather than manually deleting data or clearing browser storage. PR-014E has no priority UI, so created priorities may be invisible after rollback; do not copy guest data into a cloud account while using the older release. Preserve the latest protected backup and reapply a reviewed fix. Do not clear browser storage. A source rollback is not a data restore.

## Testing status

- All 29 Node smoke-test suites (28 existing plus one new) passed locally, along with required JavaScript/MJS syntax checks.
- Existing six smoke suites have updated release/cache-version expectations; the existing account simulation additionally verifies that guest priorities are not copied or transmitted.
- New P01 smoke suite validates CRUD, validation, duplicate/limit checks, escaped rendering, legacy data, cancellation, storage rollback, stale tab, new trip preservation, temporary/sample isolation, export and deletion.
- Generated form/list/edit markup parsed against the existing allowed tags and attributes (including escaped hostile input).
- Playwright browser acceptance test is included; execution was blocked before page load by an unavailable Chromium executable. Browser/device acceptance and live deployment validation are pending.
- Account validation is simulated; no real account backend or live discovery was activated. This is not a penetration test.

## Next release

PR-P02: occurrence calculation for repeat preferences (local date/time, monthly/quarterly/yearly boundary behavior, completion, snooze and duplicate prevention). P03 links selected priorities to trip dates. P04 introduces in-app reminders in Today. Background alerts need a later permission and delivery decision.
