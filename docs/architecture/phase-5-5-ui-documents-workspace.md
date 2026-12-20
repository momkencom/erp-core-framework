# Phase 5.5 — Tenant UI document administration workspace

## Delivered slice

The web route `/admin/ui-documents` is the first browser administration surface for the tenant-scoped UI document API.

It uses the same-origin `/api` proxy and the authenticated session cookie. It does not accept an upstream URL or store credentials in browser storage.

## API contract used

- `GET /api/ui/documents` — list tenant documents.
- `GET /api/ui/documents/:documentId` — load a document definition.
- `POST /api/ui/documents` — create a draft with `module`, `documentKey`, and `definition`.
- `PATCH /api/ui/documents/:documentId` — update a draft definition.
- `POST /api/ui/documents/:documentId/validate` — validate a draft.
- `POST /api/ui/documents/:documentId/publish` — publish a validated version.

The API enforces session authentication, tenant context, and the `ui.documents.read` / `ui.documents.manage` permissions. The UI displays server errors and never treats a failed request as a successful save or publish.

## Current scope and follow-up

This slice provides a JSON definition editor, document list, draft lifecycle actions, Arabic RTL / English LTR presentation, and responsive layout.

The next slices should add version history and rollback controls, a visual node editor with renderer preview, navigation administration, theme token administration, and personal preferences. Those should use the existing API contracts rather than duplicate domain rules in the browser.

## Verification

CI is required to run the repository's frozen pnpm install, Prisma validation and migration checks, production build, typecheck, API integration tests, and Docker Compose build before merge.
