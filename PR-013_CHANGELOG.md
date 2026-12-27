# PR-013 Change log

## Added
- Today dashboard accessible from active-trip Home and My trip.
- Day progress/counts, device-clock scheduled window/next activity, readiness estimate calculated with Travel DNA buffer (30 minutes by default), attention items and bounded short list.
- Practical checks adapted to existing explicit transport, walking, access and cost preferences; destination facilities & transport deep link when curated guide exists.
- Today-context Plan B filters proposed starts earlier than current device time, and recalculates choices at confirmation.
- Refresh time, accessible progress bar, existing back-history flow, pilot screen type.
- New synthetic smoke regression and a manual/Playwright acceptance script.

## Retained
- PR-001-derived UI and PR-007–012 UX, guest onboarding, explicit prior-data recovery, local records, archive, sample isolation, navigation, feedback, review, memory consent, preference/appearance selections, security controls, account clients and optional account config.
- PR-012 ordinary Plan B and diverse itinerary ranking; no new data mutation path from Today.
- Existing storage key and schema, date range (maximum 31 days), app navigation shell, existing CSP, account policies, tools, required check ID and test gate.

## Changed files
- index.html (cache version 013 only), js/app.js, js/css/styles.css
- .github/workflows/pr009c-security.yml (checkout SHA update only)
- Existing tests with release assertions updated; added PR-013 smoke/browser files
- Five root PR-013 markdown files.

## Limits
No background timers/notifications, GPS, live route/traffic/weather/availability, inferred completion or guaranteed transport/access information; no provider integrations. Browser and phone acceptance pending.
