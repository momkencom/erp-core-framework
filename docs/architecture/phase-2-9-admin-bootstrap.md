# Phase 2.9 — Explicit tenant administrator bootstrap

The API now includes an operator-invoked bootstrap command. It is not part of container startup and never creates a default account automatically.

Required environment variables:
- `DATABASE_URL`
- `BOOTSTRAP_ADMIN_USERNAME`
- `BOOTSTRAP_ADMIN_DISPLAY_NAME`
- `BOOTSTRAP_ADMIN_PASSWORD` (14-256 characters)
- `BOOTSTRAP_TENANT_SLUG`
- `BOOTSTRAP_TENANT_NAME`

Optional:
- `BOOTSTRAP_BRANCH_CODE` (default `MAIN`)
- `BOOTSTRAP_BRANCH_NAME` (default `Main Branch`)

Run manually inside the API workspace after migrations have been applied:

```sh
pnpm --filter @momken/api bootstrap:admin
```

The command:
- requires all secrets through environment variables; it does not accept passwords as command-line arguments;
- hashes the password with Argon2id;
- refuses to elevate an existing global username;
- refuses to overwrite an existing `TENANT_ADMIN` role;
- requires the full permission catalog to be migrated;
- creates the tenant administrator, tenant membership, system role, explicit default-branch grant, and role permissions in one database transaction;
- prints identifiers only, never the password or password hash.

Do not store the bootstrap password in source control, image layers, deployment logs, or shell history. Supply it through a protected one-time environment injection and remove it after the command completes. This command has not been run against the development or production database.
