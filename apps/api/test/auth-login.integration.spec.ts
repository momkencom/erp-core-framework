import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createHash, randomBytes } from "node:crypto";
import * as argon2 from "argon2";
import { PrismaClient } from "@prisma/client";
import { AuthService } from "../src/auth/auth.service";
import type { PrismaService } from "../src/infrastructure/prisma.service";
import type { RedisService } from "../src/infrastructure/redis.service";

const prisma = new PrismaClient();
const usernamePrefix = `it_${randomBytes(6).toString("hex")}`;
const redisStub = {
  allowLoginAttempt: async () => true,
  clearLoginAttempts: async () => undefined,
} as unknown as RedisService;
const auth = new AuthService(prisma as unknown as PrismaService, redisStub);

before(async () => {
  await prisma.$connect();
});

after(async () => {
  await prisma.coreUser.deleteMany({ where: { usernameNormalized: { startsWith: usernamePrefix } } });
  await prisma.$disconnect();
});

test("concurrent invalid logins atomically trigger the account lock", async () => {
  const username = `${usernamePrefix}_lockout`;
  const user = await prisma.coreUser.create({
    data: {
      username,
      usernameNormalized: username,
      displayName: "Integration Test",
      passwordHash: await argon2.hash("correct-password"),
    },
  });

  const attempts = await Promise.allSettled(
    Array.from({ length: 5 }, () => auth.login(username, "incorrect-password", "integration-test")),
  );
  assert.equal(attempts.filter((result) => result.status === "rejected").length, 5);

  const updated = await prisma.coreUser.findUniqueOrThrow({ where: { id: user.id } });
  assert.ok(updated.failedLoginAttempts >= 5);
  assert.ok(updated.lockedUntil instanceof Date);
  await assert.rejects(() => auth.login(username, "correct-password", "integration-test"));
});

test("successful login resets expired lockout state and stores only a token hash", async () => {
  const username = `${usernamePrefix}_success`;
  const user = await prisma.coreUser.create({
    data: {
      username,
      usernameNormalized: username,
      displayName: "Integration Test",
      passwordHash: await argon2.hash("correct-password"),
      failedLoginAttempts: 4,
      lockedUntil: new Date(Date.now() - 60_000),
    },
  });

  const result = await auth.login(username, "correct-password", "integration-test");
  const updated = await prisma.coreUser.findUniqueOrThrow({ where: { id: user.id } });
  const session = await prisma.coreSession.findFirstOrThrow({ where: { userId: user.id } });

  assert.equal(updated.failedLoginAttempts, 0);
  assert.equal(updated.lockedUntil, null);
  assert.equal(session.tokenHash, createHash("sha256").update(result.token).digest("hex"));
  assert.notEqual(session.tokenHash, result.token);
});
