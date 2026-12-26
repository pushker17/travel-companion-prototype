# PR-010A — Data model and state transitions
## Existing persistent model
No migration. Guest data stays under `travelCompanion.pr004.v1`; device UI preferences stay under `travelCompanion.ui.v1`. The account uses PR-010's private, revision-controlled workspace and existing history_consent. Same schemaVersion=1. No new persisted trip duplicates, passwords, user IDs, tokens or session records.

## Derived view
My journeys uses the existing current trip + activities and `tripArchive[]` (`trip, activities, archivedAt`). A meaningful trip has a non-default name, destination, travel dates or activities. Blank placeholders are excluded. Classification uses local calendar date: start ≤ today ≤ end = Active; today before start = Upcoming; today after end = Past journeys; absent/invalid/reversed dates = Planning. Past dates do not modify actual status. Existing IDs relate reviews and issues to trips.

Read-only detail does not persist. Reopening an archived trip removes only its archive entry and moves it into current trip/activities, archiving the previous meaningful current trip in one validated commit. Existing IDs and linked records persist. Missing/duplicate IDs cannot safely reopen. Guest write failure rolls back; signed-in reopening only stages until Save to account.

## Session state machine
- Boot → neutral entry (device appearance only)
- Guest with no travel data → local blank Home
- Guest with existing/unavailable local data → explicit resume / fresh temporary choice
- Resume → existing local records or existing read-failure safeguard
- Fresh temporary → blank in-memory records → confirm exit → neutral entry; no guest record or consent overwrite
- Sign in → existing PR-010 email-code flow → owner-scoped saved snapshot or blank account Home
- Sign out → clear account session and transient UI, neutral entry; local data never automatically displayed
- Reload → neutral landing; prior guest and saved cloud records remain in their original storage

Consent and account saves retain the existing explicit rules. Guest copy is optional and only staged; guest original remains. Signed-in navigation is session-only and device appearance uses existing shared preference rules.
