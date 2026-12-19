import { Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";

export interface OutboxEnqueueInput {
  readonly eventType: string;
  readonly aggregateType: string;
  readonly aggregateId: string;
  readonly tenantId?: string;
  readonly branchId?: string;
  readonly payload: Prisma.InputJsonValue;
  readonly headers?: Prisma.InputJsonValue;
  readonly idempotencyKey?: string;
  readonly maxAttempts?: number;
  readonly availableAt?: Date;
}

const EVENT_NAME = /^[a-z][a-z0-9]*([.][a-z0-9_-]+)+$/;

@Injectable()
export class OutboxWriter {
  async enqueue(tx: Prisma.TransactionClient, input: OutboxEnqueueInput): Promise<string> {
    if (!EVENT_NAME.test(input.eventType) || !EVENT_NAME.test(input.aggregateType) || !input.aggregateId) {
      throw new Error("Invalid outbox event identity");
    }
    if (input.idempotencyKey !== undefined && (!input.idempotencyKey || input.idempotencyKey.length > 256)) {
      throw new Error("Invalid outbox idempotency key");
    }
    const maxAttempts = input.maxAttempts ?? 10;
    if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 100) {
      throw new Error("Outbox maxAttempts must be between 1 and 100");
    }

    const id = randomUUID();
    const data = {
      id,
      eventType: input.eventType,
      aggregateType: input.aggregateType,
      aggregateId: input.aggregateId,
      tenantId: input.tenantId,
      branchId: input.branchId,
      payload: input.payload,
      headers: input.headers,
      idempotencyKey: input.idempotencyKey,
      maxAttempts,
      availableAt: input.availableAt ?? new Date(),
    };

    if (input.idempotencyKey) {
      const inserted = await tx.coreOutboxEvent.createMany({ data: [data], skipDuplicates: true });
      if (inserted.count === 1) return id;
      const existing = await tx.coreOutboxEvent.findUnique({ where: { idempotencyKey: input.idempotencyKey }, select: { id: true } });
      if (!existing) throw new Error("Idempotent outbox event could not be retrieved");
      return existing.id;
    }

    const created = await tx.coreOutboxEvent.create({ data, select: { id: true } });
    return created.id;
  }
}
