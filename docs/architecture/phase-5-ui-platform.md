# Phase 5 — Server-driven UI platform foundation

## Objective

Introduce a reusable, versioned server-driven UI contract. The server supplies validated document structure, metadata-backed data sources, permission declarations, action references, navigation, themes and localization. The React application renders only trusted, pre-registered components.

## Packages

### `@momken/ui-contracts`
- `UIDocument`, `UINode`, component, data source and action descriptors.
- Component registry with explicit versions, props, slots and permission requirements.
- Registry sealing prevents runtime mutation after composition.
- Prohibited arbitrary `className`, `style`, HTML injection, event-handler and unsafe prop declarations.

### `@momken/ui-platform`
- Server-side UIDocument validation against the trusted component and model registries.
- Verifies model fields, safe domain ASTs, data source references, action references, permissions, component versions, slots and routes.
- Bounds JSON depth, node count and document nesting.
- Rejects unsafe object keys, arbitrary event handlers, unknown components and permission mismatches.

## Persistence

The Prisma schema and migration add:
- Versioned UI documents with scope, draft/validated/published/archived lifecycle.
- Scoped hierarchical navigation with localized labels and required permission keys.
- Versioned design-token themes at system, tenant and user scopes.
- Per-tenant user preferences for locale, theme, direction and density.

The migration is additive. User preferences reference the composite user/tenant membership key, so a preference cannot be attached to a user outside that tenant. Navigation parent relationships use a composite scope key, preventing a node from adopting a parent in another tenant, scope or module. Multi-node cycle prevention must still be enforced by the service layer before publishing or updating trees.

## Trust and security

- UI metadata is data, never executable code.
- Client component identifiers resolve only through a trusted local registry.
- The server must independently enforce every API/action permission. A UI permission declaration is not an authorization grant.
- Data-source fields are allowlisted against model metadata and domains use the existing safe AST validator.
- Published document immutability, draft editing APIs, approval workflow, cache invalidation and rollback are not yet implemented.
- Never accept HTML, arbitrary CSS, JavaScript, SQL, raw component imports or client event-handler names from document content.

## Current limits

This is a platform contract and validation foundation, not a complete visual page builder. The Next.js app does not yet have a dynamic component renderer, page editor, preview/publish endpoints, navigation API, theme editor, or role-filtered navigation endpoint. Those will be delivered in separate tested slices.

## Verification

CI is configured to validate Prisma migrations, build workspace packages, typecheck API and web, and run the UI contract validation integration tests. The UI phase is not considered complete until these checks pass on the final pull request head.
