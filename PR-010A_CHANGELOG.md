# PR-010A — Changelog
## Added
- Explicit neutral entry, guest-return choice and memory-only fresh session; empty first-time Home; account verification routes to Home.
- Compact Home journey summary, My journeys screen, date categories, pagination, detail view, confirmed archive reopening and trip-specific review.
- History-consent-aware recommendation prompt for signed-in travellers and explicit optional guest-copy prompt when eligible.
- Landing after sign-out; session reset prevents previous trip titles and drafts being rendered.

## Updated
- Existing Home welcomes a first-time traveller without sample/demo records; retains intended actions and guided tour.
- Existing trip creation archives meaningful current records, including trips without activities.
- Existing More/Help menus add My journeys. Existing UI shell, data, and themes remain.
- Account entry supports Back to welcome; account setup, provider, policy, data schema, manual save and guest fallback unchanged.
- Asset version 010a is applied consistently. Existing smoke fixtures choose guest explicitly. Browser acceptance scripts are updated for entry flow.

## Not added
- Automatic account registration, cloud sync, persistent authentication, new provider, live travel inventory, family sharing or new AI service.
