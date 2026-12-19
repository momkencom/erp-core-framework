# Phase 2 — Identity & Access Management

**Status:** Design baseline; implementation not yet started  
**Branch:** `feature/phase-2-identity-access`  
**Parent:** `feature/phase-1-foundation`

## Goals

Deliver a reusable identity and authorization foundation for the ERP Core Framework. School ERP is the first consumer, not the owner of these concepts.

1. Authenticate with a normalized username and password. Email is optional profile/contact data, never the login identifier.
2. Model tenants (institutions/organizations), memberships, and optional branch scope explicitly.
3. Support users, groups, roles, permissions, and role-permission assignments.
4. Resolve authorization on the server for every protected operation.
5. Make active tenant and branch context explicit and validate it against the authenticated user's memberships.
6. Keep the design compatible with a modular monolith and future service boundaries.

## Domain model

| Model | Responsibility |
|---|---|
| `CoreUser` | Global identity, normalized unique username, password hash, status, security timestamps |
| `CoreTenant` | Existing tenant/institution boundary |
| `CoreBranch` | Branch owned by a tenant |
| `CoreMembership` | User membership in a tenant; status and default branch |
| `CoreGroup` | Tenant-scoped group |
| `CoreGroupMember` | Membership-to-group association |
| `CoreRole` | Tenant-scoped role; system roles are explicitly marked |
| `CorePermission` | Stable permission key, module/resource/action and description |
| `CoreRolePermission` | Role-to-permission association |
| `CoreMembershipRole` | Role assignment to a tenant membership, optionally branch-scoped |
| `CoreSession` | Opaque revocable session with hashed token, expiry and revocation timestamps |

User identity is global; authorization is tenant-membership scoped. A user may belong to multiple tenants. A branch assignment must belong to the same tenant as its membership. Do not infer tenant context from an untrusted request body or header without validating membership.

## Authentication and session security

- Normalize usernames consistently (trim + Unicode-aware case normalization) and enforce uniqueness at the database layer.
- Store only a strong password hash (Argon2id preferred; scrypt with calibrated parameters is the dependency-free fallback). Never store or log plaintext passwords.
- Use generic authentication errors to avoid username enumeration and apply rate limiting / progressive delay before production exposure.
- Issue cryptographically random opaque session tokens; store only a cryptographic hash of each token. Sessions are revocable and expire.
- Rotate session tokens on successful re-authentication or privilege-sensitive events. Revoke sessions after password reset, account disablement, or membership disablement as policy requires.
- Set browser cookies HttpOnly, Secure in production, and an appropriate SameSite policy. Do not persist bearer tokens in localStorage.
- Password reset, MFA, SSO, invitations and recovery codes are separate scoped follow-up work; do not imply they exist in this phase.

## Authorization

- Permission identifiers are stable strings such as `school.student.read` or `core.user.manage`.
- Roles are collections of permissions; groups organize membership and may receive roles through an explicit assignment path.
- Authorization is deny-by-default. A missing permission or inactive membership denies access.
- Never trust UI visibility, route guards, submitted role names, or client-provided permission arrays as authorization.
- Evaluate tenant and branch constraints in server-side application services and persistence queries. Tenant-scoped records must not be fetched before context validation.
- Avoid wildcard permissions in the first implementation. If introduced later, define deterministic matching and precedence rules.
- Record security-sensitive changes in an append-only audit trail in a later security/audit slice; do not claim audit coverage before it exists.

## API boundary

Initial endpoints (names are proposals; final routes follow existing API conventions):

- `POST /api/auth/login` — username + password; returns session cookie and minimal identity/context.
- `POST /api/auth/logout` — revoke current session.
- `GET /api/auth/me` — current identity, memberships and permitted context selectors (not a raw permission dump used as an authority).
- `POST /api/auth/context` — switch tenant/branch only after membership and branch validation.
- Tenant/user/role/group administration endpoints are added after authentication and authorization guards are verified.

## Implementation sequence

### P2.1 — Schema and migration
- Add identity, membership, branch, role, group, permission and session models.
- Add unique constraints and indexes for normalized usernames, tenant membership, permission keys and session token hashes.
- Use Prisma Migrate with a checked-in migration; do not use `prisma db push` as the production migration strategy.
- Preserve existing `CoreTenant` rows and relations.

### P2.2 — Authentication vertical slice
- Add password hashing/verification, login, logout, current-session lookup and session revocation.
- Add cookie configuration and generic failure responses.
- Add unit/integration tests for valid/invalid credentials, disabled accounts, expired/revoked sessions and username normalization.

### P2.3 — Tenant context and authorization
- Add membership validation, context switching, permission resolution and server-side guards/decorators.
- Test cross-tenant and cross-branch access denial, inactive memberships, role changes and deny-by-default behavior.

### P2.4 — Administration
- Add user, membership, role, group and permission administration with guarded endpoints.
- Add UI only after API contracts and security tests are stable.

## Acceptance criteria

- Username/password login works without requiring an email address.
- Password hashes and session tokens are never stored in plaintext.
- Sessions can expire and be revoked server-side.
- A user cannot select a tenant or branch without a valid active membership.
- Authorization is enforced on the server and denies by default.
- Cross-tenant access tests prove isolation.
- Schema changes are represented by a reproducible Prisma migration.
- API build, typecheck, tests and deployment health checks pass before the phase is declared complete.

## Known repository constraints at design time

- The API currently has only health and infrastructure services; there is no existing auth module to extend.
- The current Prisma schema contains only `CoreTenant` and `CoreSetting`.
- The API package does not yet declare an authentication/password hashing dependency.
- No tracked lockfile was found at the inspected branch path. Dependency changes must resolve this before claiming reproducible installs.
- The development deployment is based on Phase 1. This branch is not deployed and must not be represented as live.
