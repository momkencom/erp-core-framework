CREATE TYPE "CoreUIDocumentScope" AS ENUM ('SYSTEM', 'TENANT');
CREATE TYPE "CoreUIDocumentStatus" AS ENUM ('DRAFT', 'VALIDATED', 'PUBLISHED', 'ARCHIVED');
CREATE TYPE "CoreNavigationScope" AS ENUM ('SYSTEM', 'TENANT');
CREATE TYPE "CoreUIThemeScope" AS ENUM ('SYSTEM', 'TENANT', 'USER');
CREATE TYPE "CoreUserDirection" AS ENUM ('AUTO', 'LTR', 'RTL');

CREATE TABLE "CoreUIDocument" (
  "id" TEXT NOT NULL,
  "scopeType" "CoreUIDocumentScope" NOT NULL,
  "scopeId" TEXT NOT NULL DEFAULT '',
  "module" TEXT NOT NULL,
  "documentKey" TEXT NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "status" "CoreUIDocumentStatus" NOT NULL DEFAULT 'DRAFT',
  "definition" JSONB NOT NULL,
  "checksum" TEXT,
  "createdBy" TEXT NOT NULL,
  "publishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CoreUIDocument_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CoreUIDocument_version_check" CHECK ("version" > 0),
  CONSTRAINT "CoreUIDocument_identity_check" CHECK (
    "module" ~ '^[a-z][a-z0-9_]*$' AND "documentKey" ~ '^[a-z][a-z0-9_]*$'
  )
);
CREATE UNIQUE INDEX "CoreUIDocument_scope_module_key_version_key"
  ON "CoreUIDocument"("scopeType", "scopeId", "module", "documentKey", "version");
CREATE INDEX "CoreUIDocument_lookup_idx"
  ON "CoreUIDocument"("scopeType", "scopeId", "module", "documentKey", "status");

CREATE TABLE "CoreNavigationItem" (
  "id" TEXT NOT NULL,
  "scopeType" "CoreNavigationScope" NOT NULL,
  "scopeId" TEXT NOT NULL DEFAULT '',
  "module" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "parentId" TEXT,
  "label" JSONB NOT NULL,
  "icon" TEXT,
  "route" TEXT,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "requiredPermissions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CoreNavigationItem_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CoreNavigationItem_identity_check" CHECK ("module" ~ '^[a-z][a-z0-9_]*$' AND "key" ~ '^[a-z][a-z0-9_]*$'),
  CONSTRAINT "CoreNavigationItem_route_check" CHECK ("route" IS NULL OR ("route" LIKE '/%' AND "route" NOT LIKE '%..%' AND "route" NOT LIKE '%//%'))
);
CREATE UNIQUE INDEX "CoreNavigationItem_scope_module_key_key"
  ON "CoreNavigationItem"("scopeType", "scopeId", "module", "key");
CREATE UNIQUE INDEX "CoreNavigationItem_id_scopeType_scopeId_module_key"
  ON "CoreNavigationItem"("id", "scopeType", "scopeId", "module");
ALTER TABLE "CoreNavigationItem"
  ADD CONSTRAINT "CoreNavigationItem_parent_fkey"
  FOREIGN KEY ("parentId", "scopeType", "scopeId", "module")
  REFERENCES "CoreNavigationItem"("id", "scopeType", "scopeId", "module")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CoreNavigationItem"
  ADD CONSTRAINT "CoreNavigationItem_not_own_parent_check"
  CHECK ("parentId" IS NULL OR "parentId" <> "id");
CREATE INDEX "CoreNavigationItem_tree_idx"
  ON "CoreNavigationItem"("scopeType", "scopeId", "module", "parentId", "sortOrder");

CREATE TABLE "CoreUITheme" (
  "id" TEXT NOT NULL,
  "scopeType" "CoreUIThemeScope" NOT NULL,
  "scopeId" TEXT NOT NULL DEFAULT '',
  "key" TEXT NOT NULL,
  "tokens" JSONB NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CoreUITheme_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CoreUITheme_version_check" CHECK ("version" > 0),
  CONSTRAINT "CoreUITheme_key_check" CHECK ("key" ~ '^[a-z][a-z0-9_]*$')
);
CREATE UNIQUE INDEX "CoreUITheme_scope_key_key" ON "CoreUITheme"("scopeType", "scopeId", "key");

CREATE TABLE "CoreUserPreference" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "locale" TEXT NOT NULL DEFAULT 'en',
  "themeKey" TEXT,
  "direction" "CoreUserDirection" NOT NULL DEFAULT 'AUTO',
  "density" TEXT NOT NULL DEFAULT 'comfortable',
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CoreUserPreference_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CoreUserPreference_locale_check" CHECK ("locale" ~ '^[a-z]{2,3}(-[A-Z]{2})?$'),
  CONSTRAINT "CoreUserPreference_density_check" CHECK ("density" IN ('compact', 'comfortable', 'spacious')),
  CONSTRAINT "CoreUserPreference_membership_fkey"
    FOREIGN KEY ("userId", "tenantId") REFERENCES "CoreMembership"("userId", "tenantId")
    ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CoreUserPreference_userId_tenantId_key" ON "CoreUserPreference"("userId", "tenantId");
