# PR-018A/B — Destination essentials and family/group travel companion

**Release candidate:** 28 December 2026  
**Verified starting point:** GitHub repository `pushker17/travel-companion-prototype`, merged PR-017A–D main commit `a328969b76ca9d8a5217335ac7cf25eb86ed4489`  
**Suggested branch:** `pr-018a-b-trip-readiness`  
**Roadmap:** Intelligent Companion v0.10, stage 8. Two stages and the two prior budget usability improvements, one changed-file deployment overlay.

## Product scope and where to find it

Home and My Trip display a compact **Trip readiness** card, with the number of checks done, public place references, group roles and items that need review. Today shows the summary when a readiness plan exists and the travel agenda is visible. Explore provides a current-trip essentials entry, clearly scoped to the saved trip rather than another destination being browsed. Review and My journeys show a read-only readiness count for the selected current or archived trip.

Manage readiness opens a subview of My Trip, not a new primary navigation tab. There are two concise views.

### PR-018A — Destination essentials

- **Destination checklist:** optional starter checks for the trip (stay/arrival arrangements, travel-document/reservation checks, independently verified official emergency contact information, public facilities and transport, offline directions, food/water/access and return arrangements). Add the starter checks explicitly; repeating the action cannot duplicate or reset them. Add/edit/remove your own trip-specific check and choose before, during or after travel. Mark checked or reopen yourself. No action occurs automatically.
- **Saved public essentials:** manually enter a public facility or place name, category, general public locality and optional date you independently checked the reference. Categories include pharmacy, medical facility, public transport/taxi point, toilets/facilities, food/essentials shops, ATM, charging/connectivity, visitor information and other public essentials. Duplicate references for the same destination/category/name/area are blocked. The existing Explore guides remain available.
- A destination change does not erase or silently relabel records. Prior essential checks and place references are flagged as needing review; a previously checked essential no longer counts as complete for a different destination. Reopen a stale check explicitly for the new destination. Editing a stale public-place reference requires confirmation that it belongs to the current destination. A changed place with a retained check date requires explicit independent recheck confirmation.
- These are user-entered reference records and planning prompts, **not verified provider search results, real-time directions, a medical directory or a health/emergency service**. No actual venue names/numbers or availability are invented. Verify official local contacts, availability, accessibility and conditions separately. For urgent assistance use local emergency services directly.

### PR-018B — Family/group travel planning

- **Group roles**: optionally use non-identifying role labels or aliases, such as Navigator, Transport lead and Essentials coordinator. Assign one existing role to either destination or group checklist items. Role count is not traveller count; traveller type and number remain in existing Trip settings. Editing a role preserves assignments. Removing it explicitly clears assignments, not tasks or their completion.
- **Group checklist**: optional starter checks for responsibilities, discussing comfort/access needs privately, meeting and fallback, meal/rest breaks, reviewing changes together and return/cost reconciliation. Add, edit, check/reopen and remove your own items as needed.
- **Group arrangements**: optional public meeting point, date/time and fallback; general planning selections for rest breaks, step-free access, meal/water stops and extra time. Meeting dates must lie within saved trip dates when present. A change in destination or meeting date outside revised trip dates is flagged for review. User can edit or remove the arrangement without removing checklist or roles. Planning flags do not override Travel DNA, change itineraries, monitor people or mark anything complete. Group tasks are general trip checks; reopen them manually if changed dates, arrangements or responsibilities invalidate a prior check.
- No invitations, memberships, synchronisation across travellers, shared accounts, location sharing, notifications, payments, reservations, personal contact details or sensitive profiles. This is a private **coordination checklist**, not multi-user collaboration. Group sharing is deferred until separate secure access controls and owner approval. It also works for a solo traveller who wants an optional readiness checklist.

### Two PR-017 minor observations fixed

1. Detailed Trip budget screen shows its main budget metrics only once. The budget review retains original allocation, recorded variance, planning forecast, settlement status and category variance, but no repeated main metrics/current allocation. Standalone trip review and archived review retain the full budget summary.
2. Newly linked cost category defaults now identify clear accommodation and transport cases, such as Hotel check-in/check-out and Airport pick-up. Defaults are user-editable. Existing saved categories, cost values, links, settlement states and comparisons are **not** recategorised or rewritten. The comparison checkboxes also have more spacing and larger visible controls.

## Data and security decisions

- Optional `trip.readinessPlan` version 1 nested in existing trip, with strict validation and bounded 60 checks, 30 public place references and 12 roles per trip. Existing storage key and enclosing schema version 1 are unchanged; old records without readiness remain valid. Viewing readiness does not write/migrate records. No new storage key.
- Checklist items, references, roles and arrangements travel with the trip on archive/reopen and are removed with the trip. Read-only review surfaces display counts, not personal meeting or role details. Current and archived trip records remain isolated.
- Explicit editor save, stale form and workspace checks, existing protected commit/rollback/conflicting-tab guards. Sample and temporary sessions are memory-only. Failed save or corrupt storage cannot overwrite existing records. No background writes or custom session persistence. If the existing account feature is enabled separately by the owner, readiness follows the existing private, explicit account save/guest copy; no automatic transmission or multi-user access.
- Existing protected backup includes readiness with trip records. Remove a single readiness plan from its settings or all readiness plans (including archived) in Privacy & Security without deleting trips, itinerary, budget or other categories. No personal or financial identifiers are required; use public place descriptions and generic roles only. Guest browser storage is not an encrypted vault.
- No new dependency, external script or API call, provider origin, credentials, or permissions. Existing CSP retains `connect-src 'none'`; account config, account client, broker, existing CI/security infrastructure and UI shell remain unchanged. All five asset URLs use `pr018ab`. Live accounts, discovery, pricing, weather and routes remain disabled, subject to their own prior secure activation gates.

## Evidence

The 15 existing replacement files matched the GitHub PR-017A–D main commit's blob hashes. **38/38 functional and security smoke suites passed** (37 inherited plus 1 new). Asset references and offline config/CSP validation passed. Earlier tests change only exact release/cache references and the security test's precise feature-section scan boundaries, with additional checks of new readiness code. The new suite checks both budget corrections, no legacy write, checklist/template idempotence, public place validation and duplicate prevention, changed destination, escaped strings, role assignment/clear, meeting scope, cancellation, stale edit, failed storage/conflicting tab, archive/reopen, privacy removal and sample isolation.

A local Playwright acceptance script and manual checklist are included. Browser execution was unavailable in the development environment (Chromium binary missing). No post-merge live application check, real personal-record comparison, multi-device acceptance or full penetration test has been performed. GitHub Actions and live acceptance remain deployment gates.

## Deployment (one package; one pull request)

1. Confirm main is still at the baseline commit above. If it changed, review/integrate later changes instead of overwriting. Download a password-protected backup from the live application's Privacy & Security screen and keep it private, never in GitHub.
2. Create branch `pr-018a-b-trip-readiness` from **main**.
3. Extract the ZIP; upload each file at the matching repository path including tests, manifest, validation and README. This is a changed-file overlay, not the complete repository. Do not upload the ZIP itself, delete unlisted files, upload personal data or credentials, or replace unchanged account/broker files.
4. Open one pull request into main. Review diff, confirm GitHub Actions green, run the supplied staging tests and validate offline readiness with `node tools/check-connected-readiness.mjs --require-offline`. Do not enable connected services as part of this merge.
5. Merge only after checks pass. Allow GitHub Pages to deploy; refresh without clearing browser data. The footer should read **Pilot release PR-018A/B**. Validate in sample mode, not real trips.
6. If issues arise, revert the merge through GitHub and retain private backups. Do not erase browser records. Review any newer readiness records before writing them in a reverted build.
 
**No merge or deployment was performed in this development task.**
