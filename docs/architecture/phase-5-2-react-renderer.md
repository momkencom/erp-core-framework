# Phase 5.2 — React UI document renderer

## Objective
Render validated UI documents using an explicit, local component allowlist. Server-provided component names are never imported or executed dynamically.

## Shared built-in registry
The contracts package exposes a sealed registry of versioned core components:
- `ui.text`
- `ui.card`
- `ui.stack`
- `ui.button`
- `ui.table`

The client renderer checks component name, version and prop allowlists again before rendering. Unsupported or mismatched nodes fail closed and render nothing.

## Permission behavior
- Action buttons and row actions are rendered only when the caller's effective permission set contains the action permission.
- Data tables require the document's declared permissions to be present in the caller's effective permission set.
- These checks are presentation controls only. API handlers must enforce permissions independently on every request.

## Safety boundaries
- No dynamic imports, arbitrary HTML, inline CSS, JavaScript, event-handler props or server-defined component code.
- Action execution is delegated to an application callback and only receives a registered action key.
- Values are rendered as text; table cells do not interpret HTML.
- Locale selection supports exact locale, language fallback and English fallback. Direction is derived from the selected document locale.

## Current scope
This slice delivers a small core renderer and a sample workspace page. It does not implement a page editor, persisted document loading, API action transport, navigation tree API or theme token compiler.
