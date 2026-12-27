# PR-014 changelog — 27 December 2026

## Added
- Ten static source-backed guide records: Chapora Fort, Anjuna Beach; Amber Palace, Hawa Mahal, Jantar Mantar, City Palace Jaipur; Lohagad Fort, Karla Caves, Bhaja Caves, Pawna Lake. Total 16.
- Region-matched recommendation routing, collapsed all-region directory, compact suitability panel, explicit editorial review date and static official source references.
- Documented-climb gate for automatic new itinerary/Plan B ideas where low-walking or step-free is explicitly selected. Manual browsing and confirmed manual additions retained.
- New test suites for regional filtering, maps, same-region nearby, time/comfort, source handling, explicit confirmation, learned preferences, persistence, recovery, guest/sample isolation and CSP.

## Changed / compatibility
- Generalised Goa-only logic without moving existing numeric indices or changing stable IDs. Manual out-of-region adds warn and require confirmation. Ambiguous/unsupported destinations do not receive automatic named options; blank destination retains existing North Goa example browsing.
- Expanded permitted **outbound HTTPS source links** to specific official tourism hostnames drawn from the static catalogue. Network/worker CSP unchanged. No network requests initiated by the application.
- Legacy source date retained; new regional season guidance separately dated. Added source reference pricing only when documented (not current availability).
- Release label PR-014 and all five runtime asset suffixes v=014. Updated release fixtures and PR-007 filter assertion to scope actual cards separately from collapsed directory; PR-008 non-Goa exclusion now tests an unsupported city because Jaipur is now supported. Old six keys specifically checked in new test, existing assertions retained or superseded with expanded coverage.
- New guide records require explicit guideKey for recognising completed visits. Legacy six guide title inference remains unchanged; avoids misclassifying e.g. Delhi Jantar Mantar as Jaipur.

## Unchanged
PR-013A baseline layout, mobile navigation, tour, appearance, itinerary, saved record schema/key, feedback, history consent, account scaffolding, backups, tools and CI. PR-014A offline/PWA, real-time service integration and backend activation deferred.
