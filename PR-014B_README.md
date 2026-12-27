# PR-014B — Universal Destination Knowledge foundation
Baseline: signed merged PR #32, main commit 3f9c511a7e3e6cec11d54966121a3817fc02ffa5 (PR-014A.2).
Product pillars: intelligence, personalisation, end-to-end travel convenience.

## What is implemented
- The existing Explore page retains its unified activity categories, destination input, curated guides, saved places and general ideas. A collapsed Live destination discovery section is added. When the broker is configured, the same category chips include accommodation, airports, railway/bus stations and essential services (pharmacies in this slice).
- Search any city/area, confirm its matching provider region, select an interest category or a practical category, optionally enter a particular place name, and retrieve source-listed candidates. Default category uses declared trip interests. Results are not represented as independently verified, currently open, suitable, comprehensive, or exact distance estimates.
- Explicitly save a region, accommodation and arrival reference to the matching personal trip. Browse other cities without changing the trip. View saved reference details on demand. User may plan an unscheduled visit with their own activity label and duration, or remove travel location references safely. No automatic bookings, location tracking, itinerary edits or provider-result persistence.
- No server calls occur by default, on sample/temporary sessions, or just by loading a page. Network failure does not erase saved data or remove existing local ideas. Invite codes and provider responses remain in memory and are cleared on route/workspace change or disconnect.
- A dependency-free Node pilot broker implements a fixed Google Maps Places adapter (region autocomplete, region viewport and strict typed text search, details), bounded responses, exact CORS, invite authentication, rate/usage limits, conservative region/type checks, unknown conditions, and redacted failures.
- Distance/ETA, hotel-to-place route matrices, live opening hours, weather, booking and full grounded assistant are subsequent releases. An arbitrary city's results depend on provider coverage, exact region match, consent and availability.

## Data preservation
Schema version 1 and storage key travelCompanion.pr004.v1 unchanged. Trip locationContext and activity discoveryPlaceId are optional, strictly validated additive fields. Only explicitly confirmed provider IDs are saved, alongside the existing user-authored destination and activity information. No provider address, opening hours, rating, coordinates or search result is persisted. Existing archive/reopen, cancellation, completion, targeted deletion, backup, account staging, recovery and consent are retained. If a destination is edited, old location references are retained but marked stale and never used automatically; replacing them requires confirmation.

## Deployment
1. Upload the changed files from this package to a new feature branch based on PR-014A.2. Keep every existing unrelated file; preserve folder paths. Review diffs, signed commits and CI. Main is not modified by this package.
2. The default package is safe offline: CSP remains connect-src 'none' and data-discovery-origin empty. This is NOT an active live data service.
3. To run an invite-only staging pilot, follow PR-014B_DEPLOYMENT.md. Do not enable the browser origin before the broker, provider quotas, privacy policy/attribution, HTTPS and staging tests are ready.
4. PR-014B is not a production security or data-quality certification. Validate in a fresh browser profile before production merge. Do not enter real personal details in test fixtures.

## Data/source note
Provider attribution requirements and coverage depend on current terms and billing region. Reference documentation:
- https://developers.google.com/maps/documentation/places/web-service/place-autocomplete
- https://developers.google.com/maps/documentation/places/web-service/text-search
- https://developers.google.com/maps/documentation/places/web-service/place-details
- https://developers.google.com/maps/documentation/places/web-service/policies
- https://developers.google.com/maps/api-security-best-practices
