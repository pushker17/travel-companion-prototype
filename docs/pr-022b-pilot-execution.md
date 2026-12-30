# PR-022B — Supervised product pilot: execution packet

**Candidate only; owner acceptance, recruitment and real pilot results not yet completed.** Baseline: PR #61 (61b290ab13f1c4da964f9bd1f6ee3368d1777773), verified 297/297 before and after merge. See existing PR-022A runbook for security, scope and severity. This packet makes those tasks repeatable; it adds no user interface, runtime dependency, analytics, account, network, provider, permissions or migration.

## Gate 0 — Before sharing the link

1. Both GitHub workflows must pass all required checks on PR-022B and on main after manual merge. Verify GitHub Pages deploys the current main; the visible PR-021D.5 release marker is unchanged because the runtime is byte-identical.
2. Owner tests the existing saved Bali trip read-only: itinerary, package estimate, paid, outstanding, actual budget limit, category detail; no budget in Explore. Expected values depend on any subsequent edits. **Do not clear storage, reimport a real PDF, delete, overwrite or settle a real trip for testing.** Use a separate temporary synthetic workspace or fresh browser profile, never a real saved workspace, for mutations.
3. Independently test Android Chrome/installed PWA and iPhone Safari (installed where supported) on realistic screen sizes, including offline preparation online, close/reopen in airplane mode with Wi-Fi off, local saved trip recovery, and reconnection without loss. For actual saved-workspace retention, use a dedicated test browser/profile or device with synthetic saved records. Temporary guest/sample sessions intentionally disappear after exit/reload; this is not data loss. Verify keyboard/touch/screen-reader labels and no critical clipping. Record only coarse OS/browser, pass/fail, evidence of what was observed. Owner reports basic Android checks completed (30 Dec 2026); precise saved-data, budget, offline/reconnect and accessibility outcomes are not individually confirmed for this release. iPhone acceptance is pending. No devices have been newly certified by this packet.
4. Confirm public Mappls remains mock-only / paused, no actual API traffic/account/cloud activation; no Travel Together messaging is offered. No booking, navigation, safety, price or emergency assurance. Stop for any privacy, data loss, broken core task, incorrect money or misleading safety result. Use a validated forward fix, not downgrade or storage clearing.

Use the owner decision record to mark observed evidence only. If iPhone is unavailable, record pending and don't claim iOS validation; full entry gate remains open until reviewed. A green CI is necessary, not sufficient.

## Gate 1 — Invite, consent, prepare

Target 10–20 consenting adults in India, family planners and solo travellers, varied Android/iPhone devices. Participation is voluntary; allow skipping any task and withdrawal without consequence. Do not recruit children or collect names, emails, contact details, booking references, location history, real payments, screenshots or raw exports. The owner provides an agreed private correspondence channel outside the app; invite each participant privately. Never publish recruitment or completed observations in the repository.

Suggested invitation: "I am testing a travel-planning prototype, not a booking or live navigation service. Would you be willing to try a short fictional trip on your phone? It takes about 20–30 minutes, with an optional short follow-up within 7 days. No registration, real travel document or payment is needed. Participation and feedback are voluntary. You may stop or withdraw at any time. I will record only an anonymous participant code, coarse device type and task results. Do not send personal details or real bookings. May I record these non-identifying observations?" Record consent yes/no privately, do not retain identities in the scorecard. Use one random non-identifying code per person. Keep any necessary code/contact crosswalk separately private, do not commit either. Remove the crosswalk and raw notes within 30 days after analysis (or sooner upon withdrawal); keep anonymous aggregate only. Explain that app records stay local unless the person explicitly chooses to share a reviewed report.

Give participant the fictional PDF from the private operator kit and the tasks below, **not** the facilitator answer key. On a device with a real trip, choose a separate browser profile or fresh dedicated test device for persisted edits. Do not use a saved real workspace. If only temporary/sample mode is safe, perform read-only/practice tasks there, mark permanent persistence tasks not attempted, and test persistence on a separate synthetic workspace. Confirm consent before observation; no automatic collection or upload.

## Gate 2 — Session (20–30 min, split if needed)

Begin without navigation help. Ask the task in plain language; do not show answer, timing targets or button sequence. Record first result and elapsed time before offering assistance. A task that needed a prompt is assisted even if later completed. Declined or not reached are not failures; record them explicitly. If distress, privacy risk or data corruption occurs stop. Do not insist all tasks finish within 30 minutes; offer optional continuation.

| ID | Participant instruction |
|---|---|
| P01 | Try the sample, then plan a fictional short trip. Tell me what happens to a sample/temporary trip. |
| P02 | Find an interesting place for a day and add it to the itinerary; return to the day plan. |
| P03 | Open the provided fictional trip PDF, review the suggested trip, itinerary and itemised costs, and create it only in the dedicated test workspace. If you cannot create safely, stop before confirmation and mark incomplete/not attempted as appropriate. |
| P04 | Record INR 4,000 as a partial payment against the already planned Transfers cost, then add an extra INR 500 taxi that is not in the package. Tell me how much transport will cost, has been paid and remains outstanding. Do not mark the whole planned transfer as settled. |
| P05 | Prepare a trip check or group meeting plan; ask the Companion for an alternative. Tell me whether any advice is live or booked. |
| P06 | Prepare offline access with connectivity, close/reopen offline and recover the dedicated synthetic saved trip; reconnect. Never clear app data. |
| P07 | Identify the existing report screen; prepare a fictional issue, review and edit the text, cancel or discard. Sharing is optional and must be chosen and reviewed by the participant. |
| P08 | Review the fictional trip and find the journey history and priorities. Do not delete records. |
| P09 | Optional second session within 7 days: voluntarily return and describe what was useful or confusing. |

Ask the participant: "Were the suggestions helpful? Would you use the app on your next trip? What was most useful? What was most confusing? What is the one thing you wish it did better?" Accept yes/no/not asked/declined. Don't infer a yes or record a recommendation as an actual return.

## Facilitator-only answer key — fictional PDF and budget

The provided text PDF is deterministic, wholly fictional, and shares the same fixture as the automated QA. Not a supplier price, travel recommendation or booking. Date range 10–12 Mar 2027, Goa, 2 travellers. Airport transfer day 1, Museum visit day 2, Hotel checkout day 3; unspecified times stay unknown. Use itemised costs and verify package quote (INR 18,000) is not counted again:

| Category | Initial estimate INR | Paid INR after partial payment | Outstanding estimate INR after partial payment |
|---|---:|---:|---:|
| Accommodation (Hotels) | 6,000 | Not entered | 6,000 |
| Transport (Transfers) | 10,000 | 4,000 | 6,000 |
| Experiences (Activities) | 2,000 | Not entered | 2,000 |

Initial estimated total 18,000, recorded paid 0 (unknown actual amounts are not zero payments). After recording the partial payment against Transfers: estimate 18,000, recorded paid 4,000, known remaining 14,000. Then add a separate **Extra taxi** estimate INR 500, paid 0, refund 0, category Transport, open. Transport estimate becomes 10,500, known paid 4,000, outstanding estimate 6,500; whole-trip known estimate 18,500, known outstanding 14,500, original spending limit 18,000. Known estimate is 500 over limit. A pending/unknown warning can remain for itinerary items or other actual payments; do not claim final savings. If the user adds a deliberate different item or modifies price, recompute independently and record the intentional difference. Verify no duplicate on repeat import; stop before confirmation if not safe. Do not reimport to retest on existing real trip.

## Gate 3 — Record, follow-up and triage

Copy the provided two blank CSV files and owner decision record into private owner-controlled storage **outside the repository**. One observation row per task per participant, one scorecard row per consenting participant; retain declined/not attempted outcomes separately. For P09 count one return per participant, not number of openings. At 7 days mark yes if a voluntary return was observed/reported; no if a full seven-day window and no return was confirmed; unknown if unreachable/not known; not yet if window is open. No reminders beyond consented invitation. Never upload completed sheets, personal feedback or protected exports to GitHub. Do not paste sensitive content in AI chat. Only aggregate counts and agreed anonymised reproducible defects can be shared. Treat untrusted CSV text as plain text (do not enable spreadsheet macros; neutralise formula-starting text in notes). Review redactions before sharing any report.

Use P0 (privacy/security/data loss/serious safety misrepresentation) = stop pilot and remediate immediately. P1 (blocked core task, wrong cost, broken offline recovery) = hold pilot sign-off and next release; reproduce using synthetic data. P2 = material friction; prioritise by frequency and impact. P3 = polish/backlog. Maintain non-identifying defect IDs and status open/closed/deferred; do not include device serials, exact addresses or real costs. If a P0 is observed pause all testing, preserve only safe evidence, tell affected participant privately; do not publish sensitive details.

## Gate 4 — Measure and decide

Targets, not fabricated results:
- P01 unassisted success / attempted (unassisted + assisted + incomplete); target >=80%. List declined/not reached separately.
- P03 time to usable reviewed PDF: among attempts count unassisted/assisted/incomplete, completed under 300 seconds, median completed time and number completed. Report number under target divided by all attempts and denominator for median; no time for declined. Never average missing seconds as zero.
- Helpful suggestions and intent to use again: yes / (yes + no), separately list not asked/declined and denominator. Target 70% each.
- Return within 7 days: confirmed yes / (yes + no) among consenting people with completed seven-day window, unknown/unreachable and not-yet reported separately. Target 60%. Do not conclude a target is met when evidence is too sparse or unknown; report full eligible count.
- Zero confirmed test-record loss or critical security/privacy failures, and zero open P0/P1. Verify payment test accuracy and no duplicate; document blockers and scope limitations. Small cohort directional (not statistically representative); report counts and denominators, top three valued capabilities and frictions only if observed. No cohort slicing that identifies an individual.

Owner signs off go / hold / remediate with evidence, outstanding risks and prioritized next actions. The candidate packet and CI are not the actual pilot. No live Mappls, communication feature, analytics, commercial launch or new UI authorized by pilot sign-off. PR-023A.2 and PR-025B retain distinct provider/SDK/privacy/device/approval gates.
