# PR-017A–D — Intelligent Trip Budget Management

**Release candidate:** 28 December 2026  
**Verified starting point:** GitHub `pushker17/travel-companion-prototype`, main at merged PR-016 commit `64d82ac9e49b3340d60daa3bd039fefe899f594b`  
**Suggested branch:** `pr-017a-d-intelligent-trip-budget`  
**Roadmap:** Intelligent Companion v0.10, stage 7. Four stages, one deployment overlay.

## Changes at a glance

| Stage | Delivered |
|---|---|
| A — Foundation | Optional trip allocation, original allocation, reserve, eight currencies, six cost categories; manual entry, date, estimate, actual payments, refunds, settlement and edit/delete. |
| B — Plan integration | One ledger scoped to the trip. Home, My trip and Explore show budget at a glance. My trip → activity → More actions → Add/Edit activity cost. Link one cost record to each itinerary activity, named accommodation or arrival transport. Each cost is counted once. Daily and category breakdown; archive/reopen with the existing journey. |
| C — Comparison | Add manually sourced alternative totals to an eligible cost. Enter and confirm matching trip share, travellers, rooms, nights, taxes/fees, currency and inclusions. Price-ranked alternatives show difference from current estimate, projected balance and reserve-aware affordability; unknown costs make balance provisional. Explicitly choose Use estimate if desired; no payment, booking or itinerary change. |
| D — Retrospective | Explicit one-time planning forecast snapshot, original/current allocation vs recorded spend, saved forecast/category variances, unresolved/unknown amounts and final savings/overspend only for reconciled completed/cancelled trips. Budget review follows selected trip in Review and My journeys. Explicitly approved final budgets may be viewed manually as a reference in future setups; no automatic profiling or budget changes. |

There is no new main navigation tab. The **Trip budget** card opens a detailed budget subview, labelled as part of My trip. Edit forms and comparison details stay there, retaining the existing design, colour modes, and navigation. No new paid services are activated. Existing catalogue recommendations are not labelled with invented or assumed prices.

### Example (illustrative, not live quotes)

1. Allocate INR 40,000, including INR 2,000 reserve.
2. Enter accommodation estimate ₹14,000, paid ₹4,000, refund received ₹1,000. Recorded net spend ₹3,000; known remaining estimate ₹11,000; accommodation forecast ₹14,000.
3. Link an itinerary lunch estimate ₹1,000. When all linked obligations have estimates, known projected spend is ₹15,000 and projected balance ₹25,000; after reserve ₹23,000.
4. Compare an equivalent hotel alternative costing ₹10,000: ₹4,000 less than the current estimate; projected cost ₹11,000 and projected balance ₹29,000 (₹27,000 after reserve).
5. A ₹50,000 equivalent option would produce a projected deficit of ₹11,000 (₹13,000 after reserve). Unpriced items make any result provisional.
6. At the end, record final payments and refunds, explicitly settle open entries and mark the journey complete or cancelled to see the final recorded outcome. Save a planning forecast before the costs evolve to compare against it.

### Accounting and product decisions

- Fixed integer minor units, not floating-point accumulation. INR/USD/EUR/GBP/AED/SGD/THB use two decimal places; JPY uses zero. Currency fixed once a budget is created; no foreign-exchange conversion. Limits: 150 cost records and 60 saved alternative prices per trip; large record limits additionally inherit the existing storage guard.
- Budget is for the trip share the user chooses to track, consistently across current and alternative costs. No automatic splitting, no collections, banking or payment credentials. Record cumulative gross payments (including deposits) and cumulative refunds; net is gross minus refund. Never record a deposit a second time as a separate expense for the same cost. Each reservation/arrival anchor has one linked record; manual separate costs support additional transport, meals, etc.
- Open forecast = max(total estimate, net paid), not estimate plus actual. If estimate is blank, the forecast is unknown and known actual still counts. Settled cost = net paid, including explicit zero. Cancellation remains pending until any fee/refund has been settled. Reserve is within allocation and never added to spending. Price options are not separate expenditure records.
- A missed price is unknown, not zero. All active/completed itinerary items and identified stay/arrival are uncosted until linked; skipped/postponed items have no assumed expense but existing costs stay and can be reconciled. Linked costs remain when activities/reservations change or are removed. A changed link is flagged and must be consciously detached, reconciled or replaced by the user. Existing dates and plan changes do not erase payments. Where an expense date is omitted the current linked itinerary date is used for daily breakdown (or Undated).
- Original allocation retained on edits. Capture the planning forecast once, by choice; baseline includes number of unknown/changed costs, so the variance may be partial. Final recorded outcome requires explicit journey lifecycle and all entered obligations settled and known, with no uncosted required or changed links. It cannot prove that all real spending was entered.
- Only manually comparable prices are ranked, cheapest first, and reserve-aware. No automatic filters against unknown catalogue prices. If the same-scope basis or linked entity changes, prior comparisons are removed/invalidated; actual payments/refunds never change when applying an alternative estimate. Compare only the same trip share and all-in cost.
- Budget preferences are separate from My Priorities and Travel DNA. An explicit approval of a reconciled budget allows a read-only reference from archived journeys; no automatic learning, price inference, or new obligation storage.
- Guest budget data follows normal local travel records; sample/temporary records are memory-only. If a future owner enables account functionality, budgets follow the existing explicit account-save and guest-copy workflows; no auto upload. Backup includes budget records, and per-trip budget removal or Privacy & Security → Delete trip budgets (including archived) removes budget records only. It does not delete the trip/activities or related reviews. Do not enter booking references, card/bank details or private identifiers. Guest browser storage is not an encrypted vault; use protected backups.

## Compatibility and validation

The 14 existing files being replaced matched the blob hashes of the specified GitHub main baseline. Changes preserve the app shell, CSS palette, routes and major navigation, current storage key and schema version 1; budgetPlan is an optional, strictly validated nested trip record (also in the archive). Old data is not migrated or written merely by viewing. Existing account config/client, broker, permissions, CSP, privacy/backup mechanisms and non-budget functionality are retained. No new libraries, network endpoint, secret or provider activation. All five existing asset URLs use the new cache token `pr017ad`. Prior regression expectations are changed only for the new release/cache marker and the security test's precise feature-section boundary, which is extended to scan budget code.

See the accompanying test checklist and validation report. Browser acceptance is included but must be executed in staging / after merge, since the Chromium executable is unavailable in the build environment. Automated smoke tests use synthetic records, not real user data. Tests do not constitute a full penetration test or production-account validation.

## Deployment — one package, one pull request

1. Before changing anything, check GitHub main still points to `64d82ac9e49b3340d60daa3bd039fefe899f594b`. If it changed, review the diff and reconcile the package; do not overwrite later changes. Download a password-protected backup in the existing application's Privacy & Security area; keep it somewhere private, never in GitHub.
2. Create branch `pr-017a-d-intelligent-trip-budget` from **main**.
3. Extract this ZIP. Upload every listed file to the matching path at repository root (see `PR-017A-D_CHANGED_FILES.txt`). The ZIP is a changed-file overlay, not a complete repository. Do not upload the ZIP itself, delete other files, replace unchanged account configuration, or include personal records/credentials.
4. Open one pull request into main. Check GitHub Actions, diff, and acceptance checklist. Local staging can be tested with `python -m http.server 8765` from the complete branch checkout. Run `node tools/check-connected-readiness.mjs --require-offline`; do not run any provider-account configuration tool to enable services.
5. When green, merge. Wait for GitHub Pages deployment and refresh without clearing site storage. Verify **Pilot release PR-017A–D**. Use Sample trip for non-destructive live validation.
6. If any regression emerges, revert the merge through GitHub promptly, preserve the protected backup and avoid deleting browser data. Do not write budget records on the reverted older build until recovery has been reviewed.

**No merge, live deployment or inspection of personal account/browser data was performed in development.**
