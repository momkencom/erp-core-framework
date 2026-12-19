# Phase 2.1 — Identity and access schema foundation

**Branch:** `feature/phase-2-identity-access`  
**Status:** Schema and migration authored; validation still required.

## Delivered

- Extended the existing `CoreTenant` model with relations without changing its existing columns or removing existing tenant records.
- Added global users with normalized unique usernames, password hash storage, account status and lockout metadata.
- Added tenant branches and user memberships.
- Added tenant-scoped groups, roles, membership assignments and group-role assignments.
- Added a global permission catalogue and role-permission mapping.
- Added revocable session records with unique token hashes and expiry/revocation metadata.
- Added indexes for common tenant, membership, role and session lookups.
- Added a checked-in PostgreSQL migration and Prisma migration lock.
- Added Prisma migrate commands to the API package scripts.

## Tenant isolation at the relational layer

The membership-to-group, membership-to-role and group-to-role join records carry `tenantId` and use composite foreign keys. This prevents assigning a membership to a group or role from another tenant at the database layer. Membership default branches also use a composite branch/tenant foreign key. Deleting a referenced default branch is restricted rather than nulling the tenant key.

Application services must still validate active tenant membership and branch context on every request. Database constraints are defense in depth, not a replacement for authorization.

## Important implementation notes

- Username normalization must be implemented consistently in the authentication service before inserting or looking up `usernameNormalized`; the database unique constraint is the final collision guard.
- Password hashing and verification are not implemented in this schema slice.
- Session creation, cookie handling, revocation and authentication guards are not implemented yet.
- Group and role assignments are data structures only; permission resolution and enforcement are not implemented yet.
- No seed users, default passwords, or privileged roles are created by this migration.
- Existing `CoreTenant` data is preserved; this migration only creates IAM tables and foreign keys.

## Verification still required

The repository currently has no tracked pnpm lockfile at the inspected branch. Before merge or deployment:

1. Restore/generate and commit the pnpm lockfile using the pinned package manager.
2. Run Prisma schema validation and client generation.
3. Run migration status against a disposable PostgreSQL database, then apply the migration and verify the resulting schema.
4. Run API typecheck, build and automated integration tests.
5. Add negative tests proving cross-tenant group, role and branch references are rejected.

Do not deploy this branch until those checks pass. Do not use `prisma db push` as the production schema deployment mechanism; use `prisma migrate deploy`.
