import { Inject, Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { EventEnvelope, EventTransport } from "@momken/events";
import { PrismaService } from "../infrastructure/prisma.service";
import { OUTBOX_EVENT_TRANSPORT } from "./outbox.constants";

interface ClaimedOutboxRow {
  id: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  tenantId: string | null;
  branchId: string | null;
  payload: unknown;
  headers: unknown;
  idempotencyKey: string | null;
  attempts: number;
  maxAttempts: number;
  createdAt: Date;
}

export interface OutboxDispatchResult {
  readonly claimed: number;
  readonly delivered: number;
  readonly retried: number;
  readonly dead: number;
}

@Injectable()
export class OutboxWorkerService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(OUTBOX_EVENT_TRANSPORT) private readonly transport: EventTransport,
  ) {}

  async dispatchBatch(limit = 25): Promise<OutboxDispatchResult> {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error("Outbox batch limit must be between 1 and 100");
    await this.recoverExhaustedLeases();

    const lockToken = randomUUID();
    const rows = await this.prisma.$queryRaw<ClaimedOutboxRow[]>`
      WITH claimable AS (
        SELECT "id"
        FROM "CoreOutboxEvent"
        WHERE "attempts" < "maxAttempts"
          AND "availableAt" <= NOW()
          AND (
            "status" = 'PENDING'
            OR ("status" = 'PROCESSING' AND "lockedAt" < NOW() - INTERVAL '2 minutes')
          )
        ORDER BY "availableAt", "createdAt"
        FOR UPDATE SKIP LOCKED
        LIMIT ${limit}
      )
      UPDATE "CoreOutboxEvent" AS event
      SET "status" = 'PROCESSING',
          "lockedAt" = NOW(),
          "lockToken" = ${lockToken},
          "attempts" = event."attempts" + 1
      FROM claimable
      WHERE event."id" = claimable."id"
      RETURNING
        event."id", event."eventType", event."aggregateType", event."aggregateId",
        event."tenantId", event."branchId", event."payload", event."headers",
        event."idempotencyKey", event."attempts", event."maxAttempts", event."createdAt"
    `;

    let delivered = 0;
    let retried = 0;
    let dead = 0;
    for (const row of rows) {
      const event: EventEnvelope = {
        id: row.id,
        eventType: row.eventType,
        aggregateType: row.aggregateType,
        aggregateId: row.aggregateId,
        tenantId: row.tenantId,
        branchId: row.branchId,
        payload: row.payload,
        headers: row.headers,
        idempotencyKey: row.idempotencyKey,
        attempts: row.attempts,
        maxAttempts: row.maxAttempts,
        occurredAt: row.createdAt,
      };
      try {
        await this.transport.publish(event);
        const result = await this.prisma.coreOutboxEvent.updateMany({
          where: { id: row.id, lockToken, status: "PROCESSING" },
          data: { status: "DELIVERED", deliveredAt: new Date(), lockedAt: null, lockToken: null, lastError: null },
        });
        if (result.count === 1) delivered += 1;
      } catch (error) {
        const exhausted = row.attempts >= row.maxAttempts;
        const retryDelay = Math.min(1_000 * (2 ** Math.min(row.attempts - 1, 12)), 3_600_000);
        const result = await this.prisma.coreOutboxEvent.updateMany({
          where: { id: row.id, lockToken, status: "PROCESSING" },
          data: {
            status: exhausted ? "DEAD" : "PENDING",
            availableAt: exhausted ? new Date() : new Date(Date.now() + retryDelay),
            lockedAt: null,
            lockToken: null,
            lastError: error instanceof Error ? error.name.slice(0, 120) : "UnknownError",
          },
        });
        if (result.count === 1) {
          if (exhausted) dead += 1;
          else retried += 1;
        }
      }
    }
    return { claimed: rows.length, delivered, retried, dead };
  }

  private async recoverExhaustedLeases(): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE "CoreOutboxEvent"
      SET "status" = 'DEAD',
          "lockedAt" = NULL,
          "lockToken" = NULL,
          "lastError" = 'MAX_ATTEMPTS_EXCEEDED'
      WHERE "status" = 'PROCESSING'
        AND "lockedAt" < NOW() - INTERVAL '2 minutes'
        AND "attempts" >= "maxAttempts"
    `;
  }
}
