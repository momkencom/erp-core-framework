# Phase 4.2 — Transactional Outbox and Idempotent Inbox

## Scope

Persist domain events in the same PostgreSQL transaction as the business write, then deliver them asynchronously with bounded retries. Delivery is **at least once**, not exactly once.

### Persistence
- `CoreOutboxEvent` stores event identity, aggregate identity, tenant/branch context, JSON payload/headers, optional idempotency key, attempt count, availability, lease token and delivery state.
- `CoreInboxMessage` stores consumer/idempotency-key pairs.
- Database constraints enforce event naming, attempt bounds, processing lease consistency and delivered timestamp consistency.

### Transactional enqueue

Application services call `OutboxWriter.enqueue(tx, input)` using the same Prisma transaction client as the business mutation. An optional idempotency key uses conflict-safe insertion and returns the existing event ID for duplicate enqueue attempts.

### Worker claim and delivery
- `OutboxWorkerService.dispatchBatch(limit)` claims due rows using PostgreSQL `FOR UPDATE SKIP LOCKED`.
- A per-batch lock token and two-minute lease protect claims across worker instances.
- A crashed worker's expired lease can be reclaimed; exhausted expired leases move to DEAD.
- Successful transport publication marks the row DELIVERED only when the worker still owns the lock token.
- Failures use exponential backoff capped at one hour. After `maxAttempts`, the event moves to DEAD.
- Persisted `lastError` contains only the error class, not the downstream message or stack.

### Delivery semantics and inbox

The included `InProcessEventTransport` is a local adapter for this modular monolith. It is not an external broker. A future worker host can invoke `dispatchBatch`; no scheduler or automatic dispatch loop is enabled by this phase.

Because a process can publish successfully and crash before marking the row delivered, duplicate delivery is possible. Consumers must wrap side effects in `InboxService.processOnce(consumer, eventId, idempotencyKey, handler)`. The inbox row and handler's database work commit in one transaction; duplicate keys are ignored, and handler failures roll back the inbox marker. Outbox payloads are durable data: never put passwords, tokens or secret values in them; include secret references only.

### Verification
- idempotent enqueue returns the same event ID;
- outbox worker claims and delivers persisted events;
- concurrent worker instances use SKIP LOCKED without double-claiming rows;
- transient failures retry and exhausted events become DEAD;
- error messages are not persisted;
- duplicate inbox messages run the handler once;
- failed handlers roll back the inbox record and can be retried.

### Deferred
- external broker transport (Redis Streams, NATS, RabbitMQ, Kafka, etc.);
- scheduled worker/scheduler process and operational health metrics;
- admin replay/requeue API for DEAD events;
- event schema registry/versioning and retention/partitioning policies;
- consumer subscription management and cross-process delivery guarantees.
