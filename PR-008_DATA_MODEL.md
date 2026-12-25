# Catalogue and recommendation model

## Catalogue record
key (stable ID), name, area, index (existing recommendation index), tags (preference matching), theme (coast/heritage), history, famous, fact, sources, nearby (curated related record keys), access, accessSource, amenities (parking/toilet/food/accessibility/essentials), visit tip.

A known amenity is represented as status, original concise summary, source key. Null means no reliable place-specific information in the catalogue. The UI displays Not verified for null; documented does not mean open now.

## Sources
guideSources maps source key to official-source label and URL. Tourism pages and government reports are reviewed as at 25 December 2026; source publication dates may be older. Source links are visible per insight/facility. No third-party provider data is cached, no live transport/parking prices are fabricated.

## New discovery selection
Use the curated related record list for the selected guide. Remove the selected place and any visit recorded as completed. This is regional proximity, not a calculated route.

## Personal recommendation score
4 × matched completed-activity tags + 3 × matched positive approved-memory tags + 2 × matched active-trip preference tags + 3 if that place was saved. Show results scoring above zero and explain the strongest matching factor; ties place unvisited before visited. Previously visited recommendations are labelled. Exact legacy place-name matches allow earlier completed trip activity records without guideKey to contribute. Heuristic keyword interpretation is limited; unapproved or negative memory phrasing never boosts a recommendation. Demo sample completion is excluded until confirmed as completed.

## Storage
Same existing storage key and schema: travelCompanion.pr004.v1/schemaVersion 1. New optional activity guideKey and completionConfirmed, and optional saved-place guideKey. Data stays local to this browser. Earlier saved values continue to load without migration or reset. No automated cloud sync.
