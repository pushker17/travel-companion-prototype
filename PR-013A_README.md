# PR-013A — Intelligent Learning & Explainable Recommendations

Base: actual GitHub main retrieved at commit `70b67165049b483768c298106732db4a4d9a16f9` (PR-013 plus the owner's removal of the unused root workflows folder). Main was copied as a read-only snapshot; no direct GitHub changes.

## What you will see
- Explore recommendations, destination guides and new alternative/addition cards in Plan B have a compact **Why this? · Personalise** disclosure.
- Read the recommendation reason and planning limitations; choose more or less of a category, or expand **This specific place** for a known guide. The user chooses **This trip** or **Future trips**, then explicitly confirms; closing without choosing saves nothing.
- More raises priority. Less lowers browsing priority and excludes matching new automatic itinerary/Plan B ideas. Manual browsing/add and existing itinerary records are not blocked. A trip choice overrides a future default; exact place overrides category within the same scope. Hard time feasibility and geography remain unchanged.
- Future choices are profile defaults for this and later trips when the existing history personalisation consent is enabled; otherwise they remain inactive. This-trip preferences apply without history consent. No consent is changed automatically.
- **More → My travel preferences**: Recommendation preferences (scope, status, change more/less, pause/approve, remove, reset). Review completed experiences prompts for categories of completed activities. Completion does not prove enjoyment; no choice is written unless confirmed. Archived activity prompts require existing consent. Temporary guest supports trip-only practice; sample choices disappear on exit.
- Every new control uses existing validation, escape, transaction, workspace and explicit-save rules. No data migration, new storage key, network, backend, new dependency or automatic travel changes.

## Upload and merge
1. Create **pr013a-intelligent-learning** from the latest **main**. Review any independent edits after the baseline commit above before merging.
2. Extract ZIP and open inner **travel-companion-prototype-main/**. Upload files to their existing paths (not a nested project folder).
3. Replace together `index.html`, `js/app.js`, and `js/css/styles.css`.
4. Upload `tests/` contents into existing `tests/` (especially added `pr013a-smoke-test.js` and `pr013a-browser-test.js`, changed release fixtures, extended simulated account test).
5. Add five PR-013A documentation files at root. Keep existing `.github/workflows/pr009c-security.yml`, tools, account scripts/config and `.gitignore` unchanged. Do not re-create root workflows. Supabase remains deferred; no DB changes. The generated GitHub Pages workflow warning is separate and not modified.
6. PR base **main**, compare **pr013a-intelligent-learning**. Required **Travel Companion regression checks / smoke** still runs every `tests/*smoke-test.js`. Merge after green checks. Deploy Pages; refresh and verify footer **Pilot release PR-013A** and asset references `v=013a`. Do not clear browser storage.
7. Use synthetic or temporary guest records for acceptance; recover existing guest trips explicitly when checking saved data.

## Verification
Run Node syntax checks and all 18 smoke suites. Real browser script: serve project on port 8765 (`python3 -m http.server 8765`); `CHROMIUM_PATH=/path/to/chromium node tests/pr013a-browser-test.js` (requires Playwright and working Chromium). Browser launch attempted but the local Chromium executable was missing. Actual browser/physical mobile deployment acceptance and production Supabase remain pending; simulated account transport is covered. 
