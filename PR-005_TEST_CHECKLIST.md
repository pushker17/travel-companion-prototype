# PR-005 Manual Acceptance Checklist

## Baseline preservation
- [ ] Header, colours, typography, card styles, spacing and navigation look the same as the approved PR-001 baseline.
- [ ] Desktop side navigation works.
- [ ] Mobile bottom navigation works.
- [ ] All seven existing sections open.

## Trip profile
- [ ] Destination, dates, traveller type, traveller count, pace, budget and interests can be saved.
- [ ] End date before start date is rejected.
- [ ] A trip longer than 31 days is rejected by profile validation.
- [ ] Family and solo profile selections persist after refresh.
- [ ] Starting a new trip archives the current trip and activities before creating a blank active trip.

## Itinerary
- [ ] Existing PR-004 activities remain visible after updating the trip profile.
- [ ] Activities are grouped by date.
- [ ] Activities outside a changed date range remain visible in Other / unassigned activities.
- [ ] Suggested itinerary generation works for trips up to 14 days.
- [ ] Generated suggestions are added without deleting existing activities.
- [ ] Manual activities can be added with day, time, category and duration.
- [ ] Activities can be completed, reopened, edited and deleted.

## Recommendations and feasibility
- [ ] Explore shows recommendations based on interests, traveller type and pace.
- [ ] Each recommendation displays an explanation.
- [ ] Add to trip places the selected suggestion in the itinerary.
- [ ] Overlapping activities generate a warning.
- [ ] More than 10 hours of activity time plus planning buffers generates a warning.
- [ ] Five or more activities on a day generate a pacing warning.
- [ ] Warnings are clearly described as planning checks, not live route estimates.

## PR-004 regression
- [ ] Saved places can still be saved and removed.
- [ ] Travel issue can still be recorded with an outcome.
- [ ] Retrospective can still be saved.
- [ ] Proposed memory still requires explicit approval.
- [ ] Memories can still be edited, approval revoked and deleted.
- [ ] Feedback can still be saved locally.

## Technical
- [ ] Refresh retains trip and activity changes.
- [ ] No missing script or stylesheet requests in browser developer tools.
- [ ] No JavaScript console errors.
- [ ] Test on a desktop-width and mobile-width viewport.
