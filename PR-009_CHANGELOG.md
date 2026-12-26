# PR-009 change log — 26 December 2026
- TC-901–904: matched PR-008 baseline; cache key v=009; legacy navigation and guide smoke regression checks; manual browser and deployed testing pending; export backup.
- TC-905: skip/postpone, reason, reschedule, reopen and consistent upcoming/feasibility counts.
- TC-906: retrospective shows issue outcomes for its selected trip.
- TC-907–908: pilot and authorised release review remain pending; checklist supplied.
- TC-909–916: required fields, 1–5 ratings, whitespace/length checks, new/edit/reset/cancel, trip association, duplicate guard, local history, delete confirmations, unsaved draft warning and success/error messages.
- Storage protection: same key/schema, no reset; rollback new record operations on save failure; block writes if existing storage cannot be read.
- Related safeguards: trip traveller count must be an integer 1–20, trip and destination names capped at 120 characters, planner profile write rollback, failed profile prevents itinerary generation; assistant input 1–1,000 characters and memory edit 1–2,000 characters.
