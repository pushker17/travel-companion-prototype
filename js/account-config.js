/* PR-010: public browser configuration only. Empty = existing guest-only app.
   Configure with tools/configure-account.mjs. NEVER place a secret/service-role key here. */
const TC_ACCOUNT_CONFIG = Object.freeze({
  url: '',
  publishableKey: '',
  allowNewAccounts: false
});
