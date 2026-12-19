# Enterprise ERP Core Framework

A reusable, metadata-driven enterprise application framework built as a TypeScript modular monolith. The platform is designed to host independent installable business modules, with School ERP as the first reference application.

## Architecture principles

- Modular monolith first; no unnecessary microservices.
- Clean Architecture and explicit package/module contracts.
- NestJS API, Next.js App Router and React 19 web application.
- PostgreSQL + Prisma as the durable relational data foundation.
- Redis for cache and ephemeral coordination; PostgreSQL-backed outbox for durable events.
- Multi-tenant, multi-organization and multi-branch security boundaries.
- Metadata-driven models and UI using validated schemas and safe ASTs.
- No Firebase and no arbitrary JavaScript, SQL, or CSS execution from metadata.
- Docker-based on-premises and SaaS deployment.

## Repository status

This repository is in Phase 0: repository audit and architecture definition. No production application code has been generated yet.

The original Edu-ERP repository is preserved as a reference source:
https://github.com/dawoodalbarakani/Edu-erp

## Documentation

- [Repository audit](docs/architecture/repository-audit.md)
- [Target architecture](docs/architecture/target-architecture.md)
- [Architecture decision log](docs/architecture/decision-log.md)
- [Phase 0 status and implementation backlog](docs/roadmap/phase-0-and-backlog.md)

## Planned application boundaries

- apps/web — Next.js App Router frontend
- apps/api — NestJS REST API and OpenAPI
- apps/worker — background job consumers
- apps/scheduler — scheduled job producer
- apps/cli — developer and operator CLI
- packages — reusable platform capabilities and public contracts
- modules — independently installable business applications

Only create packages when a real responsibility, public API, test strategy, and consumer justify them.

## Initial implementation sequence

1. Workspace, tooling, CI, engineering standards and dependency boundaries.
2. Runtime kernel, lifecycle and registry contracts.
3. Module manifests, dependency resolution and migration lifecycle.
4. Username/password identity, unified authorization and tenant isolation.
5. Metadata/model engine and safe domain/expression ASTs.
6. Enterprise services, workflows, approvals and durable jobs.
7. Dynamic UI document runtime and visual builder.
8. School ERP reference module implemented through Core contracts.
9. Production hardening, security validation and recovery drills.

## Development policy

- Work on feature branches; do not commit directly to the default branch.
- Preserve the source repository and existing business behavior until replacements are validated.
- Do not perform destructive data changes or production deployments without explicit approval.
- A feature is complete only when acceptance criteria and automated tests pass.
