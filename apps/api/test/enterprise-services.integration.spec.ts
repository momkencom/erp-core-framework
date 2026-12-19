import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { ConfigurationResolver } from "@momken/configuration";
import { SequenceService } from "@momken/sequences";
import { getTextDirection, resolveLocale, resolveLocalizedText, formatNumber, formatDate } from "@momken/localization";
import { PrismaConfigurationStore } from "../src/enterprise/prisma-configuration.store";
import { PrismaSequenceStore } from "../src/enterprise/prisma-sequence.store";
import type { PrismaService } from "../src/infrastructure/prisma.service";

const prisma = new PrismaClient();
const suffix = randomUUID().replace(/-/g, "").slice(0, 12);
const configKey = `test.enterprise.${suffix}`;
const secretKey = `test.secret.${suffix}`;
const sequenceScope = randomUUID();

before(async () => {
  await prisma.$connect();
});

after(async () => {
  await prisma.coreConfiguration.deleteMany({ where: { key: { in: [configKey, secretKey] } } });
  await prisma.coreSequence.deleteMany({ where: { scopeId: sequenceScope, code: `IT_${suffix.toUpperCase()}` } });
  await prisma.$disconnect();
});

test("configuration resolver applies scope precedence and returns secret references only", async () => {
  const tenantId = `tenant-${suffix}`;
  const branchId = `branch-${suffix}`;
  const userId = `user-${suffix}`;

  await prisma.coreConfiguration.createMany({
    data: [
      { scopeType: "SYSTEM", scopeId: "", module: "", key: configKey, value: true, isSecret: false },
      { scopeType: "MODULE", scopeId: "school", module: "school", key: configKey, value: false, isSecret: false },
      { scopeType: "TENANT", scopeId: tenantId, module: "", key: configKey, value: false, isSecret: false },
      { scopeType: "BRANCH", scopeId: branchId, module: "", key: configKey, value: false, isSecret: false },
      { scopeType: "USER", scopeId: userId, module: "", key: configKey, value: true, isSecret: false },
      { scopeType: "SYSTEM", scopeId: "", module: "", key: secretKey, secretRef: "vault://erp/database/password", isSecret: true },
    ],
  });

  const resolver = new ConfigurationResolver(new PrismaConfigurationStore(prisma as unknown as PrismaService));
  const context = { module: "school", tenantId, branchId, userId };
  const resolved = await resolver.get(configKey, context);
  assert.equal(resolved?.kind, "value");
  if (resolved?.kind === "value") {
    assert.equal(resolved.value, true);
    assert.equal(resolved.scopeType, "USER");
  }

  const branchValue = await resolver.get(configKey, { module: "school", tenantId, branchId });
  assert.equal(branchValue?.kind, "value");
  if (branchValue?.kind === "value") {
    assert.equal(branchValue.value, false);
    assert.equal(branchValue.scopeType, "BRANCH");
  }
  const tenantValue = await resolver.get(configKey, { module: "school", tenantId });
  assert.equal(tenantValue?.kind, "value");
  if (tenantValue?.kind === "value") assert.equal(tenantValue.scopeType, "TENANT");
  const moduleValue = await resolver.get(configKey, { module: "school" });
  assert.equal(moduleValue?.kind, "value");
  if (moduleValue?.kind === "value") assert.equal(moduleValue.scopeType, "MODULE");
  const systemValue = await resolver.get(configKey, {});
  assert.equal(systemValue?.kind, "value");
  if (systemValue?.kind === "value") assert.equal(systemValue.scopeType, "SYSTEM");

  const secret = await resolver.get(secretKey, context);
  assert.deepEqual(secret, {
    kind: "secret",
    key: secretKey,
    reference: "vault://erp/database/password",
    scopeType: "SYSTEM",
    scopeId: "",
  });
});

test("atomic scoped sequence allocation returns unique consecutive values under concurrency", async () => {
  const code = `IT_${suffix.toUpperCase()}`;
  const service = new SequenceService(new PrismaSequenceStore(prisma as unknown as PrismaService));
  const definition = {
    scopeType: "TENANT" as const,
    scopeId: sequenceScope,
    code,
    initialValue: 1n,
    step: 1n,
    prefix: "INV-",
    suffix: "",
    padding: 4,
  };

  const values = await Promise.all(Array.from({ length: 40 }, () => service.next(definition)));
  assert.equal(new Set(values).size, 40);
  assert.deepEqual([...values].sort(), Array.from({ length: 40 }, (_, index) => `INV-${String(index + 1).padStart(4, "0")}`));
  assert.equal(await service.next(definition), "INV-0041");
});

test("localization resolves locale fallback, RTL direction and Intl formatting", () => {
  const options = { defaultLocale: "en", supportedLocales: ["en", "ar"] };
  const locale = resolveLocale("ar-YE", options);
  assert.equal(locale, "ar");
  assert.equal(getTextDirection(locale), "rtl");
  assert.equal(getTextDirection("en"), "ltr");
  assert.equal(resolveLocalizedText({ ar: "مرحبا", en: "Hello" }, locale), "مرحبا");
  assert.equal(resolveLocalizedText({ en: "Hello" }, locale, ["en"]), "Hello");
  assert.ok(formatNumber(1234.5, "en").length > 0);
  assert.ok(formatDate("2026-01-01T00:00:00.000Z", "en", "UTC").length > 0);
});
