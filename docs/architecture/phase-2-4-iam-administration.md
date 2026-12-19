# Phase 2.4 — IAM Administration Contract

Status: design baseline; implementation is gated on Phase 2 verification.

## Goals
Provide tenant-scoped administration for identities and access assignments without allowing cross-tenant access or privilege escalation.

## Authorization model
Every administrative route MUST apply `SessionAuthGuard`, `TenantContextGuard`, and `PermissionsGuard` in that order. Authentication alone is insufficient.

Stable permission keys:
- `core.users.read`, `core.users.create`, `core.users.update`, `core.users.disable`
- `core.memberships.read`, `core.memberships.create`, `core.memberships.update`, `core.memberships.revoke`
- `core.branches.read`, `core.branches.assign`
- `core.groups.read`, `core.groups.manage`
- `core.roles.read`, `core.roles.manage`
- `core.permissions.read`
- `core.sessions.read`, `core.sessions.revoke`

Permission catalog entries are global metadata; assignments remain tenant-scoped. A caller may grant only permissions currently held by that caller. No wildcard or implicit superuser bypass is allowed.

## API contract
All routes are under `/api/iam`. Tenant identity comes exclusively from the validated request tenant context; clients cannot select a tenant in the body or query.

| Method | Route | Permission | Purpose |
|---|---|---|---|
| GET | /users | core.users.read | Search/paginate tenant members |
| POST | /users | core.users.create | Create/link a global user and tenant membership |
| PATCH | /users/:userId | core.users.update | Update non-secret profile fields |
| POST | /users/:userId/disable | core.users.disable | Disable a global identity and revoke sessions |
| GET | /memberships | core.memberships.read | List tenant memberships |
| POST | /memberships | core.memberships.create | Create membership for an existing user |
| PATCH | /memberships/:membershipId | core.memberships.update | Change status/default branch |
| POST | /memberships/:membershipId/revoke | core.memberships.revoke | Revoke membership |
| GET | /branches | core.branches.read | List active tenant branches |
| PUT | /memberships/:membershipId/branches | core.branches.assign | Replace explicit branch grants |
| GET | /groups | core.groups.read | List tenant groups |
| POST/PATCH/DELETE | /groups[/:groupId] | core.groups.manage | Manage tenant groups |
| PUT | /groups/:groupId/members | core.groups.manage | Replace group membership set |
| GET | /roles | core.roles.read | List tenant roles |
| POST/PATCH | /roles[/:roleId] | core.roles.manage | Manage tenant roles |
| PUT | /roles/:roleId/permissions | core.roles.manage | Replace role permissions, constrained by caller's grantable set |
| GET | /permissions | core.permissions.read | List global permission catalog |
| GET | /sessions | core.sessions.read | List current user's sessions |
| DELETE | /sessions/:sessionId | core.sessions.revoke | Revoke a session owned by current user |

## Security invariants
1. Resolve tenant only from `request.authContext.tenantContext`; never trust a caller-supplied tenant ID.
2. Scope every tenant-owned Prisma query by the validated `tenantId`.
3. Validate referenced records belong to that tenant before writing relations.
4. Branch assignment updates `CoreMembershipBranch` transactionally. A default branch must also be explicitly granted.
5. Role permission replacement rejects any key the caller does not currently possess and any unknown key.
6. System roles (`isSystem = true`) cannot be renamed, deleted, deactivated, or modified through tenant administration.
7. Revoking a membership must prevent subsequent tenant-context resolution and invalidate access assignments.
8. Disabling a global user revokes all sessions; tenant administrators cannot disable another tenant's identity through a tenant-scoped capability.
9. Passwords are never returned. Password reset/set is a separate workflow; no password is accepted in profile updates.
10. Mutations use Prisma transactions and emit audit events in the later audit-log phase.

## Phase 2 verification gates (blocking)
- Run `prisma validate` and `prisma generate` against the checked-in schema.
- Apply migrations to a disposable PostgreSQL database, never the dev deployment.
- Run API build and TypeScript checks.
- Add tests for tenant isolation, branch grants/default branch, group-derived permissions, role grant escalation, inactive records, and session revocation.
- Resolve the GitHub Actions failure and add a tracked pnpm lockfile before PR #2 is review-ready.

## Out of scope
No shared database migration, seed administrator/password, deployment, or PR merge is performed as part of this phase.
