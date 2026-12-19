# Phase 1 — Monorepo and Runtime Foundation

## Included in this slice

- pnpm workspace baseline for web and API applications.
- Next.js 15 / React 19 web shell with Tailwind CSS 4 and a shadcn-style Button primitive.
- NestJS API with liveness and readiness endpoints.
- PostgreSQL connectivity through Prisma and Redis connectivity through ioredis.
- Initial generic CoreTenant and CoreSetting persistence models.
- Docker Compose development stack and container build definitions.
- CI workflow for build and TypeScript checks.

## Runtime endpoints

- Web: port 3000.
- API liveness: GET /api/health.
- API readiness: GET /api/health/ready (checks PostgreSQL and Redis).

## Development startup

1. Copy .env.example to .env and change the development database password.
2. Run docker compose up --build.
3. Open the web app on port 3000 and API health on port 3001.

The API container runs Prisma db push to initialize this isolated development database. This is a bootstrap convenience only; production must use reviewed, versioned Prisma migrations.

## Not implemented yet

Authentication, username/password login, tenant membership enforcement, RBAC, groups, module registry, metadata model/field registry, dynamic forms, audit trail, durable jobs, reporting, and production hardening remain future slices. The initial tenant/settings tables do not imply tenant isolation is complete.

## Deployment boundary

This compose stack is for the isolated Coolify development environment only. It is not approved for production. Secrets must be supplied through Coolify environment variables, never committed to Git.
