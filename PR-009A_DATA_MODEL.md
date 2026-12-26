# PR-009A: local presentation state
No changes to travel data schema or primary storage key `travelCompanion.pr004.v1`. The following is optional local presentation metadata at `travelCompanion.ui.v1`.

| Field | Values |
|---|---|
| mode | classic (default), auto, family, solo, comfort, adventure |
| theme | light (default), dark, system |
| text | standard (default), large |
| density | standard (default), comfortable, compact |
| motion | boolean; false default |
| sections | map of section key to boolean, max 300 entries, bounded key length; trip-specific day/profile/plan/manual disclosures, guide key/category, member record IDs, memory/issue group keys |

Auto mode derives appearance only from trip traveller type; no personal age required. Device dark mode is read from device media preference. User may override style defaults. In-memory routeScroll stores offsets during the current running session; guideBackStack stores origin and previous guide selection, and recordTabs tracks the current form/history view. No draft input is written into UI preferences. Export local travel data remains unchanged. Clearing UI preference metadata returns original mode without deleting trips. On invalid UI JSON, use defaults. If write fails, keep session state and show a notice within settings.
