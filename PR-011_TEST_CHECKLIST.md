# PR-011 acceptance and pilot checklist
Run all Node smoke suites; existing read-only workflow runs them on PR/push. Real browser test is supplied; run in Chromium and verify on actual phone after deploy. Use synthetic trips, not pilot personal data.

| Check | Expected |
|---|---|
| Fresh guest | Welcome and blank Home. DNA empty by default. No mandatory setup. |
| Previous guest records | Continue as guest stays blank and temporary; only explicit Recover loads older DNA and trip records. |
| Old workspace | Older trip, activities, guides, memory, feedback, issues, review and journeys accessible; no new property required. |
| DNA discovery | Explore, Trip settings, Memory link to same optional page. Existing navigation and visual themes unchanged. |
| Save defaults | Choose Food and 4 hours, Save; active preferences show count. |
| Trip override | Choose 1 hour per visit; defaults remain. Select No preference / limit for this trip for a field; clear trip choices to inherit again. |
| Draft | Change without Save, press phone Back and cancel → draft remains; confirm → old page returns, saved settings unchanged. |
| Recommendation | Food preference reason visible; >1-hour visit marked outside limit. Costs/access/transport not verified. Nearby guide tabs/history and practical info remain. |
| Day plan | Goa two-day trip; save 1 hour per visit, 2-hour daily, 60-minute gap. Generate adds only eligible estimates; leaves empty slots if necessary. Existing entries kept. |
| Manual edits | Manually add longer visit or inadequate gap; warnings visible; user still controls plan. Check unknown duration/time. |
| Archive | Start new trip; defaults remain; archived override resumes with its old trip. |
| Consent | Off → no memory match in DNA; on plus approve positive lesson → reason appears. Existing nearby history logic retained. |
| Privacy | Delete all Travel DNA → clears default/current/archive choices, keeps activities and reviews. Sample and temporary mode isolated. |
| Account | If enabled later, stage DNA, explicit cloud save; log in as different test user → no first user's DNA; first user returns → choices restored. Live RLS test still separate. |
| Security | No new third-party scripts, network calls or keys; existing CSP, validation, backup, stale-write and deletion checks pass. |
| Layout | Test 320, 360, 390, 768 and 1440-pixel widths; no horizontal overflow; screens readable in dark/comfort modes. |
| Full regressions | Home, Trip day selector, Explore/Candolim guide/back, Help, reviews and feedback form reset, memory/consent, pilot reports, guest, native back. |
| Footer | Footer says PR-011. Five asset version parameters are v=011. |

**Developer verification:** 15 Node smoke suites (including simulated account transport) run in build. Chromium launcher failed before any page rendered because the binary is missing; real browser suite and physical-device checks are pending. PR-011 is a local package, not a live GitHub deployment.
