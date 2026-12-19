import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../infrastructure/prisma.service";

@Injectable()
export class InboxService {
  constructor(private readonly prisma: PrismaService) {}

  async processOnce<T>(
    consumer: string,
    eventId: string,
    idempotencyKey: string,
    handler: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<{ readonly processed: true; readonly result: T } | { readonly processed: false }> {
    if (!/^[a-z][a-z0-9_.-]{1,63}$/.test(consumer) || !eventId || !idempotencyKey || idempotencyKey.length > 256) {
      throw new Error("Invalid inbox consumer or idempotency key");
    }

    return this.prisma.$transaction(async (tx) => {
      const inserted = await tx.coreInboxMessage.createMany({
        data: [{ consumer, eventId, idempotencyKey }],
        skipDuplicates: true,
      });
      if (inserted.count === 0) return { processed: false } as const;
      const result = await handler(tx);
      return { processed: true, result } as const;
    });
  }
}
