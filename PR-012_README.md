# PR-012 — Intelligent Decision Engine & Dynamic Travel Alternatives
**Base:** PR-011 (owner-merged and live-tested). **Branch:** `pr-012-decision-engine` → pull request into `main`.

## What's new
### More varied itinerary generation
- Existing suggestions were distinct only per-day. PR-012 avoids repeating the same normalized title or recognized destination guide across the entire current trip, including existing and already generated activities. Repeated generation does not pad with duplicates.
- Selects from the same curated recommendations and existing current interests / consented, approved memory scores. Category variety is a small ranking preference, not a reason to ignore fit or user choices. The generator attempts one slot per day across the trip before filling a second, to spread scarce suggestions.
- Existing activities aren't moved or deleted. Even without Travel DNA, generation now checks estimated time intervals and a default 30-minute planning gap, rather than blindly filling fixed slots. DNA max activity time, daily limit (activity sum + estimated gaps) and user gap still apply.
- If tight explicit time limits leave no catalogue fit, the generator can add distinct short **generic** ideas for selected interests (e.g. short local snack tasting, short craft browsing, photo stop, quiet downtime). These are flexible activities, not verified venues, and must be checked. It never claims an unknown venue is open, cheap, accessible or safe.
- Unfilled slots are intentional. You can use Plan B to compare additional flexible ideas, change preferences, manually add something appropriate, or simply leave time free. Generated plans are editable as before.

### Plan B decision engine
- My trip → Day view → **Plan B** (fill an open slot), or planned activity → More actions → **Find alternatives** (selected activity). Also Ask Companion → **Open Plan B**.
- Select an existing planned activity or open slot/day. Choose change of plans, bad weather, closure, reported 30/60/120-minute delay, comfort, cost or access/transport concern.
- Compare up to three distinct suitable estimated alternatives (different activity categories when possible); plus conditional move and/or postpone choices for an existing activity. Time slots are a bounded daytime grid, not real route times.
- Weather uses generic food/rest options only with explicit shelter/current-conditions checks. Comfort/access and cost concerns narrow options and highlight unknown facts. A delay starts from the planned time (09:00 for an open slot). Closure/weather move suggestions are on a later trip day only, subject to verification. No booking or external action.
- **Review replacement** retains the original as Postponed and adds a new Planned record in one commit. **Review move** updates the same activity ID/time/day; **Review addition** adds a record; **Postpone activity** keeps the original and leaves time free. Every mutation requires an explicit confirmation. Cancel, Back and Keep my plan change nothing. Completed/skipped/postponed rows cannot be altered via Plan B; existing editing/rescheduling controls remain.
- No dates, missing times/durations or impossible constraints may prevent timed options. No distinct options means no fabricated availability. The rules do not infer real-time weather/traffic, booking conditions, arrival times, prices, mobility/access, or emergency conditions.

## Merge from GitHub
1. Verify deployed footer says **PR-011** and `main` is the corresponding working branch. If you have made other changes since, compare and reconcile before replacing.
2. Open https://github.com/pushker17/travel-companion-prototype. Create **pr-012-decision-engine** from `main`.
3. Extract the ZIP, open inner `travel-companion-prototype-main`. Upload ONLY the matching files listed below to your new branch; do not upload a nested project folder.
   - root: `index.html`
   - `js/`: `app.js`
   - `js/css/`: `styles.css`
   - `tests/`: all files (updated release assertions, intentionally updated PR-005 fixed-fill test, PR-011 browser expectation, new PR-012 suites, account navigation regression)
   - root: the five PR-012 markdown docs
4. Account configuration, client, account script, guide data, `supabase/`, `tools/`, `.github/workflows/`, and `.gitignore` are unchanged; do not replace them. No Supabase setup or new provider keys needed.
5. Open pull request to **main**; review diff and wait for existing CI. Its glob runs the new smoke suite. Merge all runtime files together, then wait for GitHub Pages deployment and reload. Footer PR-012 and five asset query versions `v=012` should appear. Do not clear browser data.
6. Use sample/temporary mode or synthetic trip for regression checks. Explicitly Recover saved guest trips when recovering a real trip. See PR-012_TEST_CHECKLIST.
7. If a regression appears, revert the PR merge rather than deleting local storage. No schema/storage-key change; new decisions use existing status/time/reason fields and remain editable in PR-011.

## Verification
`node --check js/app.js`; `for suite in tests/*smoke-test.js; do node "$suite" || exit 1; done`.
For real browser test, run `python -m http.server 8765` at repository root then `CHROMIUM_PATH=/path/to/chromium node tests/pr012-browser-test.js`. The included Playwright suite requires a working browser binary. The local development environment has a Chromium launcher but no underlying executable, so browser and actual Android/iOS tests are pending. Live PR-012 has not been deployed by the assistant; live PR-011 was verified separately. Simulated account transport does not replace live Supabase RLS verification.
