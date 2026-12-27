# PR-013A model and security contract

Existing `travelCompanion.pr004.v1`, schemaVersion 1 and all root fields are unchanged. Existing memory records with no `learning` field remain unchanged. A newly explicitly approved recommendation preference reuses `memories[]` with existing id/text/source/approved/demo fields and one optional validated object:

```json
{
  "id": "mem-synthetic",
  "text": "Less: Beaches and leisure",
  "source": "Explicit recommendation feedback",
  "approved": true,
  "demo": false,
  "learning": {
    "target": "category:leisure",
    "direction": "less",
    "scope": "trip",
    "tripId": "trip-synthetic"
  }
}
```

Target: allowlisted existing category or known guide identifier (e.g., place:candolim); no arbitrary URL or new free text. Direction is more/less; scope trip/future; tripId is bounded, exact current trip ID for trip scope or empty string for future. Record ID bounded and approval explicit boolean. Unknown/invalid learning fields fail validation through existing corrupt-data recovery guard. Same scoped target is updated, not duplicated. Ambiguous duplicate scope records do not drive suggestions. Scope comparison: trip choice first, then future; within scope exact place before category. Future defaults apply to this/later trips only when existing history personalisation is enabled. Demo records never influence real trips. Legacy approved-memory text parser excludes structured preferences to avoid accidental category or scope leakage.

Choice confirmation uses existing commitRecordChange/persist, rollback, cross-tab stale guard and account explicit staging. No new storage, permissions, transport, provider, frontend credential or DB changes. Consent remains separate; no opt-in is implicit. Existing activity/review/feedback and archive records unchanged by preferences. Reset recommendation preferences removes only structured memory records; older free-text lessons, Travel DNA, trip and history records are retained (including historical recommendation rationale text). Privacy erase of memories removes ordinary and structured lessons. Protected backups include memory records using the existing format; no new restore/import path.

Completed experience prompts are computed read-only from completed categories: current trip allowed, archive only under consent. Up to four categories, excluding existing future preferences. No inferred sentiment or automatic save. Manual choices remain allowed even when learning says less. “Less” removes only matching automatic new suggestions; existing activity moves or postponements remain user-reviewed options. “More” never overrides time limits, unknown availability or geographical rules.
