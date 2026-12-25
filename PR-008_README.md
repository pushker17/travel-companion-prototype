# PR-008 — Intelligent Destination Discovery / Know Before You Go

Built directly from the saved PR-007 package. PR-004, PR-005, PR-006 and PR-007 flows and the Travel Companion visual identity are carried forward.

## What is new
Open Explore → Destination guides → Candolim Beach (View guide). Each real destination guide includes:
- Concise, source-backed history, significance, reason the place is famous, and one notable fact.
- Transport, parking, eateries, toilets, accessibility and other useful facilities, with per-item source or explicit unverified status.
- Visit-planning tips, a map lookup, Save place and Add to itinerary (choose day, optional time and duration).
- Discover something new: related catalogue places not recorded as completed.
- Recommended for you: ranking from completed current/archived activities, approved positive travel memories, saved places, and current interests; displays the reason and labels previously visited places.
- Guide navigation from recommendation cards, saved places and matching My Trip activities.
- Six source-backed North Goa guides: Candolim, Fort Aguada, Sinquerim, Calangute, Baga and Reis Magos Fort.

The detailed catalogue only applies to Goa-related trip destinations. Other destinations retain the general activity ideas but do not receive false Goa recommendations. The generic idea cards are deliberately not presented as real venues. When opening a saved Goa guide from another trip, adding requires explicit confirmation.

## Implementation decisions
The app still works as a static GitHub Pages project, without a backend or API key. The curated data and guide renderers live in js/app.js so that this release can be installed by replacing the same three files as PR-007. The existing storage key travelCompanion.pr004.v1 and schema version 1 remain unchanged. Added optional guideKey and completionConfirmed properties are backwards compatible. Demo seed visits are not counted as actual history unless explicitly confirmed as completed. Saved places are not counted as visited. Positive approved-memory keyword matches are intentionally conservative (no AI semantic interpretation). History stays local; no information is automatically transmitted to a third party.

Sources are linked in the UI. Documented facilities indicate what government or tourism sources described, not that a toilet, parking spot, service or business is open now. Unknown information is explicitly labelled Not verified. Suggested durations are editable estimates, and nearby links are curated geographic-area suggestions, not verified distance-ranked routes. Maps are external search links; no live map, navigation, traffic, facility or schedule API is included. Visuals use category illustrations/icons, not actual place photography.

## Install these three files together
1. Start from latest stable main. Create branch feature/pr-008-intelligent-destination-discovery.
2. Extract the ZIP and enter travel-companion-prototype-main.
3. Replace only index.html at repository root, js/app.js, js/css/styles.css. The HTML version tags are v=008 for cache busting. Keep existing js/data/ unchanged. Do not mix PR-007 and PR-008 versions.
4. Upload optional PR-008 docs/tests. Commit: PR-008: add intelligent destination guides and history-based discovery.
5. Open Pull Request: base main, compare feature/pr-008-intelligent-destination-discovery.
6. Test the checklist before merging and wait for GitHub Pages deployment. Do not clear site storage if you want to retain existing data.

This ZIP is a runnable standalone static snapshot. If PR-007 or PR-006 has not yet been merged, those releases are already included in the three files. Review any unrelated changes on main before overwriting. For local test: python3 -m http.server 8000 from extracted repo directory then open http://localhost:8000.

## Next release
Live places, route distances, transport schedules, amenity checks and expansion beyond North Goa require data providers, update policies and (for secret credentials) a secure backend. Do not commit API secrets into a public repository.
