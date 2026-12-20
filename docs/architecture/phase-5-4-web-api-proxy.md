# Phase 5.4 — Same-origin web API proxy

## Objective

Provide a same-origin Next.js route for browser-to-API traffic so browser code never needs the private API service hostname and the API session cookie remains HttpOnly.

## Request flow

- Browser requests `/api/{path}` on the web origin.
- The catch-all route forwards to the configured `API_INTERNAL_URL` and prepends the API's global `/api` prefix.
- The proxy forwards only the request method, query string, body, and a small allowlist of headers: accept, content type, cookie, user agent, tenant ID, and branch ID.
- Login and logout `Set-Cookie` headers are relayed to the browser. The API remains responsible for issuing and clearing the HttpOnly session cookie.
- Upstream responses preserve status, body, content type, cache control, location, and set-cookie.

## Security boundaries

- The upstream origin is server configuration, never a browser-supplied URL.
- The proxy does not create or interpret sessions and does not grant tenant access.
- The API continues to enforce authentication, active tenant membership, branch scope, and permissions.
- Only the headers required by the current API contract are forwarded; arbitrary browser headers are not trusted.
- Proxy failures return a generic 502 response without exposing internal hostnames or exception details.

## Routes and methods

The route supports GET, HEAD, POST, PUT, PATCH, and DELETE under `/api/*`. It does not expose a general-purpose URL fetcher.

## Verification

The web workspace typecheck and production build must pass in CI. End-to-end verification should cover login cookie issuance, authenticated `/auth/me`, tenant context selection, UI document reads/writes, logout cookie clearing, and upstream-unavailable handling.
