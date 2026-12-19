# Phase 2.2 — Username/password authentication slice

**Branch:** `feature/phase-2-identity-access`  
**Status:** Implementation authored; runtime verification and automated tests pending.

## Implemented API

- `POST /api/auth/login`: validates username/password input, normalizes username with NFKC + trim + lowercase, verifies Argon2 password hashes, creates a 12-hour opaque session, and returns a HttpOnly cookie.
- `POST /api/auth/logout`: revokes the presented session and clears the cookie.
- `GET /api/auth/me`: validates the session cookie server-side and returns the minimal user identity plus active tenant memberships and default branch context.

## Security controls included

- Argon2id via the `argon2` package for password verification. User creation/password provisioning is intentionally not included yet.
- Session tokens are generated from cryptographic random bytes. Only SHA-256 token hashes are persisted in `CoreSession`.
- Generic invalid-credential responses; unknown usernames perform a dummy Argon2 hash to reduce timing-based account enumeration.
- Per-IP-and-normalized-username Redis throttling: 10 attempts per 15-minute window.
- Database-backed failed-login count and a 15-minute account lock after five failed password attempts.
- Disabled and locked accounts cannot authenticate.
- HttpOnly, SameSite=Lax cookies; Secure is enabled in production.
- Credentialed CORS is restricted to the explicit `CORS_ORIGIN` allowlist. The Compose development default is `https://erp.dev.momken.com`; set the environment variable to the exact browser origin(s) used by each environment.
- Docker API startup now uses `prisma migrate deploy` instead of `prisma db push`.

## API examples

### Login

Request:

```http
POST /api/auth/login
Content-Type: application/json

{
  "username": "operator",
  "password": "<user-supplied-password>"
}
```

Response body contains `expiresAt` and minimal user identity. The session token is delivered only in the HttpOnly cookie, never in JSON.

### Current session

```http
GET /api/auth/me
Cookie: momken_session=<opaque-session-token>
```

### Logout

```http
POST /api/auth/logout
Cookie: momken_session=<opaque-session-token>
```

## Not yet implemented

- User creation, password setting/change/reset and invitation workflows.
- MFA, SSO, recovery codes and device/session management UI.
- Tenant/branch context switching.
- Permission resolution and authorization guards for business resources.
- CSRF token strategy for cross-site deployment topologies.
- Automated unit/integration tests and rate-limit behavior tests.

## Required verification before merge/deployment

1. Generate Prisma client and validate schema/migration against disposable PostgreSQL.
2. Install dependencies from a committed pnpm lockfile; verify Argon2 native module builds on the production Node 22 Alpine image.
3. Run API build and typecheck.
4. Add tests for valid credentials, invalid credentials, disabled/locked users, five-failure lockout, Redis throttling, session expiry/revocation and cookie attributes.
5. Test CORS from the actual frontend origin.
6. Confirm the existing development database has the expected Phase 1 schema before applying the IAM migration. Do not run this migration against production without a separately approved change.
