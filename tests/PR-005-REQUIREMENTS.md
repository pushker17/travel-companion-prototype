# PR-005 Requirements – Intelligent Trip Planner

## Product goal
Help family and solo travellers create an editable, day-wise trip plan based on destination, dates, interests, traveller type, pace and budget preference.

## In scope
1. Capture and persist the trip profile.
2. Support family and solo modes and traveller count.
3. Generate a draft day-wise itinerary for trips up to 14 days.
4. Retain user control: generated activities are editable and are not treated as bookings.
5. Recommend illustrative activities using transparent local rules.
6. Explain why each recommendation appears.
7. Validate time overlaps and basic day capacity.
8. Preserve PR-004 features and the PR-001 visual shell.

## Out of scope
- Live maps, routing, traffic or travel-time estimates.
- Verified attraction listings, opening hours, prices or availability.
- Flight/hotel booking, payments or reservations.
- Live weather or location tracking.
- Cloud accounts, multi-device sync or family collaboration.
- External AI calls or secrets in the frontend.

## Business rules
- Start date must not be after end date.
- Profile dates are limited to 31 days in this prototype.
- Automatic itinerary generation is limited to 14 days.
- Existing activities are retained when suggestions are generated.
- Existing activities without a date are assigned to the first trip date when dates are first saved.
- Activities outside the current date range remain visible as unassigned.
- Each generated activity receives a suggested time and duration; these are editable planning assumptions.
- Overlaps are flagged when one activity starts before the previous activity ends.
- A day is flagged when activity durations plus 30-minute inter-activity planning buffers exceed 10 hours, or when it contains at least five activities.
- Approved memories can inform future planning only after user approval; this release uses approved memories as retained context but does not infer or silently create new memories.

## User types
- Family traveller: recommendations can prioritise broadly family-suitable sample activity categories.
- Solo traveller: recommendations can prioritise independent-exploration sample activity categories.

Suitability labels are prototype rules, not safety or age suitability verification.
