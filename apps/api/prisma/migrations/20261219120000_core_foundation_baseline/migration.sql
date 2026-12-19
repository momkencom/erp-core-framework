-- Phase 1 baseline adoption.
-- IF NOT EXISTS supports both fresh databases and Phase 1 databases that were
-- initialized with prisma db push before migration tracking was introduced.
CREATE TABLE IF NOT EXISTS "CoreTenant" (
  "id" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CoreTenant_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "CoreTenant_slug_key"
  ON "CoreTenant"("slug");

CREATE TABLE IF NOT EXISTS "CoreSetting" (
  "id" TEXT NOT NULL,
  "scope" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "value" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CoreSetting_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "CoreSetting_scope_key_key"
  ON "CoreSetting"("scope", "key");
CREATE INDEX IF NOT EXISTS "CoreSetting_scope_idx"
  ON "CoreSetting"("scope");
