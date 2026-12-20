import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const suffix = randomUUID().replace(/-/g, "").slice(0, 12);
const tenantA = `ui_admin_tenant_a_${suffix}`;
const tenantB = `ui_admin_tenant_b_${suffix}`;
const key = `page_${suffix}`;

after(async () => {
  await prisma.coreUIDocument.deleteMany({ where: { documentKey: key } });
  await prisma.coreTenant.deleteMany({ where: { slug: { in: [tenantA, tenantB] } } });
  await prisma.$disconnect();
});

test("UI document versions are isolated by tenant and preserve immutable published history", async () => {
  const a = await prisma.coreTenant.create({ data: { slug: tenantA, name: "UI Admin A" } });
  const b = await prisma.coreTenant.create({ data: { slug: tenantB, name: "UI Admin B" } });
  const definition = { id: key, module: "core", key, version: 1, locale: "en", title: "Test", page: { route: "/test", layout: "single" }, permissions: [], dataSources: {}, actions: {}, nodes: [] };

  const first = await prisma.coreUIDocument.create({ data: {
    scopeType: "TENANT", scopeId: a.id, module: "core", documentKey: key,
    version: 1, status: "PUBLISHED", definition, createdBy: "test-user", publishedAt: new Date(),
  } });
  const second = await prisma.coreUIDocument.create({ data: {
    scopeType: "TENANT", scopeId: a.id, module: "core", documentKey: key,
    version: 2, status: "DRAFT", definition, createdBy: "test-user",
  } });
  const otherTenant = await prisma.coreUIDocument.create({ data: {
    scopeType: "TENANT", scopeId: b.id, module: "core", documentKey: key,
    version: 1, status: "DRAFT", definition, createdBy: "test-user",
  } });

  assert.notEqual(first.id, second.id);
  assert.equal(await prisma.coreUIDocument.count({ where: { scopeId: a.id, documentKey: key } }), 2);
  assert.equal(await prisma.coreUIDocument.count({ where: { scopeId: b.id, documentKey: key } }), 1);
  assert.equal(otherTenant.scopeId, b.id);
  await assert.rejects(() => prisma.coreUIDocument.create({ data: {
    scopeType: "TENANT", scopeId: a.id, module: "core", documentKey: key,
    version: 1, status: "DRAFT", definition, createdBy: "test-user",
  } }));
});
