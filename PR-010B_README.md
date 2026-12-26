# PR-010B — Pilot readiness and private feedback handoff
Baseline: PR-010A.1 (fresh guest and explicit recovery). No Supabase setup needed.
This is a consolidated package, not a new UI, a live deployment, or a connected feedback system.

## What users see
- Existing Home, Trip, Explore, Assistant, Review, Memory, Feedback, Journey, Privacy and account experience remains.
- Help > Pilot help & report an issue: compact FAQ and separate report form.
- Improve this app: Report an issue, Suggest a feature and Share pilot feedback. Existing validated feedback and history remain. Select a saved record to prepare its own report; review/edit its contents.
- Explore > curated guide > Sources: Report outdated information; guide name prefilled, no automatic publication.
- Footer shows PR-010B. Forms group optional details under a disclosure. Report preview is selectable, copyable, shareable through supported device share, and downloadable as a plain text file.
- A report is not automatically delivered. Agree a private contact channel with your testers first. Ask them to send the reviewed report manually. No tracking, external API, owner inbox, uploads or feedback database added.

## Merge instructions — do not mix packages
1. Confirm your current main is PR-010A.1 and download a backup ZIP of your repository. If main differs, reconcile the changes rather than blindly replacing files. Do not clear site data.
2. Create branch `feature/pr-010b-pilot-readiness` from your current main at https://github.com/pushker17/travel-companion-prototype.
3. Extract this ZIP. Open inside `travel-companion-prototype-main/`; do NOT create that folder inside the repository.
4. Replace exactly these matched runtime files on the new branch: `index.html`, `js/app.js`, `js/css/styles.css`. All five HTML asset links carry `?v=010b`. The baseline's existing `js/account-config.js`, `js/account-client.js`, `js/account.js`, `js/data/` and `supabase/` are unchanged. Keep any deliberate configuration in your own repository; PR-010B assumes guest-only because Supabase is deferred. If you already configured Supabase, reconcile the exact project-origin CSP in index.html (never relax it) and preserve your public config; do not copy secrets.
5. Upload the updated `tests/` files (existing browser/smoke versions updated to the release suffix, plus the two new smoke tests and one browser test), `.github/workflows/pr009c-security.yml`, and merge `.gitignore` entries with any already present. Upload PR-010B markdown docs to root. GitHub hides dotfiles in some upload tools; use Git CLI or create them by exact path. Do not commit local credentials, report exports or tester data.
6. Open PR with base main, compare feature/pr-010b-pilot-readiness. Review diff and green automated checks. Use an HTTP server and run the checklist on a real desktop, Android and iPhone where available; approve before merge. A smoke pass is not a browser/security audit.
7. Merge after acceptance. Wait for GitHub Pages deployment; open https://pushker17.github.io/travel-companion-prototype/?v=010b (confirm your actual Pages address in Settings > Pages). Refresh; confirm footer PR-010B and test fresh guest and explicit recovery. Do not clear storage to force refresh; old data may be there.
8. If release fails, revert the merge commit in GitHub rather than mixing older/newer files. Reverting code does not restore deleted browser data.

## Pilot acceptance
Use synthetic names and observations, never real credentials or sensitive travel records. Send reports privately via a user-agreed channel. Maintain an owner-only issue tracker with release, impact, screen, reproduction, expected vs observed, device and resolution; do not paste private trip information into public GitHub issues. No live pilot claims. See test checklist. PR-011 starts only after baseline browser checks and pilot defect triage.
