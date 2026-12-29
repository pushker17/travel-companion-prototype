# PR-020A/B — Platform, Mobile & Offline Readiness

**Baseline:** `pushker17/travel-companion-prototype`, deployed and validated PR-019, main commit `964ee0b5061a27046013e2a1e3ce4d24c5cd80d5`. Roadmap v0.12. One additive change set; no production change performed.

## PR-020A: platform decision and mobile beta foundation

Use the existing responsive web application as a Progressive Web App (PWA). Build on the existing guest, accessibility, budget, priorities, readiness and itinerary screens instead of duplicating the application in native wrappers. The same web deployment works in a supported browser, with a relative manifest scope/start URL (including a GitHub Pages project subpath), original lightweight 192/512 px icons and standalone display mode. No app-store account, native project, SDK, subscription, location or notification permission, cross-device migration, provider activation, or store release is introduced.

- Open the existing **Help → Install & offline use** disclosure. In browsers that expose an installation event, **Install app** opens the browser's own confirmation only when clicked. If no event is available, use the browser menu; on iPhone/iPad, use Safari Share → Add to Home Screen if available.
- Installation and offline preparation are separate. Installing the app does not transfer records across browser profiles or installed contexts. On any device, keep the original browser records and use the existing explicit guest recovery. There is no account sync or backup import in this release.
- Current appearance/style modes, mobile navigation, Help, feedback, larger text, reduced motion and access controls remain. New controls have labels, 44 px minimum button heights, keyboard focus, and status text; no extra main navigation.
- Android/iOS pilot readiness is a **candidate**, not physical-device/store certification. PWA-first is a deliberate scope decision; evaluate native only after user feedback, browser/device gaps, and a privacy/cost review.

## PR-020B: opt-in offline capability

Open Help → Install & offline use → **Prepare offline use** while online. Wait for **Offline package ready** and activation; then test reopening in airplane mode. Offline support is optional, local to this browser/profile. The service worker does not register on ordinary app loads or on opening Help. It downloads a fixed, hashed set of ten public shell resources (HTML, CSS, existing local JavaScript, platform controller, manifest, two icons) only on explicit preparation, then supports browser-managed release updates. The cache is scoped to the exact repository path and version. No broad caching or background jobs.

- Core locally stored trip and itinerary planning, budget, readiness, My Priorities, curated destination guides, reviews, history and local Companion cues remain available from the cached release. Explicitly recover the guest workspace (or begin a temporary session) as before. Any intentional offline changes use the existing local data-validation and stale-write protections. No data migration or auto-save to servers.
- The offline copy is not a backup. Device storage can be cleared, evicted or restricted; internet indicator is the browser's reported connectivity, not independent reachability. If an asset is missing from the cache, offline readiness is not claimed.
- New PDF imports need an internet connection to load the existing lazy local parser. Previously imported trip records remain usable offline. Offline external maps/routes, live prices, weather, booking, emergency monitoring, real-time discovery or cloud account features are not supported. No automatic sync or push. The existing PDF vendor files are unchanged and are **not** part of offline pack.
- Online navigation prefers the current server HTML; fixed assets also prefer the network/revalidation. If network access fails, only exact allowed URLs fall back to the matching public release. Redirected, mismatched or incorrectly served setup resources are rejected. Arbitrary URLs, query variants, other projects, uploads, API responses, PDFs, account/session data, authorization-bearing and range requests are not cached or given shell fallbacks.
- Use **Remove offline files** to unregister the exact app worker and delete only its scoped public cache(s). No browser-wide data clearing, no records/preferences deletion, no automatic reload or discard of drafts. Close all app windows before enabling again. If other service workers manage the path or connected services are configured, preparation is paused. If an update waits for old windows, close all app windows and reopen online; no forced reload.
- The existing CSP is unchanged: no external connections, same-origin scripts/workers only, no inline handlers. The integrity list prevents partial/mixed-release setup, not a compromised origin. Offline files are public, not a replacement for the password-protected backup.

## Deploy one ZIP

1. Create branch `pr-020ab-platform-offline-readiness` from the verified main commit above. If main changed, compare before upload rather than overwriting independent work.
2. Extract ZIP and upload every file in `PR-020A-B_CHANGED_FILES.txt` at its exact relative path. **No new directories are needed.** In particular the root `sw.js` and `manifest.webmanifest` must be in the root alongside `index.html`; upload the two PNG icons as binary files in existing `js/`, not as text. The `tests/qa/browser.cjs` and `tools/run-qa.mjs` changes are required for the end-to-end gate. Do not upload the ZIP, separate CSV, vendor files, any test data, secrets or node_modules.
3. Create a single PR and run both pre-existing GitHub actions (regression + complete E2E). Do not merge on failure. Browser tests must run in required mode, not skip/block. No CI permission changes.
4. Merge when checks pass, wait for GitHub Pages deployment, confirm footer PR-020A/B and use the pilot checklist below. Live deployment is separate from local development.

## Beta pilot checklist (run after deployment; use disposable records)

- Chrome/Android on at least two physical device sizes: app installed from browser (if offered), icon, standalone title/launch, portrait/landscape, browser Back, keyboard, touch targets, font enlargement, dark mode and reduced motion. Verify app data in original profile is unaffected.
- Safari/iPhone and iPad: Add to Home Screen where supported, standalone launch, notch/safe areas, large text, VoiceOver, entry/recovery, optional offline preparation in the same installed context. Verify any storage separation; never delete browser records to try again.
- From a real saved workspace only with the owner's permission: note records before update, reload online, recover explicitly, confirm original trips/priorities archived data and edit persist. Prepare offline, wait for readiness, switch airplane mode on (Wi-Fi/cellular off), reopen, recover, navigate all core tools, make one intentional test change, reconnect/reopen and check it remains local. Verify PDF import after reconnect.
- On disposable records: disable assistance and category cues, remove offline files, close all app windows, reopen online and verify saved data survives. Test incomplete download/evicted files, restrictive/private browser contexts, and not-ready warning. Report device/browser version, exact steps and outcome through existing pilot reports; no sensitive personal information in reports.
- Device/assistive technology certification, storage pressure across OSs, app-store publication, a full security audit, and future connected/native modes are not claimed by automated Chromium simulation.

## Maintenance & rollback

Run `node tools/build-offline-pack.mjs --check` and `node tools/run-qa.mjs --browser=required` (existing pinned browser dependencies). For future releases, increment the release identifiers consistently (HTML asset URLs, app release, platform controller, worker, manifest, cache verifier and release-specific tests); regenerate the fixed integrity map with `node tools/build-offline-pack.mjs --write` and rerun full QA. The digest gate rejects otherwise. Do not directly modify deployed configuration while offline support is enabled; plan new release/configuration and disable or retire paused offline pack before connected service activation.

For planned rollback: while PR-020A/B is available online, users with prepared offline files should use **Remove offline files**, close all app windows, and reopen online before reverting. Online-first navigation will show earlier deployed HTML even if an old registered worker remains. A 404 for sw.js alone does not reliably unregister an existing offline worker; for emergency rollback, publish an explicit retirement worker at the same scope that only deletes this app's public cache prefix and unregisters itself, then verify activation/new online load. Do not clear all site data or delete record-storage keys. A previous version's already-cached shell may remain offline until removed or retired. Primary trip schema and UI preference schema are unchanged and compatible with PR-019.

## Platform references (evaluation)

- MDN, Caching (Progressive web apps): https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Caching
- web.dev, Installation: https://web.dev/learn/pwa/installation/
- web.dev, Installation prompt: https://web.dev/learn/pwa/installation-prompt
