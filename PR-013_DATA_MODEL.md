# PR-013 Data model and preservation contract

No migration. No new storage keys, new schema version, database table, credentials, browser permissions or automatic data export. `travelCompanion.pr004.v1` is unchanged. Existing account, archive, backup and privacy formats are unchanged. Today is a computed, read-only view of the active workspace.

| Inputs (existing) | Today result |
| --- | --- |
| trip.startDate, endDate, destination | On-trip eligibility; device-local day, day number |
| activities[].dayDate, status | Current day total, completed, planned, skipped, postponed, other; prior and unassigned pending |
| activities[].startTime, durationMinutes | Scheduled window, earliest future planned activity; unknown and earlier planned starts |
| effective Travel DNA | Planning readiness lead from buffer (default 30 min), explicit transport/access/walking/cost checks |
| Current trip ID + issues | Count of non-resolved issues matching the current trip |
| Existing feasibility and guide catalogue | Up to two planning warnings, optional matched guide |
| Device clock | Local date/time projection; user can refresh |

An elapsed start does not equal missed, completed or skipped. A scheduled window does not establish actual attendance. A planned-time reminder is not an ETA or true departure time. No inferred destination time zone.

The ephemeral existing Plan B context accepts a transient `fromToday` flag. It is not persisted or shared. Timed proposals exclude previous days and starts at or before the current minute, using the existing bounded 30-minute grid. Confirmation rechecks freshness and the existing transaction guards. On leaving Plan B the preview is discarded; returning through ordinary Plan B uses the original planning scope.

Only existing explicit operations can update records, such as reviewed Plan B confirmation, manual itinerary or account save. Read-only navigation may update existing UI preference/history state as before; never rewrites trip records. Guest/fresh/sample/account workspace and consent rules are unchanged. Pilot feedback gains one allowed screen label, not a new data structure.
