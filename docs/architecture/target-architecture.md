# Target Architecture — Enterprise ERP Core Framework

**Status:** Initial Phase 0 proposal; subject to validation through ADRs and vertical slices.

## 1. Architecture direction

Build a TypeScript modular monolith that hosts independent installable business modules. The Kernel owns lifecycle, contexts, registries, and contracts; shared platform packages own generic enterprise capabilities; industry modules own their domain models, policies, workflows, and UI definitions.

The School application is the first reference module/application. It must consume the same public contracts available to future Hospital, Laboratory, Pharmacy, HR, Finance, Inventory, Sales, Purchasing, Manufacturing, and Insurance modules.

## 2. Runtime boundaries

- **Kernel:** application lifecycle, runtime context, registry contracts, diagnostics, extension points.
- **Infrastructure:** Prisma/PostgreSQL, Redis, object storage, queue adapters, logging and external integrations. Infrastructure implements ports; it does not own domain policy.
- **Identity:** users, credentials, sessions, memberships, authentication flows.
- **Security:** unified authorization policies and evaluation; no frontend-only enforcement.
- **Metadata/model platform:** model and field definitions, validation, relations, safe domains, expression ASTs, controlled extension migrations.
- **Enterprise services:** configuration, variables, secret references, sequences, localization, navigation, actions, workflows, approvals, automation, documents, attachments, reporting, printing, import/export, messaging, notifications, audit, search and dashboards.
- **UI platform:** versioned UI document contracts, component registry, layout/page/view runtime, themes and publishing.
- **SDK/CLI:** public module contracts, scaffolding, validation, migration and testing commands.
- **Industry modules:** independent bounded contexts such as school; no industry-specific logic in Kernel.

## 3. Proposed monorepo shape

Start with only packages required by the first vertical slices. Expand the logical package map as implementation justifies it.

    apps/
      web/          Next.js App Router + React 19
      api/          NestJS REST API
      worker/       Durable asynchronous job consumers
      scheduler/    Scheduled job producer
      cli/          Developer/operator CLI

    packages/
      kernel/       lifecycle, context, registry contracts
      shared/       primitives, errors, result types
      infrastructure/ database, redis, storage, queue adapters
      identity/     authentication, credentials, sessions
      security/     authorization policy and evaluation
      contracts/    stable API/module/UI contracts
      metadata/     model, field, view and metadata definitions
      domains/      safe domain AST and compiler
      expressions/  safe expression AST and evaluator
      modules/      manifest, dependency and lifecycle services
      configuration/
      sequences/
      localization/
      workflows/
      ui-platform/
      sdk/
      testing/

    modules/
      base/
      party/
      company/
      school/       first industry reference module

    database/
    infrastructure/
    docs/
    tests/

The target tree is not a mandate to create empty packages. Package extraction requires an owner, public API, dependency direction, tests, and an actual consumer.

## 4. Dependency rules

1. Domain packages depend on Kernel/shared contracts, never on NestJS, Prisma, Redis, or Next.js.
2. Kernel depends only on stable low-level contracts and shared primitives.
3. Infrastructure implements ports declared by application/domain-facing packages.
4. API adapters depend on application services and infrastructure composition, not the reverse.
5. UI consumes versioned API/UI contracts; it is not an authorization authority.
6. Industry modules depend on Core public contracts and declared module dependencies only.
7. Core packages never import School or other industry modules.
8. Cross-module communication uses explicit contracts and events; avoid circular imports and hidden global state.

## 5. Runtime lifecycle proposal

CREATED → CONFIGURING → INFRASTRUCTURE_READY → DISCOVERING_MODULES → RESOLVING_DEPENDENCIES → MIGRATING → REGISTERING → VALIDATING → ACTIVE → DRAINING → STOPPED

Any startup stage may transition to FAILED with stage, module, correlation ID, and cause recorded. Activation is all-or-nothing for required modules. Optional module failures must follow explicit policy and cannot silently leave partial registrations. Shutdown stops accepting work, drains in-flight requests/jobs, flushes durable work, closes Redis/database/storage clients, then stops.

Module installation and upgrades are explicit operations with compatibility checks, migration plans, backups/restore guidance, and durable history. Uninstall must not delete business records automatically.

## 6. Multi-tenancy and organization model

Model the hierarchy explicitly: global identity → tenant membership → organization membership → branch membership. A tenant may own one or more organizations; each organization may own multiple branches. Do not overload a single Organization record to represent every isolation boundary.

Start with shared-schema tenancy and mandatory tenant context. Every tenant-owned query and write must be scoped. Use database constraints and PostgreSQL row-level security where appropriate as defense in depth, with Prisma access patterns and tests as application-level controls. Schema-per-tenant and database-per-tenant are later isolation adapters, not reasons to add dynamic database routing prematurely.

## 7. Persistence and metadata strategy

Use Prisma Migrate for static schema. Keep durable business records relational. Store dynamic custom values in typed extension tables or carefully bounded JSONB payloads with metadata versioning; do not convert all business entities to JSON documents. Dynamic metadata changes require validation, compatibility checks, controlled migrations, audit history, and rollback strategy. Never accept arbitrary SQL or database-provided JavaScript.

## 8. Identity and authorization

Username + password is the primary login contract. Authentication establishes identity and session; authorization evaluates policies for a specific tenant, organization, branch, resource, record, field, action, workflow transition, or UI builder/publisher operation. Users, groups, roles, permissions, direct grants, and inheritance must be explicit. Every sensitive API and data access path invokes the same policy engine. UI visibility is a convenience only.

## 9. Durable asynchronous processing

PostgreSQL is the source of truth for business transactions and outbox records. Write domain changes and outbox events in one database transaction. Workers consume at least once, using idempotency keys, bounded retries, and dead-letter handling. Redis is a cache/queue coordination mechanism, never the only durable record of business events.

## 10. Dynamic UI trust boundary

The server returns validated, versioned UI documents and authorized data/action descriptors. The React renderer maps registered component identifiers to trusted client components. Metadata may configure properties, slots, layouts, data bindings, visibility, and permitted actions; it must not execute arbitrary JavaScript, CSS, SQL, or expression source. Draft/validate/preview/approval/publish/rollback is versioned; published documents are immutable.

## 11. Deployment topology

Deploy web, API, worker, and scheduler as separate processes from one modular-monolith codebase. PostgreSQL, Redis, object storage, and reverse proxy are infrastructure dependencies. This is process separation for operational isolation, not a microservices decomposition. Support Docker Compose for on-premises and staged SaaS deployment profiles.

## 12. First vertical slices

1. Workspace, CI, TypeScript standards, package boundaries and health diagnostics.
2. Runtime kernel lifecycle and module manifest validation.
3. Username/password identity, session rotation, group/role/permission evaluation.
4. Tenant/organization/branch context and tenant isolation tests.
5. Static model metadata and safe validation/domain contracts.
6. Module install/migration registry with non-destructive disable/uninstall semantics.
7. One generic UI document rendered from trusted component registry.
8. One School domain workflow implemented strictly through Core contracts.
