# Atomic login lockout remediation

The failed-password path now increments `CoreUser.failedLoginAttempts` and evaluates the lock threshold in one parameterized PostgreSQL `UPDATE`. The CASE expression reads the row value as part of the atomic statement, so concurrent invalid attempts cannot all base their threshold decision on the same stale application-side count.

The statement also updates `updatedAt`. User-provided values are bound through Prisma's tagged-template `$executeRaw`; no SQL string concatenation is used.

## Required verification

- Run Prisma client generation and API typecheck/build.
- Add an integration test using PostgreSQL that submits at least five simultaneous invalid logins and confirms `lockedUntil` is set.
- Test that an expired lock can be re-triggered by subsequent invalid attempts.
- Test that a successful login resets `failedLoginAttempts` and `lockedUntil`.
- Test that an already active lock continues to reject login.

This change is not runtime-verified yet. It has not been deployed or applied to any shared database.
