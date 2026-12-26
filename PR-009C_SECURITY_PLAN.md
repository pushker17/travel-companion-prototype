# PR-009C security plan and revised roadmap

## Threats and controls

| Risk | Control now | Residual risk / next stage |
| --- | --- | --- |
| Script injection or unsafe user data rendering | Escape user-supplied values; allowlisted event routing and local template structure; strict script CSP | Same-origin scripts, browser/OS compromise, future template bugs; independent security review |
| Travel history exposed on a shared device | Clear explanation, opt-in history use, temporary mode, deletion, encrypted exports | Plaintext saved records, other browser profiles / tabs, device compromise. Authenticated storage in PR-010 |
| Invalid or inconsistent records | Shape/size limits, safe recovery, write rollback, stale-tab detection | No atomic transactions or multi-device synchronization |
| Unwanted history-based recommendations | Consent off by default, explicit individual memory approval and opt-out | Previously displayed recommendations may remain in another tab until reload; full per-account consent history in PR-010 |
| Accidental destructive changes | Separate deletion categories, confirm all destructive operations, type DELETE for all data | Browser storage may be removed manually; other devices and downloaded files unaffected |
| Backup exposed or modified | Authenticated encryption, random salt/IV, explicit plaintext alternative, offline tool | Weak chosen passphrases and compromised devices remain risks; no recovery of forgotten passphrase |
| Repository compromise / accidental secret commit | Manual PR, optional read-only checks workflow, security checklist | Owner must configure access/branch protections and monitor repository |
| Clickjacking and transport/header policy | HTTPS hosting recommendation; static meta CSP; no external frame/script loads | HTTP response-header controls (including frame-ancestors) need host/backend support |
| Malicious signed-in user, unauthorized shared trip access, abusive server/API calls | No account, external API or backend exists yet | Must implement backend auth, authorization, rate limiting, input validation, audit and monitoring before real pilot data |

## GitHub owner checklist (not automatically changed)
- Enable 2FA/passkeys and store recovery codes securely. Restrict write access to the repository; do not send GitHub credentials or personal access tokens to others.
- Settings → Pages: require HTTPS where available. Confirm production links use HTTPS.
- Settings → Branches or Rules: protect main from direct pushes, require PR review where a second reviewer is available, and required passing checks after workflow is installed/enabled (availability depends on GitHub plan and repository settings).
- Security settings: enable available secret scanning and push protection; investigate alerts, rotate any exposed credentials, and prevent commits of secrets. Never put API keys in frontend JS or GitHub Pages files.
- Use minimal workflow permissions, pinned actions, no secrets or personal data in logs. Review CI runs before merge. Dependabot/security update options are useful if dependencies are introduced.
- Public repository and public Pages site are not a place for personal data, access tokens or private backups.

## Roadmap after PR-009C
PR-009C is a release addendum to the existing roadmap, preserving PR-001 visual baseline and PR-009B guided UX.
1. **PR-009C — Security/privacy hardening**: complete browser acceptance and merge safely; pilot with sample/fictitious travel data only.
2. **PR-010 — Authenticated MVP foundation**: design server-side data isolation, sign-in/session management using a reputable managed identity provider, database row-level ownership policy, least privilege, server validation, HTTPS/header policies, secrets management, data minimisation, account deletion and consent. Do not rely on UI hiding for authorization. Test separate accounts and cross-account access denial before real data.
3. **PR-011 — Intelligent data integrations**: controlled server-side API calls, scoped keys, cache and source freshness, request limits and privacy-aware AI context, no raw secrets/credentials in prompts or frontend. Clearly distinguish verified sources, curated knowledge and suggestions.
4. **PR-012 — Shared journeys and cloud sync**: explicit invite/role permissions, revocation, per-trip access, concurrent edit handling, audit trails, deletion and data export across devices. No default public visibility of travel history.
5. **Before public launch**: threat modelling, independent security and privacy review, incident response, dependency updates, backups/recovery testing, accessibility and mobile/pilot user testing. Review applicable privacy/consent duties before collecting real personal information.

### References for implementation review
- OWASP Cross Site Scripting Prevention Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html
- OWASP HTML5 Security Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html
- OWASP Password Storage Cheat Sheet (PBKDF2 work factor reference, not a compliance claim): https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- MDN Web Crypto deriveKey: https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey
- MDN frame-ancestors (not supported in meta policy): https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors
- GitHub Pages HTTPS: https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https
