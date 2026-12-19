# Phase 1 — Monorepo and Runtime Foundation

## Included

- pnpm workspace baseline for web and API applications.
- Next.js 15 / React 19 web shell with Tailwind CSS 4 and shadcn-style primitives.
- NestJS API with liveness and readiness endpoints.
- PostgreSQL connectivity through Prisma and Redis connectivity through ioredis.
- Initial generic CoreTenant and CoreSetting persistence models.
- Docker Compose development stack and container build definitions.
- CI for frozen dependency installation, Prisma migration validation, build, type checks and integration tests (expanded in Phase 2).

## Current endpoints

- Web: port 3000.
- API liveness: GET /api/health.
- API readiness: GET /api/health/ready.

## Later phases

Authentication and IAM were added in Phase 2. Static metadata contracts and safe domain compilation are being developed in Phase 3. Dynamic module installation, extension migrations, workflow execution, UI documents and industry modules remain future milestones.

## Deployment boundary

The Compose stack is for local/isolated development. Production requires protected secrets, reviewed migrations, backup/restore validation and explicit deployment approval.
