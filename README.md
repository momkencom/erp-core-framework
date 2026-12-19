# Momken ERP Core Framework

A reusable, metadata-driven enterprise ERP runtime. The framework is being developed as a modular monolith; School ERP is the first reference application, not the owner of the generic Core.

## Current status

- Phase 0: repository audit and target architecture documented.
- Phase 1: initial pnpm workspace, Next.js web shell, NestJS API, Prisma/PostgreSQL, Redis, and development Docker Compose foundation.
- Deployment target: isolated Coolify development environment at https://erp.dev.momken.com.

This repository is under active development. The current foundation is not production-ready and does not yet implement authentication, authorization, complete tenant isolation, module installation, or metadata-driven business models.

## Stack

- pnpm workspaces
- Next.js 15 and React 19
- Tailwind CSS 4 with shadcn-style UI primitives
- NestJS 11 and TypeScript
- Prisma 6 and PostgreSQL 16
- Redis 7
- Docker Compose

## Local development

~~~bash
cp .env.example .env
# Change the development database password in .env
docker compose up --build
~~~

Web: http://localhost:3000  
API liveness: http://localhost:3001/api/health  
API readiness: http://localhost:3001/api/health/ready

## Architecture and delivery docs

- [Repository audit](docs/architecture/repository-audit.md)
- [Target architecture](docs/architecture/target-architecture.md)
- [Decision log](docs/architecture/decision-log.md)
- [Phase 0 backlog](docs/roadmap/phase-0-and-backlog.md)
- [Phase 1 foundation](docs/roadmap/phase-1-foundation.md)

## Safety boundary

The Compose configuration and automatic Prisma schema push are for the isolated development environment only. Production requires separate secrets, versioned migrations, security review, backups, and deployment validation.
