# Phase 3 — Metadata and Safe Domain Platform

## Scope

Phase 3 establishes reusable, metadata-driven model contracts and safe query domains. It does not introduce arbitrary runtime SQL, dynamic JavaScript evaluation, or automatic database DDL.

### Packages
- `@momken/metadata`: model/field contracts, validation, immutable registry and lifecycle sealing.
- `@momken/domain`: bounded domain AST, metadata-aware validation, in-memory evaluator and parameterized PostgreSQL compiler.
- `@momken/expression`: bounded expression AST and explicit allowlisted evaluator; no JavaScript source evaluation.

### Model metadata invariants
- Model names are namespaced (for example `school.student`).
- SQL table and column identifiers are validated against a strict identifier grammar before they can enter generated SQL.
- Every model has a non-null string `id`.
- Every tenant-scoped model has a non-null string `tenantId`.
- Field definitions declare scalar type, nullability, mutability and filterability; enum fields declare their allowed values.
- Duplicate models and fields are rejected.
- The runtime registry becomes immutable after startup registration and sealing.

### Domain AST
Supported nodes:
- `and`, `or`, `not`
- `eq`, `ne`, `lt`, `lte`, `gt`, `gte`
- `in`, `notIn`
- `contains`, `startsWith`, `endsWith`
- `isNull`

The validator checks node shape, complexity limits, field existence, filterability, operator/type compatibility, enum membership, and value types. The compiler accepts only validated AST nodes and binds all values as PostgreSQL parameters. Identifiers come exclusively from trusted model metadata.

### Isolation invariant

For tenant-scoped models, compilation requires a tenant ID and injects the tenant predicate outside the user-provided domain. If a branch scope is supplied, the model must declare a string `branchId` field and the compiler injects that predicate too. A client domain cannot remove or override these scope clauses.

### Current implementation
- Static Core model catalog for Tenant, User, Branch and Membership is registered during API startup.
- Registry is sealed after built-in model registration.
- PostgreSQL compiler uses quoted trusted identifiers and positional bind parameters.
- Domain evaluator mirrors supported predicate semantics for tests and non-database policy checks.
- Domain complexity is bounded to 20 levels, 500 nodes, 2,000 values, 500 values per set predicate, and 4,096 characters per string value.
- Expression complexity is bounded to 20 levels and 500 nodes, with a fixed function allowlist and bounded arguments/string literals.
- API services expose metadata-aware domain compilation and safe expression evaluation to application services.

### Verification
The Phase 3 integration suite covers:
- safe identifier rejection and registry immutability;
- tenant model requirements;
- parameterized SQL output;
- tenant/branch scope injection;
- unknown and non-filterable field rejection;
- operator/type validation;
- in-memory tenant and branch isolation;
- allowlisted expression evaluation, arithmetic, conditional branches, and rejection of unknown fields/functions and division by zero.

### Deferred
- Dynamic model extension and module-owned metadata migrations.
- Relations and joins in domain compilation.
- Record-rule composition and policy-aware repository adapters.
- Field-level read/write enforcement.
- Versioned metadata publishing and migration compatibility tooling.

These remain separate milestones and must not be implied by the current static registry.
