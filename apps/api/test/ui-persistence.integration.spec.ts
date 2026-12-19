import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const suffix = randomUUID().replace(/-/g, "").slice(0, 12);

after(async () => {
  await prisma.coreNavigationItem.deleteMany({
    where: { key: { in: [`root_a_${suffix}`, `child_a_${suffix}`, `root_b_${suffix}`] } },
  });
  await prisma.coreUser.deleteMany({ where: { usernameNormalized: `ui_test_${suffix}` } });
  await prisma.coreTenant.deleteMany({
    where: { slug: { in: [`ui_tenant_a_${suffix}`, `ui_tenant_b_${suffix}`] } },
  });
  await prisma.$disconnect();
});

test("navigation parent foreign key prevents cross-tenant tree attachment", async () => {
  const rootA = await prisma.coreNavigationItem.create({
    data: {
      scopeType: "TENANT",
      scopeId: `tenant-a-${suffix}`,
      module: "school",
      key: `root_a_${suffix}`,
      label: { en: "Tenant A" },
    },
  });
  const childA = await prisma.coreNavigationItem.create({
    data: {
      scopeType: "TENANT",
      scopeId: `tenant-a-${suffix}`,
      module: "school",
      key: `child_a_${suffix}`,
      parentId: rootA.id,
      label: { en: "Child A" },
    },
  });
  const rootB = await prisma.coreNavigationItem.create({
    data: {
      scopeType: "TENANT",
      scopeId: `tenant-b-${suffix}`,
      module: "school",
      key: `root_b_${suffix}`,
      label: { en: "Tenant B" },
    },
  });

  await assert.rejects(
    () => prisma.coreNavigationItem.update({
      where: { id: childA.id },
      data: { parentId: rootB.id },
    }),
  );
  const unchanged = await prisma.coreNavigationItem.findUniqueOrThrow({ where: { id: childA.id } });
  assert.equal(unchanged.parentId, rootA.id);
});

test("user preferences require a membership in the same tenant", async () => {
  const tenantA = await prisma.coreTenant.create({
    data: { slug: `ui_tenant_a_${suffix}`, name: "UI Tenant A" },
  });
  const tenantB = await prisma.coreTenant.create({
    data: { slug: `ui_tenant_b_${suffix}`, name: "UI Tenant B" },
  });
  const user = await prisma.coreUser.create({
    data: {
      username: `ui_test_${suffix}`,
      usernameNormalized: `ui_test_${suffix}`,
      displayName: "UI Persistence Test",
      passwordHash: "not-a-real-credential",
    },
  });
  await prisma.coreMembership.create({
    data: { userId: user.id, tenantId: tenantA.id, status: "ACTIVE" },
  });

  const preference = await prisma.coreUserPreference.create({
    data: {
      userId: user.id,
      tenantId: tenantA.id,
      locale: "ar-YE",
      direction: "RTL",
      density: "comfortable",
    },
  });
  assert.equal(preference.tenantId, tenantA.id);

  await assert.rejects(() => prisma.coreUserPreference.create({
    data: {
      userId: user.id,
      tenantId: tenantB.id,
      locale: "en",
      direction: "LTR",
      density: "comfortable",
    },
  }));
});
