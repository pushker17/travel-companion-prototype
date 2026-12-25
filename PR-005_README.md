# PR-005 – Intelligent Trip Planner

## Release objective
Add intelligent, editable trip planning to the working PR-004 application while preserving the existing PR-001 visual shell, navigation and PR-004 flows.

## What this release adds
- Trip profile: destination, start/end dates, family or solo traveller type, traveller count, interests, travel pace and budget preference.
- New-trip action: archives the current trip and its activities in the same browser before starting a new one.
- Day-wise itinerary: activities grouped by trip date, with an unassigned group so activities are not hidden if dates change.
- Suggested itinerary generation: creates a draft schedule from the selected interests and travel pace. It adds suggestions and retains existing activities.
- Personalised discovery: ranks illustrative activity ideas using interests, traveller type and pace; each idea includes a reason.
- Feasibility checks: flags overlapping timed activities, days exceeding a 10-hour activity-plus-buffer planning window, and days with five or more activities.
- Activity editing: activity name, time and duration can be updated; activities can be completed/reopened or deleted.

## Files to upload
This package intentionally changes only:
- `js/app.js` – replace the existing file with this version.

Also upload the documentation if desired:
- `PR-005_README.md`
- `PR-005_CHANGELOG.md`
- `PR-005_TEST_CHECKLIST.md`
- `docs/PR-005-REQUIREMENTS.md`
- `docs/PR-005-DATA-MODEL.md`
- `tests/pr005-smoke-test.js`

Do not replace `index.html`, CSS, `js/data/models.js`, `js/data/seed-data.js` or `js/data/storage.js` for this release. The existing `index.html` already loads `js/app.js` and the original visual shell is retained unchanged.

## Compatibility and data safety
- Reuses the existing `travelCompanion.pr004.v1` localStorage key.
- Keeps `schemaVersion: 1` and merges new trip fields into the existing trip object.
- Preserves existing activities, saved places, issues, retrospectives, memories and feedback.
- Existing activities without a day are assigned to the first trip date when dates are first saved. If trip dates later change, activities outside the new date range remain visible in an Other / unassigned section.
- Starting a new trip archives the current trip and its activities in `tripArchive` before clearing the active itinerary.
- Data remains in the same browser profile/device. There is no cloud sync or account-based storage.

## Recommendation and information limitations
- Recommendations are generated from a small, local illustrative activity catalogue and transparent rules.
- No live venue search, opening hours, traffic, route duration, weather, safety status, pricing or availability is checked.
- The itinerary generator uses suggested time slots and planning buffers. These are planning assumptions, not confirmed schedules or directions.
- No external AI service or API key is used.

## Development / verification
- `node --check js/app.js` validates JavaScript syntax.
- `node tests/pr005-smoke-test.js` runs a lightweight Node smoke test for rendering, profile saving, itinerary generation, recommendations and selected existing PR-004 screens.
- A full browser and mobile regression test is still required before merging.
