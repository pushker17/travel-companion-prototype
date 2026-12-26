# PR-010A — Acceptance checklist
Perform on a test browser profile; do not use real personal data or clear the main browser's storage.

## Entry and Home
- [ ] New visitor sees only Continue as guest and Sign in / Create account; no trip data/navigation before choice.
- [ ] Guest without saved records opens empty Home, no auto-seeded Goa sample, can create trip and access all tools.
- [ ] Returning guest sees choice without trip names; saved records resume correctly.
- [ ] Fresh temporary option shows blank Home, can create/modify in memory, exits to entry; original guest records, history consent and UI navigation state unchanged. Reload discards temporary records and returns to entry.
- [ ] Sample trip still optional; exits without changing saved records.
- [ ] Unconfigured account button explains guest fallback, Back to welcome works.
- [ ] First sign-in to configured test account leads to blank Home. Existing guest records are not shown or uploaded automatically. Copy is explicit and Save to account is explicit.
- [ ] Returning account shows its own current and past/upcoming/planning trips only; sign-out returns to neutral screen; second account never sees first account's trip data. Reload requires email code again (existing PR-010 behavior).

## My journeys
- [ ] Today's date between trip dates → Active, future → Upcoming, end before today → Past journeys, undated/reversed → Planning.
- [ ] Home counts and one example name per category are correct; More → My journeys is accessible on mobile and desktop.
- [ ] One category displayed at a time, 8-item pagination; View trip is read-only and activity detail pages 12 at a time.
- [ ] Reopen archive asks confirmation; cancel does not modify data. Confirm preserves old current trip and original archived ID, activities and linked reviews/issues.
- [ ] Failed storage save does not move the trip or overwrite records. Older duplicate/missing IDs stay view-only.
- [ ] Review this trip selects the relevant trip in existing review form. Create a new trip preserves meaningful current trip even if no activities.
- [ ] History personalisation off means history-free discovery; opt-in may use approved history, without new automatic data collection.

## Prior features and appearance
- [ ] Test Classic, Family, Solo, Comfort, Adventure; light/dark, large text and reduced motion across 320/390/768/1440 widths. No clipped/overlapping entry choice, journey cards or menu.
- [ ] Tour, one-day view/jump/overview, itinerary builder, status confirmation, destination snippets, nearby categories, travel essentials, saved places, Ask Companion, issues, feedback, retrospective validation/clearing, memory approval, consent, privacy backups, deletion confirmation still function.
- [ ] Check no console/CSP errors; refresh and resume works; configured exact CSP retained. Test provider RLS, revision conflicts and live email delivery using PR-010_TEST_CHECKLIST.md.
- [ ] Confirm GitHub Pages deployment completed and assets all use 010a.

## Verification status at packaging
Ten Node smoke suites passed, including PR-010A simulated guest and account integration. New generated view markup structurally checked. Browser scripts included but real Chromium could not launch in the packaging environment. Live provider and visual acceptance require owner testing.
