-- Phase 2.3: Explicit branch access per tenant membership.
CREATE TABLE "CoreMembershipBranch" (
  "id" TEXT NOT NULL,
  "membershipId" TEXT NOT NULL,
  "branchId" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CoreMembershipBranch_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CoreMembershipBranch_membershipId_branchId_key"
  ON "CoreMembershipBranch"("membershipId", "branchId");
CREATE INDEX "CoreMembershipBranch_branchId_tenantId_idx"
  ON "CoreMembershipBranch"("branchId", "tenantId");

ALTER TABLE "CoreMembershipBranch"
  ADD CONSTRAINT "CoreMembershipBranch_membershipId_tenantId_fkey"
  FOREIGN KEY ("membershipId", "tenantId")
  REFERENCES "CoreMembership"("id", "tenantId")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CoreMembershipBranch"
  ADD CONSTRAINT "CoreMembershipBranch_branchId_tenantId_fkey"
  FOREIGN KEY ("branchId", "tenantId")
  REFERENCES "CoreBranch"("id", "tenantId")
  ON DELETE CASCADE ON UPDATE CASCADE;
