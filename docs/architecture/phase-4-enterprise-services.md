# Phase 4 — Enterprise Services

## Phase 4.1 scope

Establish reusable services for scoped configuration, atomic document numbering, and localization without introducing microservices or business-domain dependencies.

### Packages
- `@momken/configuration`: hierarchical configuration resolution with explicit scope precedence and secret-reference handling.
- `@momken/sequences`: sequence definition validation and formatted atomic allocations through a storage port.
- `@momken/localization`: locale fallback, localized text, RTL/LTR direction, and Intl number/date formatting.

### Configuration precedence

The resolver applies the following precedence from lowest to highest:

1. SYSTEM
2. MODULE
3. TENANT
4. COMPANY
5. BRANCH
6. USER

Configuration values are JSON. Secrets are stored as references only: `isSecret=true`, `secretRef` set, and `value=NULL`. Secret material is never stored or returned by this service. System and module scope keys are constrained by database checks; configuration key names are validated.

### Atomic sequences

The PostgreSQL adapter allocates a value using one `INSERT ... ON CONFLICT DO UPDATE ... RETURNING` statement. The unique scope/code key serializes concurrent allocation across API instances. Values are BIGINT and remain exact beyond JavaScript's safe integer range. Formatting is performed separately from allocation.

Sequence scopes: SYSTEM, TENANT, COMPANY, BRANCH. Reset schedules, fiscal-year segmentation and administrative sequence editing are deferred.

### Localization

- Locale resolution supports exact and base-language fallback.
- Direction defaults to RTL for Arabic, Persian, Hebrew and Urdu base locales.
- Localized text fallback is deterministic.
- Number/date formatting uses `Intl` with an explicit time zone.

### API integration

The NestJS EnterpriseServicesModule exports configuration, sequence and localization application services. The services are internal application ports; no public administration endpoint or authorization bypass is introduced.

### Verification

PostgreSQL integration tests cover:
- configuration precedence across system/module/tenant/branch/user scopes;
- secret-reference-only resolution;
- 40 concurrent allocations producing unique consecutive sequence values;
- locale fallback, RTL direction and Intl formatting.

### Deferred
- transactional outbox, event consumers, idempotency, retries and DLQ;
- configuration write/admin API and secret provider integration;
- sequence administration, reset policies and fiscal-year segments;
- workflow/action/approval engine;
- audit-event persistence and operational audit search.
