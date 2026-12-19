CREATE TYPE "CoreOutboxStatus" AS ENUM ('PENDING', 'PROCESSING', 'DELIVERED', 'DEAD');

CREATE TABLE "CoreOutboxEvent" (
  "id" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "aggregateType" TEXT NOT NULL,
  "aggregateId" TEXT NOT NULL,
  "tenantId" TEXT,
  "branchId" TEXT,
  "payload" JSONB NOT NULL,
  "headers" JSONB,
  "idempotencyKey" TEXT,
  "status" "CoreOutboxStatus" NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "maxAttempts" INTEGER NOT NULL DEFAULT 10,
  "availableAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lockedAt" TIMESTAMPTZ(3),
  "lockToken" TEXT,
  "lastError" TEXT,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deliveredAt" TIMESTAMPTZ(3),
  CONSTRAINT "CoreOutboxEvent_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CoreOutboxEvent_eventType_check" CHECK ("eventType" ~ '^[a-z][a-z0-9]*([.][a-z0-9_-]+)+$'),
  CONSTRAINT "CoreOutboxEvent_aggregateType_check" CHECK ("aggregateType" ~ '^[a-z][a-z0-9]*([.][a-z0-9_-]+)+$'),
  CONSTRAINT "CoreOutboxEvent_attempts_check" CHECK ("attempts" >= 0 AND "maxAttempts" > 0 AND "attempts" <= "maxAttempts"),
  CONSTRAINT "CoreOutboxEvent_lock_check" CHECK (
    ("status" = 'PROCESSING' AND "lockedAt" IS NOT NULL AND "lockToken" IS NOT NULL)
    OR ("status" <> 'PROCESSING' AND "lockedAt" IS NULL AND "lockToken" IS NULL)
  ),
  CONSTRAINT "CoreOutboxEvent_delivery_check" CHECK (
    ("status" = 'DELIVERED' AND "deliveredAt" IS NOT NULL)
    OR ("status" <> 'DELIVERED' AND "deliveredAt" IS NULL)
  )
);

CREATE UNIQUE INDEX "CoreOutboxEvent_idempotencyKey_key"
  ON "CoreOutboxEvent"("idempotencyKey");
CREATE INDEX "CoreOutboxEvent_claim_idx"
  ON "CoreOutboxEvent"("status", "availableAt", "createdAt");
CREATE INDEX "CoreOutboxEvent_aggregate_idx"
  ON "CoreOutboxEvent"("tenantId", "aggregateType", "aggregateId", "createdAt");

CREATE TABLE "CoreInboxMessage" (
  "id" TEXT NOT NULL,
  "consumer" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "idempotencyKey" TEXT NOT NULL,
  "processedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CoreInboxMessage_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CoreInboxMessage_consumer_idempotencyKey_key"
  ON "CoreInboxMessage"("consumer", "idempotencyKey");
CREATE INDEX "CoreInboxMessage_eventId_idx"
  ON "CoreInboxMessage"("eventId");
