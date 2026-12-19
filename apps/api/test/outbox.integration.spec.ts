import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { InProcessEventTransport } from "@momken/events";
import { OutboxWriter } from "../src/events/outbox-writer.service";
import { OutboxWorkerService } from "../src/events/outbox-worker.service";
import { InboxService } from "../src/events/inbox.service";
import type { PrismaService } from "../src/infrastructure/prisma.service";

const prisma = new PrismaClient();
const suffix = randomUUID().replace(/-/g, "").slice(0, 12);
const keys: string[] = [];
const consumer = `test.consumer.${suffix}`;

before(async () => {
  await prisma.$connect();
});

after(async () => {
  await prisma.coreOutboxEvent.deleteMany({ where: { idempotencyKey: { in: keys } } });
  await prisma.coreInboxMessage.deleteMany({ where: { consumer } });
  await prisma.$disconnect();
});

test("outbox enqueue is idempotent and worker delivers exactly one stored event", async () => {
  const writer = new OutboxWriter();
  const transport = new InProcessEventTransport();
  const worker = new OutboxWorkerService(prisma as unknown as PrismaService, transport);
  const idempotencyKey = `outbox-${suffix}`;
  keys.push(idempotencyKey);

  const input = {
    eventType: "school.student.created",
    aggregateType: "school.student",
    aggregateId: `student-${suffix}`,
    tenantId: `tenant-${suffix}`,
    payload: { studentId: `student-${suffix}`, action: "created" },
    idempotencyKey,
  };
  const firstId = await prisma.$transaction((tx) => writer.enqueue(tx, input));
  const duplicateId = await prisma.$transaction((tx) => writer.enqueue(tx, input));
  assert.equal(duplicateId, firstId);

  const received: string[] = [];
  const unsubscribe = transport.subscribe("school.student.created", async (event) => {
    received.push(event.id);
    assert.equal(event.tenantId, input.tenantId);
  });
  const result = await worker.dispatchBatch(10);
  unsubscribe();

  assert.deepEqual(result, { claimed: 1, delivered: 1, retried: 0, dead: 0 });
  assert.deepEqual(received, [firstId]);
  const stored = await prisma.coreOutboxEvent.findUniqueOrThrow({ where: { id: firstId } });
  assert.equal(stored.status, "DELIVERED");
  assert.equal(stored.attempts, 1);
});

test("outbox workers claim rows with SKIP LOCKED and retry failures into a dead-letter state", async () => {
  const writer = new OutboxWriter();
  const transport = new InProcessEventTransport();
  const workerA = new OutboxWorkerService(prisma as unknown as PrismaService, transport);
  const workerB = new OutboxWorkerService(prisma as unknown as PrismaService, transport);

  const batchKeys = Array.from({ length: 8 }, (_, index) => `outbox-batch-${suffix}-${index}`);
  keys.push(...batchKeys);
  await prisma.$transaction(async (tx) => {
    for (const [index, idempotencyKey] of batchKeys.entries()) {
      await writer.enqueue(tx, {
        eventType: "school.student.updated",
        aggregateType: "school.student",
        aggregateId: `student-${index}-${suffix}`,
        payload: { index },
        idempotencyKey,
      });
    }
  });

  let deliveredCount = 0;
  const unsubscribe = transport.subscribe("school.student.updated", async () => { deliveredCount += 1; });
  const [a, b] = await Promise.all([workerA.dispatchBatch(8), workerB.dispatchBatch(8)]);
  unsubscribe();
  assert.equal(a.claimed + b.claimed, 8);
  assert.equal(a.delivered + b.delivered, 8);
  assert.equal(deliveredCount, 8);

  const deadKey = `outbox-dead-${suffix}`;
  keys.push(deadKey);
  const deadId = await prisma.$transaction((tx) => writer.enqueue(tx, {
    eventType: "school.student.failed",
    aggregateType: "school.student",
    aggregateId: `student-dead-${suffix}`,
    payload: { studentId: "dead-letter" },
    idempotencyKey: deadKey,
    maxAttempts: 2,
  }));
  const unsubscribeFailure = transport.subscribe("school.student.failed", async () => {
    throw new Error("Sensitive downstream detail must not be persisted");
  });

  const firstFailure = await workerA.dispatchBatch(10);
  assert.equal(firstFailure.retried, 1);
  await prisma.coreOutboxEvent.update({ where: { id: deadId }, data: { availableAt: new Date() } });
  const secondFailure = await workerA.dispatchBatch(10);
  unsubscribeFailure();

  assert.equal(secondFailure.dead, 1);
  const dead = await prisma.coreOutboxEvent.findUniqueOrThrow({ where: { id: deadId } });
  assert.equal(dead.status, "DEAD");
  assert.equal(dead.attempts, 2);
  assert.equal(dead.lastError, "Error");
  assert.equal(dead.lastError?.includes("Sensitive"), false);
});

test("inbox processing is idempotent and failed handlers roll back their deduplication row", async () => {
  const inbox = new InboxService(prisma as unknown as PrismaService);
  let calls = 0;
  const idempotencyKey = `inbox-${suffix}`;

  const first = await inbox.processOnce(consumer, `event-${suffix}`, idempotencyKey, async () => {
    calls += 1;
    return "processed";
  });
  const duplicate = await inbox.processOnce(consumer, `event-${suffix}`, idempotencyKey, async () => {
    calls += 1;
    return "duplicate";
  });
  assert.deepEqual(first, { processed: true, result: "processed" });
  assert.deepEqual(duplicate, { processed: false });
  assert.equal(calls, 1);

  const retryKey = `inbox-retry-${suffix}`;
  await assert.rejects(() => inbox.processOnce(consumer, `event-retry-${suffix}`, retryKey, async () => {
    throw new Error("handler failed");
  }));
  const retry = await inbox.processOnce(consumer, `event-retry-${suffix}`, retryKey, async () => "retried");
  assert.deepEqual(retry, { processed: true, result: "retried" });
});

test("expired leases at the attempt limit are recovered into the dead-letter state", async () => {
  const idempotencyKey = `outbox-expired-${suffix}`;
  keys.push(idempotencyKey);
  const event = await prisma.coreOutboxEvent.create({
    data: {
      eventType: "school.student.expired",
      aggregateType: "school.student",
      aggregateId: `student-expired-${suffix}`,
      payload: { retry: false },
      idempotencyKey,
      status: "PROCESSING",
      attempts: 1,
      maxAttempts: 1,
      lockedAt: new Date(Date.now() - 180_000),
      lockToken: "expired-worker-token",
    },
  });
  const worker = new OutboxWorkerService(prisma as unknown as PrismaService, new InProcessEventTransport());
  const result = await worker.dispatchBatch(5);
  const recovered = await prisma.coreOutboxEvent.findUniqueOrThrow({ where: { id: event.id } });
  assert.equal(result.claimed, 0);
  assert.equal(recovered.status, "DEAD");
  assert.equal(recovered.lockToken, null);
  assert.equal(recovered.lastError, "MAX_ATTEMPTS_EXCEEDED");
});
