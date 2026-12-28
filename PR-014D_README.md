# PR-014D — Personalised discovery and suitability (offline)
Baseline: merged PR-014C, GitHub main commit 5141888149ee9af7fc355ac88c9b43ba0775b8cc. This is an additive changed-files overlay, not a replacement repository.

- Explore: existing categories, city selector and saved places stay intact. Rank ideas by explicit trip interests, Travel DNA, approved history (when enabled), recommendation feedback, estimated time/comfort limits, and exact prior visits or current-plan duplicates. Repeats remain browsable; generic history does not imply enjoyment or a repeat venue. Existing itinerary-generation and Plan B guardrails stay in place.
- Travel DNA: optional vegetarian, vegan, Jain, halal or unrestricted food preference; applies at trip or profile scope using the existing inheritance/override model. Dietary suitability is never asserted; confirm food preparation with the venue. Costs, access, routes and availability are not verified.
- Explore: collapsed practical checks for the matching trip, based on saved locality, arrival, time, cost and comfort choices. Other browsed destinations do not inherit trip-locality or current-plan repeat labels.
- Ask Companion: explains the existing Explore capability without fabricating places or distances.

Storage key and schema version remain unchanged. Optional diet is saved only by the existing Travel DNA save mechanism. No migration, no new network calls, no API credentials, no changes to account/auth/server or CI. Existing guest/account/session/recovery rules apply. Keep Google discovery disabled (empty discovery origin, CSP connect-src 'none'). Live venue search, verified menu, prices, routes and inventory remain gated by licensing, secure activation, consent and source coverage.

## Upload
Branch from latest merged PR-014C main: pr014d-personalised-discovery. Upload the ZIP contents using their relative paths (index.html and this README at root; js/app.js; tests/*.js). Existing tests with changed asset-version assertions are included. Do not remove any other files. Run the existing regression workflow and verify the checklist before merging. Then start PR-014D.1 from the merged PR-014D main. Do not mix release versions. Refresh without clearing saved site data.
