# Phase 2.7 — IAM administration APIs

Implemented tenant-scoped IAM endpoints:
- `GET /api/iam/users`
- `GET /api/iam/memberships`
- `GET /api/iam/branches`
- `GET /api/iam/roles`
- `GET /api/iam/groups`
- `GET /api/iam/permissions`
- `POST /api/iam/groups`
- `PATCH /api/iam/groups/:groupId`
- `PUT /api/iam/groups/:groupId/members`
- `PUT /api/iam/groups/:groupId/roles`
- `POST /api/iam/roles`
- `PATCH /api/iam/roles/:roleId`
- `PUT /api/iam/roles/:roleId/permissions`
- `PUT /api/iam/memberships/:membershipId/roles`
- `PUT /api/iam/memberships/:membershipId/branches`
- `GET /api/iam/sessions`
- `DELETE /api/iam/sessions/:sessionId`

Every endpoint installs `SessionAuthGuard`, `TenantContextGuard`, and `PermissionsGuard` at controller level. Each route declares a permission key. Tenant IDs are taken only from validated request context. List endpoints return bounded result sets. Session listing and revocation are limited to the authenticated user.

## Privilege-escalation controls

- All tenant-owned reads and writes include the validated tenant ID.
- Branch assignment rejects inactive or foreign-tenant branches and cannot remove a membership's default branch grant.
- Group membership replacement rejects inactive/foreign memberships and checks that all permissions inherited through the group's roles are held by the caller.
- Role permission replacement only permits permission keys currently held by the caller.
- Direct and group role assignments reject roles containing permissions the caller does not hold.
- System roles cannot be changed through tenant administration.
- Group and role membership/permission replacements run in Prisma transactions.
- Permission catalog keys are installed by a versioned SQL migration.

## Deliberately deferred

Global user creation/disablement and invitation/password setup are not exposed yet. They require a complete invitation acceptance and password lifecycle, global identity ownership rules, and audit logging. These are not replaced with insecure temporary passwords or default administrator credentials.

## Verification required

- PostgreSQL integration tests for cross-tenant rejection, branch grant replacement, group-derived permission checks, and role grant escalation.
- HTTP-level tests for guard ordering and permission enforcement.
- Audit-log coverage for administrative mutations.
