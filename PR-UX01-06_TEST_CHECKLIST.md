# Combined release QA — PR-UX01–06

## Candidate verification

- [x] Existing 12 replaced files matched merged main blob IDs before implementation.
- [x] All 33 Node smoke-test suites passed (32 inherited plus dedicated combined UX).
- [x] Dedicated test covers Home counts/no private details, agenda order/filter action guards, snooze notice fix, grouped priorities, optional inputs, trip/Explore, quick/guided review with existing data and consent, navigation and scoped styles.
- [x] Earlier storage, recovery, security, trip, priority and account regression suites passed.
- [x] No server, workflow, account, storage-key or CSP changes.
- [ ] Local real-browser acceptance: Chromium executable unavailable in build environment. Script supplied for an environment with Playwright and Chromium.
- [ ] Visual device acceptance and deployed-site validation.

## Commands (from repository root)

```sh
for f in tests/*smoke-test.js; do node "$f" || exit 1; done
node tests/prux01-06-smoke-test.js
```

For already-installed Playwright with Chromium available, serve a **local** candidate (never production) in another terminal: `python -m http.server 8765 --bind 127.0.0.1`. Then run `node tests/prux01-06-browser-test.js`; optional `BASE_URL` points to local server and `CHROMIUM_PATH` to a supported executable. Also run the previous browser suites using their existing instructions.

## Manual acceptance before deployment / post-merge

Use only disposable sample or temporary records; do not clear a user's browser storage.
- Home: old visual theme, current trip actions, departure countdown, attention counts; no personal titles or notes in Home priority summary. Today and My Priorities directly reachable.
- Today: active trip scheduled morning/afternoon activities, overdue, timed, untimed personal items; all filters, ordering, expandable extras, full itinerary, Plan B, complete/snooze/dismiss/restore. No-trip Today must work.
- Bug: snooze a due priority from Today; navigate to My Priorities, clear its snooze and return. Reminder visible, no stale confirmation. Check refresh and session dismissal separately.
- Priorities: active, future, snoozed, completed, archived groups; correct counts; edit, save/cancel, optional details, recurrence, completion history, archive/restore/delete, overdue and matured snooze. Existing records remain accessible.
- Trip/Explore: inspect counts, itinerary, named visits, trip context, every activity filter and saved destination; check destination guide, suitability and ranking unchanged.
- Retrospective: guided mode and quick mode, switch with typed drafts, required validation, save, per-visit feedback, explicit memory approval; no automatic lessons.
- Accessibility: widths 320/390/768/1280 px, desktop and mobile, light/dark and large text, no horizontal overflow or covered controls, visible keyboard focus, labels, logical menu/disclosure interaction, reduced motion. All existing routes accessible.
- Security and persistence: reload in disposable workspace, compare expected saved state, exercise backup/recovery, account isolation, input escaped, content security policy and network console; no public secrets or user records. User's private browser records cannot be independently inspected.
- GitHub: existing automated workflow green, expected changed-file diff only, Pages deployment successful, current release banner displays PR-UX01-06. Revert merge if required; do not delete data.
