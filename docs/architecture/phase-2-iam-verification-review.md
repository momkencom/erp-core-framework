# Phase 2 IAM — Verification Review Findings

Review scope: source files on `feature/phase-2-identity-access`, inspected 2026-12-19. This is a static review only; no package installation, Prisma CLI execution, database connection, or application runtime was available during this review.

## Findings

### P2-IAM-01 — Concurrent failed logins can bypass the account lock threshold
Severity: High
Files: `apps/api/src/auth/auth.service.ts`

The login flow reads `failedLoginAttempts`, calculates the next count in application memory, then separately increments the database counter. Concurrent failed attempts can all observe the same old value. The database counter may exceed the threshold without any request setting `lockedUntil`, so the intended five-attempt lockout is not concurrency-safe.

Required remediation:
- Use a single atomic database update that increments the counter and sets `lockedUntil` based on the updated value, preferably a parameterized SQL statement or transaction with row-level locking.
- Keep the Redis/IP+username throttle as an independent control.
- Add a concurrency test that submits more than five simultaneous invalid attempts and asserts the user is locked.

### P2-IAM-02 — Redis connection establishment is not single-flight
Severity: Medium
Files: `apps/api/src/infrastructure/redis.service.ts`

`ensureConnected()` calls `connect()` whenever status is `wait`, without sharing an in-flight connection promise. Concurrent first requests can race to connect. The retry strategy also disables reconnection after a connection failure.

Required remediation:
- Cache and await one connection promise; clear it on failure so a later request can retry according to a bounded policy.
- Handle `connecting`, `ready`, and terminal states explicitly.
- Add tests for concurrent first access and recovery after Redis becomes available.

### P2-IAM-03 — Authorization remains opt-in per controller
Severity: High (integration risk)
Files: `apps/api/src/auth/permissions.guard.ts`, `apps/api/src/auth/permissions.decorator.ts`

The guard returns `true` when no `@RequirePermissions(...)` metadata exists. This is a valid decorator pattern only if every protected handler explicitly installs the guard and declares its permissions. A newly added route can otherwise be authenticated but not permission-checked.

Required remediation:
- Enforce a controller template/convention and add a test that enumerates administrative routes and verifies they declare permission metadata.
- Consider a global authorization guard with explicit public/tenant-context metadata only after guard ordering is designed and tested; do not blindly register the current guard globally.

### P2-IAM-04 — Session last-seen timestamp is never refreshed
Severity: Low
Files: `apps/api/src/auth/auth.service.ts`

`CoreSession.lastSeenAt` exists but authentication does not update it. Session administration and audit screens would report stale activity.

Required remediation:
- Update last-seen with a throttled write strategy (for example, at most once every few minutes per session) to avoid a database write on every request.

### P2-IAM-05 — Validation and migration status remain unknown
Severity: Release blocker
Files: Prisma schema and migrations; CI workflow

The checked-in schema and two migrations have not been validated with Prisma CLI or applied to a disposable PostgreSQL instance. The current CI run failed with an empty job step list and no downloadable logs. There is no tracked `pnpm-lock.yaml`.

Required remediation:
- Run `pnpm install` and commit the generated lockfile.
- Run `pnpm --filter @momken/api exec prisma validate --schema prisma/schema.prisma`.
- Run Prisma generation, API/web build, and typecheck.
- Apply migrations to a disposable PostgreSQL database and verify migration status.
- Repair CI and retain diagnostic logs/artifacts.

## Positive controls observed

- Session tokens are generated with cryptographic randomness; only SHA-256 token hashes are persisted.
- Password hashes are verified through Argon2.
- Membership, group, role and branch relations include tenant-scoped composite foreign keys.
- Branch selection requires an explicit membership-to-branch grant.
- Tenant permission resolution includes direct and group-derived role assignments and filters inactive memberships, tenants, groups and roles.

## Release decision

Phase 2 remains **not verified / not ready to merge or deploy** until High findings and the release blocker are resolved and automated tests pass. This review made no database changes and performed no deployment.
