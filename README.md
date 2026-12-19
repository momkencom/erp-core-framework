# Momken ERP Core Framework

A reusable, metadata-driven enterprise ERP runtime built as a TypeScript modular monolith. School ERP is the first reference module/application; generic Core services remain industry-neutral.

## Delivery status

- **Phase 0:** architecture, repository audit, decision log and prioritized backlog merged.
- **Phase 1:** pnpm monorepo, Next.js web shell, NestJS API, PostgreSQL/Prisma, Redis, Docker Compose and CI foundation merged.
- **Phase 2:** username/password authentication, sessions, tenant/branch context, role/group permissions, IAM administration APIs, PostgreSQL migrations, bootstrap command and integration tests merged.
- **Phase 3:** static metadata registry, safe domain AST/compiler, and allowlisted expression evaluator merged.
- **Phase 4.1:** scoped configuration, atomic sequences and localization merged.
- **Phase 4.2:** transactional outbox, idempotent inbox, lease-based worker claims and retry/dead-letter handling merged.
- **Phase 5.1:** versioned UI document contracts, trusted component registry, server-side validation, and persistence schema for navigation, themes and preferences are in active development on `feature/phase-5-ui-platform`.
- **Phase 5.2:** allowlisted React renderer and development workspace preview are in active development on `feature/phase-5-2-react-renderer`.

The project is not yet production-ready. Dynamic model extension, a complete user invitation/recovery lifecycle, comprehensive audit events, HTTP-level security tests, record-rule repository enforcement, workflows and school business modules remain future work.

## Stack

- pnpm 10 workspaces
- Next.js 15 / React 19
- Tailwind CSS 4 and shadcn-style primitives
- NestJS 11 / TypeScript 5.9
- Prisma 6 / PostgreSQL 16
- Redis 7
- Docker Compose

## Workspace

- `apps/web` — Next.js application shell
- `apps/api` — NestJS API and composition root
- `packages/metadata` — static model and field contracts
- `packages/domain` — safe domain AST, validation and PostgreSQL compiler
- `packages/expression` — bounded expression AST and safe allowlisted evaluator
- `packages/configuration` — scoped configuration resolution and secret references
- `packages/sequences` — atomic scoped sequence allocation
- `packages/localization` — locale fallback, RTL/LTR and Intl formatting
- `packages/events` — event envelope and in-process transport for the transactional outbox
- `packages/ui-contracts` — versioned server-driven UI document and component registry contracts
- `packages/ui-platform` — server-side UI document validation against model and component registries
- `apps/web/components/ui-document-renderer.tsx` — client renderer for trusted, versioned UI nodes
- `docs/` — architecture decisions, phase records and roadmap

## Local development

~~~bash
cp .env.example .env
# Replace all placeholder secrets in .env before startup.
pnpm install --frozen-lockfile
docker compose up --build
~~~

Web: http://localhost:3000  
API liveness: http://localhost:3001/api/health  
API readiness: http://localhost:3001/api/health/ready

## Database operations

- Production-style deployments use reviewed, versioned Prisma migrations.
- `prisma db push` is reserved for isolated local experiments.
- The administrator bootstrap command is operator-invoked and requires protected environment variables; it is never run automatically by container startup.
- CI validates migrations against a clean PostgreSQL 16 service database and runs authentication/IAM integration tests.

## Architecture and phase docs

- [Target architecture](docs/architecture/target-architecture.md)
- [Decision log](docs/architecture/decision-log.md)
- [Phase 0 backlog](docs/roadmap/phase-0-and-backlog.md)
- [Phase 1 foundation](docs/roadmap/phase-1-foundation.md)
- [Phase 2 identity and access](docs/architecture/phase-2-identity-access.md)
- [Phase 3 metadata and safe domains](docs/architecture/phase-3-metadata-domain.md)
- [Phase 5 UI platform foundation](docs/architecture/phase-5-ui-platform.md)
- [Phase 5.2 React renderer](docs/architecture/phase-5-2-react-renderer.md)

## Safety boundary

The development Compose stack is not production approval. Production requires independent secret management, reviewed migrations, backup/restore drills, security review, observability, and explicit deployment approval. No deployment is triggered by CI.
