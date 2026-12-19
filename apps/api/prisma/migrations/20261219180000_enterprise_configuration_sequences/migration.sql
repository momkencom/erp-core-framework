CREATE TYPE "CoreConfigurationScope" AS ENUM ('SYSTEM', 'MODULE', 'TENANT', 'COMPANY', 'BRANCH', 'USER');
CREATE TYPE "CoreSequenceScope" AS ENUM ('SYSTEM', 'TENANT', 'COMPANY', 'BRANCH');

CREATE TABLE "CoreConfiguration" (
  "id" TEXT NOT NULL,
  "scopeType" "CoreConfigurationScope" NOT NULL,
  "scopeId" TEXT NOT NULL DEFAULT '',
  "module" TEXT NOT NULL DEFAULT '',
  "key" TEXT NOT NULL,
  "value" JSONB,
  "secretRef" TEXT,
  "isSecret" BOOLEAN NOT NULL DEFAULT FALSE,
  "isActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CoreConfiguration_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CoreConfiguration_secret_check" CHECK (
    ("isSecret" = TRUE AND "secretRef" IS NOT NULL AND "value" IS NULL)
    OR
    ("isSecret" = FALSE AND "secretRef" IS NULL AND "value" IS NOT NULL)
  ),
  CONSTRAINT "CoreConfiguration_scope_check" CHECK (
    ("scopeType" = 'SYSTEM' AND "scopeId" = '' AND "module" = '')
    OR ("scopeType" = 'MODULE' AND "scopeId" <> '' AND "module" = "scopeId")
    OR ("scopeType" IN ('TENANT', 'COMPANY', 'BRANCH', 'USER') AND "scopeId" <> '' AND "module" = '')
  ),
  CONSTRAINT "CoreConfiguration_key_check" CHECK ("key" ~ '^[a-z][a-z0-9]*([._-][a-z0-9]+)*$'),
  CONSTRAINT "CoreConfiguration_version_check" CHECK ("version" > 0)
);

CREATE UNIQUE INDEX "CoreConfiguration_scopeType_scopeId_module_key_key"
  ON "CoreConfiguration"("scopeType", "scopeId", "module", "key");
CREATE INDEX "CoreConfiguration_key_scopeType_isActive_idx"
  ON "CoreConfiguration"("key", "scopeType", "isActive");

CREATE TABLE "CoreSequence" (
  "id" TEXT NOT NULL,
  "scopeType" "CoreSequenceScope" NOT NULL,
  "scopeId" TEXT NOT NULL DEFAULT '',
  "code" TEXT NOT NULL,
  "nextValue" BIGINT NOT NULL DEFAULT 1,
  "step" BIGINT NOT NULL DEFAULT 1,
  "prefix" TEXT NOT NULL DEFAULT '',
  "suffix" TEXT NOT NULL DEFAULT '',
  "padding" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CoreSequence_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CoreSequence_scope_check" CHECK (
    ("scopeType" = 'SYSTEM' AND "scopeId" = '')
    OR ("scopeType" IN ('TENANT', 'COMPANY', 'BRANCH') AND "scopeId" <> '')
  ),
  CONSTRAINT "CoreSequence_code_check" CHECK ("code" ~ '^[A-Z][A-Z0-9_]{1,63}$'),
  CONSTRAINT "CoreSequence_nextValue_check" CHECK ("nextValue" >= 0),
  CONSTRAINT "CoreSequence_step_check" CHECK ("step" > 0),
  CONSTRAINT "CoreSequence_padding_check" CHECK ("padding" BETWEEN 0 AND 32)
);

CREATE UNIQUE INDEX "CoreSequence_scopeType_scopeId_code_key"
  ON "CoreSequence"("scopeType", "scopeId", "code");
