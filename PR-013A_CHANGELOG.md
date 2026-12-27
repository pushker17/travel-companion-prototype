# PR-013A Change log

Added:
- Expandable Why this? · Personalise controls on existing recommendation cards, guides and new Plan B alternatives.
- Explicit category or known place more/less preference, current trip vs future default. No learning from mere completion, skip, save, view or alternative selection.
- Bounded explainable ranking boost, less choices downrank manual browsing and excluded from automatic new suggestions; hard feasibility and catalogue scope remain.
- Current trip overrides future defaults; exact place overrides category in same scope; future applies only under history consent.
- Existing My travel preferences screen includes management, pause/approve/change/remove/reset, completed-category review prompts.
- Optional validated structure in the existing memory record list. Existing transaction/rollback, backup, privacy erase, sample/fresh guest/account isolation retained.
- Plan B previews include approved active preference signature and recompute after explicit choices; confirmation retains existing stale-write checks.
- Extended simulated account integration and PR-013A smoke/browser suites.

Preserved:
- Original navigation and UI, Today, all previous routes, diverse itinerary/Plan B rules, existing records, legacy memory behavior, account config and workflow.
- The merged baseline already removed the unused root workflows directory; not reintroduced. Existing CI checkout pin, job name and required check remain identical.
- No external data requests, GPS, secret credentials, new dependency, service worker or automatic cloud saves.
- Source startup/release cache strings updated together.

Limitations: curated place preferences cover only the existing catalogue; generic activity cards use category preferences, not popularity estimates or inferred crowd conditions. This is a local rules engine, not a live AI or verified routing service.
