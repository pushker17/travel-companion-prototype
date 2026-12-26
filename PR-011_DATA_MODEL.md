# PR-011 — data model & security
Schema version stays 1, key `travelCompanion.pr004.v1`. No new browser storage key. Optional:
- `state.travelDNA`: workspace defaults.
- `state.trip.dna`: current-trip overrides. Archived trips preserve their own `trip.dna` via existing archive clone/restore operations; new trips inherit defaults.
- Missing fields inherit; `none` explicitly suppresses the default for the active trip. Empty or cleared scope removes the object. Existing records without these keys are supported.

All values are strings from fixed enumerations:
| Field | Allowed non-empty values |
|---|---|
| pace | relaxed, balanced, packed |
| focus | sightseeing, nature, adventure, culture, food, shopping, leisure, relaxation |
| walking | low, moderate, high |
| access | stepfree |
| transport | car, taxi, public, walk |
| cost | budget, moderate, premium |
| daily | 120, 240, 360, 480 minutes |
| visit | 60, 90, 120, 180 minutes |
| buffer | 15, 30, 45, 60 minutes |

`none` is a valid explicit override. No free-text, age, health conditions, exact location or payment details. New model is validated at the existing parse boundary, including archived trip preferences; unknown keys, invalid types/values, unsafe tree structure and prototype-related keys fail validation. A bad saved record is not replaced. Edits are memory-only until Save; existing transactional commit and rollback handle storage failure and version conflicts. Signed-in preferences stage in authenticated workspace then use explicit Save to account; no background writes. The existing SQL permits optional bounded JSON extension fields and is unchanged; server-side DNA enum enforcement is not added, client validation rejects malformed snapshots. Existing RLS and auth checks remain unchanged; verify in live backend test before connected pilot.

Personalisation: independently supplied DNA choices do not require history consent. Additional approved-memory scoring only occurs when DNA is active and existing history consent is enabled. Turning off consent preserves data and disables history use, including existing nearby ranking. Preference codes are displayed in local UI only; recommendation explanations are stored with added/generated activities using existing recommendationReason. Privacy & Security > Delete all Travel DNA removes defaults and current/archived overrides, not previous itineraries, historical explanation notes or approved lessons. Export and full deletion use existing mechanisms.

Accuracy: rule-based catalogue ranking; estimated activity durations and gaps only. Walking, transport, budget and step-free are qualitative checks, not facts about venues. Source links, historical information and practical facility statuses remain as before. No live route, availability, price or accessibility feed. No new AI calls.
