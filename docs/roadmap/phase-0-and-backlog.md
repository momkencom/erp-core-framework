# Phase 0 — Audit, Architecture and Prioritized Backlog

## Status

- [x] Confirm source repository access and default branch.
- [x] Inspect complete recursive source tree (193 entries; not truncated).
- [x] Inspect root/workspace manifests, API auth/guards, Prisma schema, SQL schema, Compose files and Next config.
- [x] Confirm target organization and create private repository.
- [x] Create dedicated feature branch.
- [x] Record current-state audit and target architecture proposal.
- [ ] Run local install, lint, typecheck, tests and builds against a controlled checkout.
- [ ] Validate current source runtime and migrations with a disposable PostgreSQL instance.
- [ ] Review security and data migration risks in depth.
- [ ] Approve Phase 1 implementation scope.

## Repository setup

- Repository: https://github.com/momkencom/erp-core-framework
- Visibility: Private
- Default branch: main
- Working branch: feature/phase-0-repository-audit
- Source reference: https://github.com/dawoodalbarakani/Edu-erp
- Source branch: main

## Prioritized backlog

### P0 — Repository and engineering baseline
- Define root pnpm workspace and Turborepo task graph.
- Select and pin Node.js, pnpm, TypeScript and framework versions.
- Add shared tsconfig, lint/format conventions, env validation, commit conventions and CI.
- Add architecture decision record template and package dependency rules.
- Establish security scanning and secret hygiene in CI.
- Keep repository private until release/disclosure decision.

### P1 — Kernel and module contracts
- Define runtime lifecycle states, startup ordering, failure policy and graceful shutdown.
- Define RuntimeContext and tenant/organization/branch/request contexts.
- Define typed registries and collision/duplicate registration rules.
- Define module manifest schema, semantic version compatibility and dependency resolution.
- Add module contract tests and sample test module.
- Define install/upgrade/disable/uninstall safety policy.

### P2 — Identity, authorization and tenancy
- Username + password authentication.
- Password policy, Argon2id, session/refresh rotation and revocation.
- Users, groups, roles, permissions, memberships and scoped grants.
- Unified policy evaluation for model, record, field, action, workflow and UI operations.
- Tenant, organization and branch isolation.
- Negative cross-tenant tests and authorization matrix.

### P3 — Metadata and safe model platform
- Static model/field contracts and registry.
- Validation, relations, defaults, constraints and lifecycle hooks.
- Safe domain AST and parameterized query compiler.
- Safe expression AST and allowlisted evaluator.
- Dynamic extension metadata and migration governance.

### P4 — Enterprise services
- Configuration scopes and feature flags; separate runtime variables and secret references.
- Atomic scoped sequences.
- Localization, translation fallback, RTL/LTR and time-zone handling.
- Transactional outbox, event consumers, idempotency, retries and DLQ.
- Actions, workflow, approval and automation contracts.

### P5 — Dynamic UI and shared services
- Component registry and versioned UIDocument contract.
- Data-source/action descriptors and runtime permission enforcement.
- Page/layout/view engine and immutable publishing lifecycle.
- Theme tokens and organization/user preferences.
- Navigation, dashboards, documents, attachments, reports, printing, messaging, notifications, import/export, search and audit.

### P6 — School reference module
- Extract school entities from Edu-ERP into a module-owned schema and migrations.
- Implement student/admission/enrollment as first school vertical slice.
- Add school-specific roles, workflows, UI documents and reports through public Core contracts.
- Validate that Core can boot and run without School installed.

### P7 — Production readiness
- Docker build and compose validation.
- Backup and restore drills.
- Tenant isolation, authorization, migration and API integration tests.
- Load/performance and security testing.
- Operational runbooks, observability and release gates.

## Phase 0 risks and dependencies

| Risk | Severity | Mitigation |
|---|---|---|
| Existing source runtime ambiguity | High | Reproduce builds and tests before reuse |
| Prisma schema has no checked-in migration history | High | Establish migration baseline; do not mutate production data |
| School-specific schema contaminates Core | High | Keep School as an independent module |
| Basic RBAC/branch scope mistaken for tenant security | Critical | Implement unified scoped authorization and negative tests |
| Email login conflicts with username requirement | Medium | Design username identity contract before API implementation |
| Dual lockfiles and conflicting frontend toolchains | Medium | Standardize on pnpm and Next.js in new repository |
| Worker/scheduler source not evidenced | Medium | Implement only after durable job contracts and tests |
| Duplicate legacy/current source paths | Medium | Establish canonical ownership; no deletion before proof |

## Decisions required before Phase 1

1. Confirm Node.js LTS and exact Next.js/NestJS/Prisma versions against compatibility and security support at implementation time.
2. Confirm repository branch protection and CI requirements for the organization.
3. Confirm whether the first tenancy release targets one tenant per installation plus multi-organization, or full SaaS shared-schema tenancy from the first milestone. The architecture should preserve tenant context either way.
4. Approve the first Phase 1 vertical slice and acceptance criteria before implementation.
