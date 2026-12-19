# Phase 2.8 — IAM permission catalog seed

The permission catalog is installed by a versioned migration using stable identifiers and `ON CONFLICT (key) DO NOTHING`. This makes the catalog available in clean installations and safe to re-run in environments where some keys already exist.

The migration seeds the stable permission keys used by the IAM API. It does not create users, tenants, roles, role assignments, or credentials. A tenant administrator bootstrap flow remains a separate security-gated phase.
