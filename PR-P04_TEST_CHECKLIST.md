# PR-P04 validation checklist

Use disposable synthetic data in a temporary or sample workspace, not real medical, family or payment information. Keep the existing guest backup untouched.

## Automated checks (completed)

- [x] All 32 smoke suites pass, including P01/P02/P03; account, local state, backup, storage recovery and security regressions.
- [x] Dedicated P04 tests: Today with/without a trip, overdue/date filters, same-day later times, snooze maturity, recurring history, stale/malformed dispatch, completion, snooze, dismissal and restoration, storage quota rollback, stale-tab protection, account/guest/sample isolation, HTML escaping, unrelated records unchanged.
- [x] P04 tested in Kolkata, New York and Auckland time zones.
- [x] Compare GitHub blob SHAs of 9 replaced files with merged P03; app syntax and generated HTML structure verified.
- [ ] Real browser acceptance (test included; Chromium executable unavailable in build environment).

## Browser/UI acceptance (after merge)

1. Refresh deployed app; Pilot release PR-P04 appears. Confirm existing Home, navigation, styles, saved-trip pages, My Priorities records and repeat history still work.
2. With no trip, click Today’s priorities from Home and My Priorities. Today displays the existing no-current-trip message and a Personal priorities today card. Refresh time is available. With an active trip, verify old trip Today actions, progress, guide links, Plan B and the priorities card.
3. Add synthetic financial/family/personal commitments due yesterday, today, tomorrow, an archived one and a completed one. Today shows yesterday and today only (including a scheduled time later today). Overdue/Due today labels update after refresh. Verify travel relevance off still appears in Today but not P03 travel review.
4. Complete a one-time task from Today; it disappears and exact completion history persists in My Priorities. Complete a recurring one; the next occurrence appears only if due today or overdue. Confirm original anchor and remaining dates stay the same. Attempt a stale double action; no duplicate completion.
5. Snooze a due task until tomorrow at 09:00. It is no longer visible; due snoozed count increments. Original date and recurrence remain unchanged. Clear snooze from My Priorities; Today shows it again. Test a valid short future snooze then refresh after maturity. Verify invalid past snooze rejected.
6. Dismiss a reminder, verify hidden from Today but not My Priorities; no storage change. Navigate away and back, verify still dismissed; Restore dismissed reminders brings it back. Dismiss again and reload or switch workspace; it returns. No completion history change. At the local date boundary it becomes eligible again.
7. Create more than five due items; expand More due priorities, check controls and counts. Long title with literal HTML markup remains text, notes absent, unique date/time labels. Ensure no unexpected requests, script errors or CSP violations.
8. Confirm no new background notifications, payment/booking or location permissions. Account screen does not expose guest records; temporary/sample actions are isolated. Guest recovery retains saved priorities and prior trip records.
9. Recheck previous travel: trip generation, named activities, journey lifecycle, guide discovery, suitability, itinerary optimization, Plan B, Today, travel relevance trip comparison, retrospectives, Travel DNA, privacy settings, backup and navigation. Check saved state before/after using sample or synthetic data only.
10. Check widths 320, 390, 768 and 1280 px; controls, long names and collapsed groups remain usable, no horizontal overflow. Test main browser and mobile if available.
11. Verify post-merge GitHub CI and Pages deployment. Never clear local storage to fix cache; use hard refresh.

For a local browser acceptance run, serve the candidate with a local static server at `http://127.0.0.1:8765/`, install Playwright/Chromium in your own development environment, then run `node tests/prp04-browser-test.js` (optional `CHROMIUM_PATH` or `BASE_URL`). Do not run this synthetic-record test against the live site.
