# Atomic login lockout remediation

The failed-password path increments `CoreUser.failedLoginAttempts` and evaluates the lock threshold in one parameterized PostgreSQL `UPDATE`. The CASE expression reads the row value as part of the atomic statement, so concurrent invalid attempts cannot all base their threshold decision on the same stale application-side count.

The statement also updates `updatedAt`. User-provided values are bound through Prisma's tagged-template `$executeRaw`; no SQL string concatenation is used.

## Verification

GitHub Actions run #113 passed:
- Prisma schema validation.
- All four migrations applied to a clean PostgreSQL 16 service database.
- Prisma migration status confirmed the database was up to date.
- API and web builds.
- TypeScript type checks.
- PostgreSQL integration tests for five concurrent invalid logins, account lockout, successful login reset, and token-hash storage.
- IAM integration tests for cross-tenant rejection and role/group privilege escalation ceilings.

The integration suite does not yet test active-session revocation races or expired-lock re-trigger behavior. Those remain explicit follow-up cases.

No shared database was migrated and no deployment was performed.
