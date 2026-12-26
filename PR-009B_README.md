# Travel Companion PR-009B — Intuitive User Experience & Guided Journey

## Release goal
A first-time visitor should be able to understand what the application does, choose their goal and complete core tasks without an owner-led demonstration. Built from the consolidated PR-009A package (not a live checkout of GitHub main). Original Classic teal visual identity, responsive shell, appearance options, trip planner, destination catalogue, assistant, memory approval and PR-009 record validations are retained. No backend, external AI or live destination data has been added.

## What will change
- **First visit:** welcome with Plan a new trip, I'm already travelling, Explore destinations and Try a sample trip. The welcome is optional, not a forced tutorial. A clean browser starts with blank real travel records, not a seeded Goa trip. Upgraded browsers with existing saved records go straight to Home; the header Help button and Home still offer the tour.
- **Guided tour:** six short steps on the actual application routes, with a highlighted section, short instructions, Next/Back, Pause/Skip/Finish and resume after reload. It uses an inline coach rather than a blocking slideshow or an overlay that prevents navigation. The tour does not create a trip or write travel records. Help is available on every screen; opening Help or Appearance does not recreate record forms.
- **Home:** clear next-best-action card determined by local destination, dates, itinerary gaps and review status. Before-trip, during-trip, after-trip and setup experiences differ. For an active trip the Today action selects today's itinerary day. A date-based stage is a convenience, not a verified travel location.
- **My Trip:** default Day view displays only one day's activities (no other collapsed day cards). Previous/next, direct day dropdown, Today when applicable, and separate All days overview with progress/warning counts; supports 1–31 days plus any unassigned activities. Initial selection is current day if in range, otherwise first day; a manually selected day is remembered on the same browser. Trip settings separates details, Build plan and Add activity; save details advances to plan building. A day-level Add activity opens a normal preselected form instead of prompts. Activity Done/Reopen remains prominent; edit, skip, postpone, reschedule and delete are in More actions.
- **Explore:** Discover and Saved places are separate views; show six matching cards at a time, with Show more, and existing category filters. Destination guide tabs (Overview, Nearby, Facilities & transport, Sources) render one detail category at a time. The at-a-glance parking/eateries/toilet/transport/access status and not-live limitations remain visible. Nearby recommendations retain the two categories, and Back returns to the originating view/day. No change to curated facts or source records.
- **Ask Companion:** plain-language navigation, chat and suggested questions first; trip context and travel problem actions open on demand. Local-rule assistant limitations and emergency guidance remain visible.
- **Trip review and feedback:** three-step review and two-step feedback, with earlier inputs retained as the user moves Back/Next and switches to History. Validation reveals the relevant step. Saved history, edit/delete, duplicate checks, clear/cancel confirmations and approved memory isolation remain. The feedback screen still explicitly states that real feedback is local only, not sent to the owner.
- **My travel preferences:** friendlier label for Travel Memory; explicit approval, revoke, edit and delete remain. Meaningful empty state points to trip review. Desktop and mobile navigation show four main options plus More.
- **Practice mode:** an optional four-day sample Goa trip (activities, saved place, issue history and previous trip review/approved example lesson). It runs on a separate in-memory copy. Every sample mutation, feedback entry and approval is temporary; sample export is disabled. Exit restores real trip records and prior assistant conversation. Reload discards sample mode. Appearance/onboarding preferences are shared intentionally; no sample day-selection or disclosure metadata is persisted. The sample is labelled on every screen.
- **Presentation:** retains PR-009A Classic, Family, Solo, Comfort, Adventure, device/light/dark, independent text size/spacing and reduced-motion modes. No age/DOB collection, automatic classification or travel recommendation change based on appearance.

## Install PR-009B on GitHub
1. Download/extract the ZIP. Open the inner `travel-companion-prototype-main` directory. Do not upload the entire folder as a nested folder, or upload the ZIP to GitHub.
2. In `pushker17/travel-companion-prototype`, make branch **feature/pr-009b-guided-journey** from the latest working **main**.
3. Review changes on main for independent edits. Replace the following three matching files together, at their exact repository-relative paths:

| File | GitHub path |
| --- | --- |
| index.html | `index.html` (repository root) |
| app.js | `js/app.js` |
| styles.css | `js/css/styles.css` |

The HTML references CSS and JS cache version **009b**. Keep existing `js/data/` and other unrelated files. This snapshot includes PR-009, PR-009A and PR-009B; do not mix file versions. The older release documentation is historical. Optionally upload PR-009B docs and tests/ (updated for this release).
4. Commit **PR-009B: intuitive guided journey and self-service navigation**.
5. Create a pull request: base **main**, compare **feature/pr-009b-guided-journey**. Review and run the acceptance checklist before merging.
6. After GitHub Pages deploys, open the application normally and refresh. Use a private/incognito window to verify first-time onboarding; ordinary browser testing should retain existing records. Do not clear the existing browser's site data. If needed, use Help > Start guided tour or Home > Try a sample trip.

## Testing and limitations
All six Node smoke suites (PR-005, PR-007, PR-008, PR-009, PR-009A, PR-009B) plus JavaScript syntax checks passed on the packaged source. Earlier tests intentionally reflect the new focused navigation and guided forms while retaining the earlier functional assertions. See PR-009B_TEST_CHECKLIST.md. Real-browser launch was attempted and failed because the installed Chromium wrapper has no executable target. Browser/mobile layout, keyboard, screen reader and contrast checks, deployment and first-time-user pilot are not yet verified. No GitHub repository changes were made. This is still a local static prototype: no account sync, live AI, transport availability or remote feedback submission. Existing legacy demo records in saved storage are preserved rather than silently removed. The new blank-state behavior applies only to a clean browser.

## Roadmap decision
After the PR-009/009A/009B acceptance and a self-service pilot with first-time family and solo travellers, proceed to PR-010 secure product foundation (accounts, profiles and backend). See PR-009B_RELEASE_PLAN.md for measurable usability objectives and delivery sequence. This release is a usability gate, not a replacement for the connected MVP roadmap.
