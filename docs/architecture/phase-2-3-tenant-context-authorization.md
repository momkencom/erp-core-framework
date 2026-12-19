# Phase 2.3 — Tenant context and authorization foundation

**Branch:** `feature/phase-2-identity-access`  
**Status:** Source implementation committed; Prisma/API runtime validation and automated tests remain pending.

## Request context contract

All protected tenant-scoped endpoints must run guards in this order:

1. `SessionAuthGuard` — verifies the opaque session cookie and active user.
2. `TenantContextGuard` — resolves the requested tenant and optional branch from request headers, then confirms the authenticated user has an active membership.
3. `PermissionsGuard` — checks all permission keys declared by the endpoint using server-resolved permissions.

Tenant context headers:

- `x-tenant-id`: required for tenant-scoped endpoints.
- `x-branch-id`: optional; if omitted, the membership default branch is used when configured.

The branch must be active, belong to the selected tenant, and have an explicit `CoreMembershipBranch` assignment for the authenticated membership. Tenant membership alone does not grant access to every branch.

## Endpoint

`POST /api/auth/context`

Requires the session cookie and `x-tenant-id`; optionally accepts `x-branch-id`. Returns the validated tenant, branch, effective roles and permission keys. No client-provided role or permission values are trusted.

## Permission resolution

Effective permissions are the union of:

- Permissions granted by roles assigned directly to the membership through `CoreMembershipRole`.
- Permissions granted by roles assigned to active groups containing the membership through `CoreGroupMember` and `CoreGroupRole`.

Inactive memberships, tenants, groups and roles are excluded. Duplicate permission keys are collapsed and sorted.

## Applying permission checks to domain endpoints

Example:

```ts
@UseGuards(SessionAuthGuard, TenantContextGuard, PermissionsGuard)
@RequirePermissions("school.student.read")
@Get("students")
listStudents() {
  // Query must still be tenant-scoped using the validated request context.
}
```

Use `RequirePermissions(...keys)` for endpoint-level authorization. If one or more required permissions are missing, the guard returns HTTP 403. The absence of permission metadata does not itself protect an endpoint; tenant-scoped controllers must explicitly apply the guards.

## Data integrity

Added `CoreMembershipBranch` to explicitly map memberships to branches. Composite foreign keys include `tenantId` on both membership and branch references, preventing cross-tenant branch grants at the database level.

Migration:
`20261219143000_membership_branch_scope`

## Important remaining work

- Add tenant/branch scoping to repository/query APIs so application queries cannot accidentally omit tenant predicates.
- Add authorization integration tests for direct roles, group-derived roles, inactive records, cross-tenant attempts, branch assignment and missing permissions.
- Add administration APIs for membership/branch/role/group assignments.
- Validate Prisma schema and both migrations against disposable PostgreSQL before merge.
- Validate NestJS build and typecheck using the actual pnpm workspace lockfile.
- Add CSRF protections appropriate to the deployed browser topology.

This phase establishes request context and endpoint permission guards; it does not yet provide a universal database row-level isolation layer. Business repositories must consume the validated context and enforce tenant predicates until a tested PostgreSQL RLS strategy is introduced.
