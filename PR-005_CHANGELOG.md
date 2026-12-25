# PR-005 Changelog

## Added
- Intelligent trip profile with dates, traveller type, traveller count, interests, pace and budget preference.
- Archive-safe start-new-trip workflow.
- Day-wise activity grouping and editable time/duration fields.
- Rule-based suggested itinerary generation for trips up to 14 days.
- Personalised activity recommendation ranking and add-to-trip action.
- Itinerary feasibility warnings for overlapping times, packed days and long activity-plus-buffer schedules.

## Preserved
- Existing index.html and its inline CSS / PR-001 visual shell.
- Existing desktop and mobile navigation.
- Existing PR-004 localStorage key and schema version.
- Existing issue reporting, retrospective, memory approval/edit/delete, saved places and feedback flows.

## Limitations
- Browser-local persistence only; no cloud sync.
- Suggestions are illustrative; no live venue, traffic, route, weather, price or availability data.
- Automated browser/device regression has not been performed.
