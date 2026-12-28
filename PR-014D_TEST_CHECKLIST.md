# PR-014D acceptance checks
Local result: all 26 Node smoke suites passed, including existing security regressions and PR-014D. Browser/device checks remain pending because Chromium executable is unavailable.

Use a clean test profile or temporary sample; never clear existing customer storage.
- Verify release PR-014D; Home, My Trip, Explore, Ask Companion and More unchanged.
- Set Pune, a stay locality and a dietary preference in Travel DNA. Explore Food; check the dietary reminder and generic idea disclaimer. Check budget/time/comfort flags, and practical checks.
- Browse another city: no first-city locality/arrival or current-trip repeat label. Return to My trip.
- Add an exact recommendation; it remains available but is lower priority. Historical visits are only used with consent, and never treated as enjoyment.
- Save and recover a guest trip; preferences and previous data are retained. Sample/temporary changes remain isolated. Historical consent off/on and approved preference pause/change still work.
- Existing regression workflow must pass. CSP connect-src 'none', empty discovery origin and account config unchanged.
- Browser/device checks pending where the local runtime has no functioning Chromium executable.
