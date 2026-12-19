# Phase 2.7 — IAM administration read and branch-access APIs

Implemented tenant-scoped IAM endpoints:
- `GET /api/iam/users`
- `GET /api/iam/memberships`
- `GET /api/iam/branches`
- `GET /api/iam/roles`
- `GET /api/iam/permissions`
- `PUT /api/iam/memberships/:membershipId/branches`
- `GET /api/iam/sessions`
- `DELETE /api/iam/sessions/:sessionId`

Every endpoint installs `SessionAuthGuard`, `TenantContextGuard`, and `PermissionsGuard` at controller level. Each route declares a permission key. Tenant IDs are taken only from validated request context. List endpoints return bounded result sets. Session listing and revocation are limited to the authenticated user. Branch grants are replaced transactionally and reject inactive, foreign-tenant, or ungranted default branches.

This phase deliberately does not expose global user creation, global user disablement, group membership editing, or role-permission mutation. Those operations need an invitation/password lifecycle, privilege-escalation rules, and audit logging before being enabled.

## Verification still required
- PostgreSQL integration tests for branch grant replacement and cross-tenant rejection.
- Permission guard tests for missing/insufficient permissions.
- Session ownership tests.
- End-to-end HTTP tests with a seeded tenant and identity.
