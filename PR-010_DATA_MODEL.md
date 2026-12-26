# PR-010 Data Model & ownership

## Existing records
No schema migration of device-local data: `travelCompanion.pr004.v1` remains schemaVersion 1 using the same trip, activities, savedPlaces, issues, retrospectives, memories, feedback and tripArchive lists. Existing PR-009C UI metadata key remains `travelCompanion.ui.v1`. Device-local guest data is independent from account data. Repeated loading of an account must not modify guest records. Explicit copying only into an empty account uses the validated existing schema; copy and save are two distinct actions.

## Managed identity
Supabase Auth provides a user UUID, verified email and short-lived access token plus refresh credential. The app sends an email code request and verifies the code through the identity provider. Neither access/refresh token, one-time code nor account identity is persisted by the application in browser storage. Tokens are used in memory only; refresh on demand and clear on sign-out. The app does not implement its own passwords or identity table. Provider/admin access and JWT expiry/revocation behavior remain relevant.

## Data ownership and database schema
`auth.users.id` (provider-managed UUID) → 0 or 1 `public.tc_workspaces` row.

| Field | Type / constraint | Purpose |
|---|---|---|
| owner_id | UUID primary key, FK auth.users(id), ON DELETE CASCADE | The authenticated account owner (server-derived). |
| revision | integer >= 1, < 2147483647 | Optimistic concurrency; missing row represents revision 0. |
| data | jsonb or SQL NULL | Validated full travel snapshot. NULL is an erased workspace tombstone. |
| history_consent | boolean NOT NULL, default false | Optional use of past history and approved lessons, saved with the snapshot. False if erased. |
| updated_at | timestamptz NOT NULL | Server-confirmed last write time. |

MVP design intentionally uses one versioned workspace snapshot rather than immediately splitting all prior frontend data into multiple relational tables. This preserves existing application behavior and migration safety. Normalization into per-trip records, shared ownership/permissions, sync and relational reporting are later milestones.

## Authorization boundary
- `anon`: no table select, no write RPC execution.
- `authenticated`: SELECT only via RLS `auth.uid() = owner_id`; no direct INSERT/UPDATE/DELETE.
- Controlled public RPC `tc_write_workspace(p_expected_revision integer, p_data jsonb, p_history_consent boolean)`: granted only to authenticated. Definer function explicitly derives user from `auth.uid()`, rejects missing identity, has empty search_path and no dynamic SQL. It never accepts a target owner parameter. Privileged project admins remain able to access managed data. Review this function and test it before deployment.
- Write either inserts revision 1 if row absent and expected=0 or atomically updates only caller's row where revision equals expected. A stale caller receives TC_REVISION_CONFLICT and must not silently overwrite. On delete, increment revision and set data=NULL/consent=false. Tombstone prevents an older revision from recreating erased data. Subsequent explicit fresh copy/save after reload is permitted.
- On lost/invalid response to a write, the frontend preserves staged data and blocks retry until the saved account is reloaded (download a backup first); network delivery can be uncertain.
- Database constraints validate schema version, full record arrays, expected scalar types, dates/durations, array/field depth limits, prototype-dangerous keys and hard size bounds. Client validation remains stricter on existing application form rules. Account session upload limit is 2,000,000 UTF-8 bytes; database JSONB text limit is 4,000,000 bytes. These constraints are not a substitute for security review and live abuse testing.

## Data handling and deletion
Account mode: one in-memory snapshot plus explicit cloud save; form success is session staging. Consent changes take effect locally immediately, and cloud consent updates on Save to account. Save disputes are versioned across tabs/devices; automatic synchronization/merge is not included. Account mode may export a password-encrypted backup of staged data using PR-009C. Device-wide appearance settings are the only guest UI metadata intentionally shared across modes; account tour and route state remain session-only.

Guest mode: current local records, existing consent and preferences remain intact. No automatic cloud writes on sign-in or temporary/sample use. Complete local deletion only affects designated guest keys. Account deletion removes the saved travel snapshot, not sign-in identity, guest records, provider backups or other downloaded files. Account closure is a separate verified owner request; FK cascading deletes the row when an admin deletes the identity, subject to provider retention.
