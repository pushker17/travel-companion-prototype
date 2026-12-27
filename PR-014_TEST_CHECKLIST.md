# PR-014 acceptance checklist

## Automated results before delivery
- Existing 18 smoke suites + PR-014 smoke: PASS. Six runtime/account/tool syntax checks and new browser script syntax: PASS.
- New browser test launch: blocked by unavailable Chromium executable. Not a live/published verification.
- Existing Node-based security checks cover CSP, safe rendering/action allowlists, explicit confirmation, secret patterns, encrypted backup tampering, guest/workspace isolation, migration/rollback and read-only pinned GitHub CI. Simulated auth transport only. Not a penetration test.

## GitHub owner checks
- [ ] Branch from main; replace three runtime files and tests; new docs at root; no account configuration, tools or CI changes.
- [ ] GitHub **Travel Companion regression checks / smoke** green before merge.
- [ ] Pages deploy succeeds; footer PR-014; all assets v=014; preserve browser storage.
- [ ] New temporary guest starts blank even if old local trip exists. Recover explicitly after testing; existing records match prior values.
- [ ] New synthetic Jaipur trip: Explore > Destination guides shows Amber Palace, Hawa Mahal, Jantar Mantar and City Palace, not Goa or Lonavala recommendation cards.
- [ ] Expand Browse all covered destinations; expand Lonavala region and read Lohagad. Directory is collapsed on first arrival and only manual; trip destination stays Jaipur.
- [ ] Jantar Mantar guide: history, famous-for, nearby tabs, Facilities & transport, Sources and Visit suitability. Tap open only as needed. Fee is a source reference, not a current quote; unknown facilities labelled. Correct map locality.
- [ ] Jaipur guide source correction form, save place and add to day/time. Cancel out-of-region confirmation (no activity change); confirm only in practice. Day view and back navigation work.
- [ ] Set trip to Lonavala, Travel DNA low walking or step-free. Lohagad/Bhaja remain available manually with comfort warning; not in generated itinerary or new Plan B alternatives. Confirm/cancel manual add. Clear preferences and compare. Time caps stay enforced.
- [ ] Unsupported destination (e.g., Pune) and multi-region Goa/Jaipur: general activity ideas only; directory still browsable. No automatic unrelated named stops.
- [ ] Goa: original Candolim and Fort Aguada history, sources and six old records; Chapora/Anjuna added. New versus personalised nearby categories still work.
- [ ] Save and remove a new place, approve exact-place Less/More, pause preference, test history consent, and inspect itinerary unchanged except for explicit additions. Reload and explicit recovery preserves new plus old records.
- [ ] Practice trip exit discards changes, real records unchanged. No browser data clearing, automatic API requests or disclosure of personal data.
- [ ] At 320/360/390/768/1440px: read disclosures, larger text, dark theme, buttons, directory wrapping, no sideways scrolling, keyboard navigation; verify physical phone back button. Desktop and Android/iOS.
- [ ] Existing Today, Plan B, trip review, feedback form, privacy/backup and app tour; no regression. App console no errors or CSP violations.

Run included tests from a copied repository with synthetic local data; do not test against actual saved personal records. For physical device acceptance use sample or protected temporary guest. Request independent live deployment verification after merging.
