# Architecture Decision Log

## ADR-0001 — New repository and preservation of Edu-ERP

- **Status:** Accepted for Phase 0
- **Decision:** Build the reusable ERP Core Framework in a new private repository, momkencom/erp-core-framework. Treat dawoodalbarakani/Edu-erp as the reference source. Do not rewrite or modify the source repository as part of the audit.
- **Rationale:** Separates platform architecture from the school application and preserves the existing product while its reusable capabilities are evaluated.
- **Consequences:** Code reuse requires review, tests, dependency/license checks, and explicit migration plans.

## ADR-0002 — Modular monolith first

- **Status:** Proposed
- **Decision:** Keep one codebase and domain runtime with separate web, API, worker and scheduler processes. Do not split into microservices without a demonstrated scaling, isolation, or independent release requirement.
- **Rationale:** Preserves transaction boundaries and reduces operational complexity while allowing clear package and module boundaries.

## ADR-0003 — PostgreSQL and Prisma as the static schema baseline

- **Status:** Proposed
- **Decision:** PostgreSQL is the system of record; Prisma models and Prisma Migrate govern static schema changes. Dynamic extensions must use controlled metadata and migration APIs.
- **Rationale:** Relational integrity and reviewable migrations are essential for enterprise records and tenant isolation.

## ADR-0004 — No arbitrary code execution from metadata

- **Status:** Proposed
- **Decision:** Domains and expressions use validated ASTs; UI documents refer only to trusted registered components and allowlisted operations. No eval, Function constructors, arbitrary SQL, CSS or JavaScript from metadata.
- **Rationale:** Organization-configurable behavior must not become an unrestricted code execution path.

## ADR-0005 — Tenant context is a mandatory security boundary

- **Status:** Proposed
- **Decision:** Tenant, organization, branch, user and request context are explicit and propagated through API, application services, persistence, jobs, events and reports.
- **Rationale:** Branch-level filtering alone cannot provide multi-tenant isolation.
