# PR-019 — Proactive Intelligent Assistance

**Validated baseline:** `pushker17/travel-companion-prototype`, deployed PR-018C (#48), latest verified main `6fc16b1a6bad9a5c22dae254860b0d5db2ca56b6`.  
**Roadmap:** v0.12, bounded opt-in proactive cues and notification governance.  
**Package:** one incremental change set, not a replacement application. No merge or live deployment performed.

## User experience

1. Open **Today → Proactive assistance settings**, or **More options → Privacy & Security → Proactive assistance**.
2. Explicitly enable proactive cues. The master switch is off by default for existing and new users. Choose which of the four categories may appear. Each preference toggle is explicit and applies immediately; no booking, payment, notification permission or external service is requested.
3. When relevant, **Worth your attention** appears as one compact panel on Home and Today. Maximum four rows, one per enabled category, ordered by relative urgency. Each Review button takes you to the existing relevant screen. Today respects the existing All/Travel/Personal filter.
4. Select **Hide for today (this session)** to hide the new panel across Home and Today until the local calendar day changes, the tab is reloaded, or you switch/exit the workspace. Restore from Today or settings at any time. This doesn't snooze, complete or reschedule any underlying reminder. Turn off the master switch to disable all additional cues permanently on this browser until explicitly enabled again.
5. The existing Today reminders, itinerary warnings, budget, readiness and My Priorities remain in place even when proactive cues are disabled.

## Cue coverage and safeguards

| Category | Cue basis | Review destination |
| --- | --- | --- |
| Personal priorities | Count visible due or overdue commitments from existing priority occurrence model; existing snoozes/dismissals/archives/completion are respected. If no visible due reminders, flag future possible entered-time overlaps for explicitly travel-relevant commitments only. No titles or notes appear in the new panel. | My Priorities |
| Itinerary & review | Within seven days before a valid trip, show incomplete planned dates/times/durations. During travel, flag entered planned start times that passed, earlier pending items, planning warnings or readiness window due. Up to seven days after entered end date, suggest a trip review if not yet recorded. Never infer completion or actual progress. Explicit cancelled/postponed/completed status suppresses trip-specific cues. | My trip / Review trip |
| Trip readiness | Within seven days before/during/after trip, count existing unchecked phase-relevant tasks and, before/during, stale destination/meeting details. Group and essential tasks remain in their existing screens. No verification or check-off occurs automatically. | Trip readiness |
| Trip budget | On a valid trip within the same review window, distinguish recorded overspend, provisional estimate overrun, reserve pressure or unknown costs/payments/links/settlement. Never assume missing cost is zero or guarantee savings. | Manage trip budget |

All cues are derived from the active user's entered records at foreground render, device-local date/time and the existing models. No destination time-zone calculation or live condition monitoring. Trip-specific cues require a valid date range and destination; personal reminders work without a trip. Cues update on Home/Today navigation, existing Refresh time, browser focus or relevant local-storage events. No background timer, service worker, browser Notification API, push/email/SMS, external AI, location collection, bookings, paying bills, contacting family, or automatic record updates.

## Data & security

- Primary data key `travelCompanion.pr004.v1` and schema version 1 unchanged. No migration, new record type, new persistent document, third-party dependency, or network permission. The original PDF parser/vendor files are unchanged.
- Only five booleans are added to the existing UI preferences key `travelCompanion.ui.v1`, under `proactive`. Legacy or malformed preference objects default off. Toggle writes update only the existing preference metadata (not primary travel records). Ordinary UI saves preserve the latest stored cue preference rather than restoring a stale tab's consent. On a write error, cues are hidden in the current session and a warning states the stored preference may be unchanged.
- Sample and temporary modes have independent off-by-default memory-only controls, no writes to real cue preferences. Explicit recovery is still mandatory for saved guest records. Cues suppress when storage is unreadable/stale. Account-mode cues are deliberately unavailable; no settings or personal commitments flow into an account or sync. Existing account/discovery remains paused.
- Content Security Policy is identical to PR-018C, including existing local worker permission and blocked external connections. The new templates use existing escaping and typed dispatch; no new permissions, endpoints, secrets or executable user content.
- Existing CSS/design, nav, app shell (except cache version), server/broker, account config, PDF parser, data validation and existing QA workflows preserved. Initial app.js increases approximately 13.7 KB (~4.1 KB gzip). No new runtime assets or install requirements.

## One package, exact deployment steps

1. From the repository's current main create branch **`pr-019-proactive-intelligent-assistance`**. Confirm main still matches the baseline above; if changed, review the diff before replacing any file.
2. Extract the ZIP. Upload every file listed in `PR-019_CHANGED_FILES.txt` at its exact repository-relative path. Existing directories are already present; no new folder creation is required. In particular, upload both `tests/qa/browser.cjs` and `tests/qa/integration.cjs`, and **`tools/check-connected-readiness.mjs`** (release/cache verifier). Do not touch or upload the PDF vendor files again. Do not upload the package ZIP, separate CSV, test output, original PDFs, credentials or node_modules.
3. Create a single PR from this branch to main. Both existing workflows (Travel Companion regression checks and Travel Companion E2E quality gate) must pass in browser-required mode. Review the exact diff and verify no unrelated deletions.
4. Before merge, test using synthetic/sample records on a physical Android and iOS browser if available (settings toggles, Home/Today responsive panel, keyboard/screen-reader accessibility, hide/restore and cross-tab changes). Browser viewport simulation is not real-device certification.
5. After merge and Pages deployment: confirm footer PR-019, cue default off for a new session/browser, enable locally using disposable records, check navigation and existing PDF import, verify successful CI on final main. Do not clear site data to refresh. Then schedule PR-020A/B (platform/mobile/offline readiness).

## Local test command

```sh
node tools/run-qa.mjs --browser=required
```

The existing QA infrastructure discovers the extended integration and browser catalogs. Install the repository's pinned Playwright and Chromium using PR-QA01 README if not already available. A missing browser is a blocked gate, not a full pass. See the included validation notes and separate CSV for actual results.

## Rollback

Revert the one PR through GitHub if a defect is found. No primary record schema change; existing trip, priorities, budget, readiness and PDF imports stay compatible. Earlier software may ignore/drop the new five UI booleans on saving appearance metadata; rollback therefore disables the additional cue interface. Do not delete browser storage or modify saved trip records to roll back.
