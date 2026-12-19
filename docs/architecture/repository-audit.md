# Edu-ERP Repository Audit

**Audit date:** 2026-12-19  
**Source:** https://github.com/dawoodalbarakani/Edu-erp  
**Audited ref:** main  
**Target:** momkencom/erp-core-framework  
**Scope:** Static source inspection. No source changes were made to Edu-ERP. No build, test, migration, or deployment was executed.

## 1. Executive summary

Edu-ERP is an existing school-focused application with a meaningful foundation worth studying and selectively reusing. It is not yet a reusable enterprise ERP runtime. The source contains a React 19 + Vite web application, a NestJS API application, a Prisma/PostgreSQL schema, shared packages, a substantial school-oriented data model, authentication and branch-scope guards, and Docker deployment assets.

The repository is internally inconsistent: the root package and README describe different frontend execution paths; Next.js is installed and configured but the active web package is Vite; both pnpm and Bun lockfiles exist; duplicate legacy/current UI and domain paths exist; and the README's described application surface is broader than the actual API module tree.

**Recommendation:** preserve Edu-ERP as a source/reference system. Build the new framework with a deliberate modular-monolith foundation. Migrate proven capabilities as reviewed vertical slices, not by copying the entire school schema or mechanically moving folders.

## 2. Repository facts

- Public source repository; default branch main.
- Recursive Git tree contained 193 entries and was not truncated.
- Root includes app/, apps/, components/, database/, docs/, infrastructure/, lib/, packages/, src/, and public assets.
- Workspace file includes apps/* and packages/*; it does not include modules/*.
- Both pnpm-lock.yaml and bun.lock are present.
- Root package name is manara-school-erp; workspace packages use the @manara/* namespace.
- Root package contains both Next.js and Vite/React dependencies. apps/web uses Vite scripts and has its own Vite dependency. A root next.config.ts exists, but the inspected web package is a Vite SPA.

## 3. Current-state architecture

### Frontend
- Active web workspace: apps/web, React 19, TypeScript, Vite, React Router, TanStack Query, i18next.
- UI package: packages/ui, shadcn/Radix/Tailwind-based primitives.
- Main school views include academics, admissions, attendance, communication, dashboard, exams, finance, HR, operations, organization, portals, reports, settings, and students.
- Legacy or duplicated paths exist under root components/erp, lib/erp, app/, and src/; runtime ownership needs verification before removal or consolidation.
- Root README describes React 19 + Vite, despite Next.js dependencies/configuration also being present.

### Backend
- apps/api is a NestJS modular monolith with Swagger/OpenAPI, Prisma service, health controller, authentication controller/service, common exception handling, correlation ID middleware, JWT guard, permissions guard, and branch-scope guard.
- The inspected API module tree is small: authentication, health, and an ERP modules controller. It does not demonstrate a complete domain-module API for the broad school features.
- apps/worker and apps/scheduler have package manifests and source directories, but the audited tree did not show implementation source files beneath their src directories. Treat their production capability as unverified.
- No reusable runtime lifecycle or module installation boundary was evidenced.

### Data and persistence
- PostgreSQL is the Prisma datasource; Prisma Client is used by the API.
- packages/database/prisma/schema.prisma contains 90 models and no declared Prisma enums.
- The schema is strongly school-oriented: academics, students, admissions, attendance, assessments, fees, finance, employees, payroll, library, transport, inventory, procurement, facilities, communications, documents, approvals, sequences, and configuration.
- A separate SQL schema exists at database/schema.sql; its relationship to the Prisma schema must be reconciled.
- No prisma/migrations/ directory was present in the recursive tree. Migration history and reproducibility are a significant gap.
- Seed data is substantial and school-specific. It must not be treated as generic Core seed data.

### Identity and authorization
- Login is email + password in the inspected implementation, not username + password.
- Password hashing uses Argon2id.
- Access tokens are JWTs; refresh tokens are random values stored as SHA-256 hashes and rotated through HttpOnly cookies.
- The User model is globally email-unique and has role and branch join tables.
- Authorization includes role-to-permission mapping and branch scope checks.
- The inspected model has no Groups entity, role hierarchy, direct user permissions, tenant-scoped role assignments, model/record/field rules, or explicit organization membership aggregate.
- Guards rely on access-token claims; permission freshness and revocation behavior require design and tests.
- Branch scope is not a substitute for tenant isolation. The current model does not establish shared-schema tenant isolation across independent tenants.

### Modules and metadata
- No generic module manifest, dependency resolver, install/upgrade lifecycle, module migration registry, or module health registry was found.
- No model/field metadata registry, safe domain AST, expression engine, dynamic model extension API, or metadata versioning system was evidenced.
- School domains are represented primarily through static Prisma models and frontend views.

### Tests and quality
- Two domain test files exist: lib/erp/domain.test.ts and packages/domain/src/domain.test.ts. They appear duplicated and should be compared before consolidation.
- No broad API integration, authorization matrix, tenant isolation, migration, worker, scheduler, E2E, dynamic UI, performance, or security test suites were evidenced.
- Root scripts cover a limited Vite build, lint, and domain test. API has a Jest test script, but no API test files were identified.
- Tests were not executed; status is not run, not pass/fail.

### Deployment and operations
- Docker Compose development and production files exist.
- Dockerfiles exist for web, API, worker, and scheduler.
- Nginx configuration and backup/restore/verification shell scripts exist.
- Production Compose defines web, API, worker, scheduler, PostgreSQL, Redis, and Nginx. Worker/scheduler runtime implementation and health checks need verification.
- Object storage, malware scanning, observability, metrics, tracing, alerting, and tested disaster recovery were not established by inspected evidence.
- Production deployment was not attempted.

## 4. Strengths to preserve or adapt

1. NestJS modular API structure and Swagger integration.
2. Prisma/PostgreSQL baseline and relational schema discipline.
3. Argon2id password hashing and hashed refresh-token storage/rotation.
4. Existing session records, audit-log concepts, and branch assignment concepts.
5. React 19 component experience, shadcn/Radix/Tailwind UI package, and Arabic/English RTL/LTR support.
6. Docker Compose, service Dockerfiles, Nginx, and backup/restore scripts.
7. Existing school seed data and business workflows as reference fixtures for the later School module.
8. Existing domain tests, after deduplication and test ownership review.

These are candidates for adaptation, not automatically approved production components.

## 5. Gaps against the target ERP Core

| Capability | Current evidence | Gap / required direction |
|---|---|---|
| Reusable kernel/runtime | Not evidenced | Add lifecycle, context, registry contracts, diagnostics |
| Module management | No manifests/lifecycle found | Add discover/install/resolve/migrate/enable/upgrade contracts |
| Generic model metadata | Static school schema | Add controlled metadata model/field definitions and versioning |
| Username authentication | Email login | Make username the primary login identifier; define uniqueness and normalization |
| Enterprise authorization | Basic RBAC + branch scope | Unified users/groups/roles/permissions with tenant/org/branch/model/record/field/action scopes |
| Multi-tenancy | Organization and branches | Separate tenant, organization, branch, and global identity; enforce isolation |
| Dynamic domains/expressions | Not evidenced | Safe AST, allowlisted operators, parameterized SQL |
| Configuration and variables | Basic Configuration model | Hierarchical typed configuration distinct from runtime variables |
| Sequences | Basic Sequence model | Atomic, scoped, concurrency-safe sequence service |
| Workflow/approvals/automation | Approval models present | Runtime contracts, transition guards, idempotency, history and retries |
| Dynamic UI/page builder | Static React views | Versioned UIDocument, component registry, validation, publish/rollback |
| Documents/reporting/printing | Document/Attachment models and report UI | Secure storage, rendering, templates, permission-aware data sources |
| Events/jobs | Redis/BullMQ dependencies | Durable outbox in PostgreSQL, idempotent consumers, DLQ |
| Migrations | Prisma schema without migrations directory | Prisma Migrate baseline and governed dynamic migrations |
| Testing | Narrow domain tests | Contract, API, auth, tenant, migration, workflow, UI, E2E and load tests |

## 6. Technical debt and risks

- Frontend framework ambiguity: Vite is used by the web workspace while Next.js dependencies/configuration are also present. Choose one execution model for the new project; target Next.js App Router.
- Dependency drift: root and workspace manifests contain overlapping dependencies with different versions.
- Dual lockfiles: pnpm and Bun lockfiles create non-deterministic installation expectations. Standardize on pnpm.
- Duplicated source: root and workspace UI/domain paths may drift or be stale. Establish ownership before moving or deleting anything.
- School-domain coupling: the large Prisma schema is not a reusable Core schema. Keep school models in an independent School module.
- Migration provenance: absence of checked-in Prisma migration history prevents safe assumptions about schema evolution.
- Authorization scope: role/permission claims and branch checks are insufficient for multi-tenant, record-level, field-level authorization.
- Email-only identity conflicts with username/password requirement.
- Worker/scheduler completeness: package shells are not evidence of functioning job processing.
- Security review needed: JWT claims, cookie/CORS/CSRF assumptions, bootstrap-admin behavior, password policies, rate limiting, token rotation races, and audit immutability.
- Operational readiness unverified: Compose files and scripts do not prove backups restore successfully or services meet production SLOs.

## 7. Recommended migration strategy

1. Keep Edu-ERP unchanged as the reference source.
2. Establish the new repository's monorepo conventions, engineering standards, CI, and documentation.
3. Build Core infrastructure and contracts before moving school business entities.
4. Implement username-based identity and unified authorization as an early vertical slice.
5. Establish tenant/organization/branch context propagation and automated isolation tests before business APIs.
6. Extract reusable concepts from existing school models only after classifying each as Core, shared business foundation, or School domain.
7. Rebuild the School reference module against public Core contracts, adapting existing workflows incrementally.
8. Reconcile SQL schema, Prisma schema, seed data, and actual runtime behavior before any production data migration.
9. Migrate only data and behavior with verified ownership, tests, and rollback plans.

## 8. Audit limitations

This is a static repository inspection of the default branch and selected files. It does not prove runtime behavior, deployment success, data correctness, vulnerability status, performance, or test health. No local checkout, dependency installation, test run, database connection, or production access was performed. Those are follow-up validation tasks.
