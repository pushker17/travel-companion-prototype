# PR-005 Data Model Additions

PR-005 extends the existing browser-stored state. It does not replace the PR-004 storage key or schema version.

## Trip (existing object, extended)
- `id`: stable trip identifier
- `name`: display name
- `destination`: destination text
- `dates`: display label retained for compatibility
- `startDate`, `endDate`: ISO date strings (`YYYY-MM-DD`)
- `type`: legacy display field (`Family trip` / `Solo trip`)
- `travellerType`: `family` or `solo`
- `travellerCount`: integer, 1–20
- `interests`: array of interest keys
- `pace`: `relaxed`, `balanced` or `packed`
- `budgetRange`: `budget`, `moderate` or `premium`

## Activity (existing collection, extended)
- `id`, `title`, `status`, `timing`: retained existing fields
- `dayDate`: ISO date string or empty
- `startTime`: local 24-hour time string (`HH:MM`)
- `durationMinutes`: estimated duration
- `category`: interest/category key
- `recommendationReason`: optional explanation for a generated suggestion
- `generated`: optional boolean identifying generated suggestions

## Trip archive (new optional collection)
`tripArchive[]` stores snapshots containing `trip`, `activities` and `archivedAt` when the user starts a new trip. The active trip remains in `trip` and active activities remain in `activities`.

## Existing collections retained
` savedPlaces`, `issues`, `retrospectives`, `memories` and `feedback` are preserved without structural replacement.

## Persistence
- Key: `travelCompanion.pr004.v1`
- Schema version: `1`
- Storage: browser `localStorage`
- No remote transmission or multi-device sync.
