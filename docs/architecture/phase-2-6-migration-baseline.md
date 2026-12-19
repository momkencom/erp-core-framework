# Phase 2.6 — Migration baseline adoption

The first production-style startup now uses `prisma migrate deploy`. Phase 1 created `CoreTenant` and `CoreSetting` through schema push and did not include a checked-in migration history. Without a baseline migration, a clean database would fail when the IAM migration adds foreign keys to `CoreTenant`.

The baseline migration creates the Phase 1 tables and indexes with `IF NOT EXISTS`. This supports both:
- a fresh database, where the baseline creates the tables;
- a Phase 1 database that already has those tables from `prisma db push`, where the baseline leaves them intact and records the migration as applied.

The migration is intentionally limited to the existing Phase 1 schema. It does not alter tenant data, reset the database, or seed an administrator.

## Verification required
- Apply all migrations to an empty PostgreSQL 16 database.
- Apply all migrations to a disposable copy of a Phase 1 database initialized with `prisma db push`.
- Confirm `CoreTenant` and `CoreSetting` data survive baseline adoption.
- Confirm Prisma migration status reports no pending migrations.

No shared or deployed database has been migrated by this change.
