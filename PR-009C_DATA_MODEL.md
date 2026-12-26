# PR-009C data model and privacy controls

The storage schema remains version 1. No database migration is needed for compatible PR-009B records. The primary key stays `travelCompanion.pr004.v1` (trip, activities, savedPlaces, issues, retrospectives, memories, feedback, tripArchive). Schema/version/record shape, depth, string and array limits are checked before load/save; invalid raw data is retained, with normal saving blocked until recovery or explicit erasure. A 2,000,000-character serialized limit applies; old records with unsupported structure may require recovery. A best-effort last-read comparison blocks a stale tab from overwriting newer saved travel records. Failed mutations are rolled back.

`travelCompanion.ui.v1` remains the appearance/navigation metadata key.
- `personalisationConsent: boolean` (default false; user explicitly chooses to enable)
- Existing theme, mode, density, text, motion, welcomeDone, tourStep, tourStatus, known disclosure and day-selection fields remain.
- Temporary and sample travel records are never persisted. Tour and appearance preferences are shared with real mode, while disclosure and focused-day preferences for temporary records are not written.
- The existing legacy key `travel-companion-v02` is untouched during normal use and specifically removed only on confirmed local wipe.
- No passwords, tokens, location permission, user accounts or cloud records are added.

## Encrypted backup
Versioned JSON envelope, separate from normal storage:

```json
{
  "format": "travel-companion.encrypted-backup",
  "version": 1,
  "kdf": {"name":"PBKDF2","hash":"SHA-256","iterations":600000,"salt":"<base64 16 random bytes>"},
  "cipher": {"name":"AES-GCM","iv":"<base64 12 random bytes>","tagLength":128},
  "ciphertext":"<base64 ciphertext including authentication tag>"
}
```

PBKDF2 derives a 256-bit AES key from the user's chosen passphrase. The random salt and IV are generated with Web Crypto for each backup. Additional authenticated data is UTF-8 text: `Travel Companion encrypted backup v1`. Ciphertext is authenticated before parsing in the recovery tool. The passphrase is not persisted or logged by the app. Backup encryption does not protect ordinary browser-local data, data in memory or plaintext downloads.
