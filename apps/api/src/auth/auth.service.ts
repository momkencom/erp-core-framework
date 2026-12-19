import { createHash, randomBytes } from "node:crypto";
import { Injectable, UnauthorizedException } from "@nestjs/common";
import * as argon2 from "argon2";
import { PrismaService } from "../infrastructure/prisma.service";
import { RedisService } from "../infrastructure/redis.service";

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

function normalizeUsername(value: string): string {
  return value.normalize("NFKC").trim().toLocaleLowerCase("en-US");
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService, private readonly redis: RedisService) {}

  async login(username: string, password: string, clientKey: string, userAgent?: string) {
    const normalized = normalizeUsername(username);
    const allowed = await this.redis.allowLoginAttempt(clientKey, normalized);
    if (!allowed) throw new UnauthorizedException("Invalid username or password");

    const user = await this.prisma.coreUser.findUnique({ where: { usernameNormalized: normalized } });
    const now = new Date();
    if (!user) {
      await argon2.hash(password);
      throw new UnauthorizedException("Invalid username or password");
    }
    if (user.status !== "ACTIVE" || (user.lockedUntil && user.lockedUntil > now)) {
      throw new UnauthorizedException("Invalid username or password");
    }

    let valid = false;
    try {
      valid = await argon2.verify(user.passwordHash, password);
    } catch {
      valid = false;
    }
    if (!valid) {
      const attempts = user.failedLoginAttempts + 1;
      await this.prisma.coreUser.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: { increment: 1 },
          ...(attempts >= MAX_FAILED_ATTEMPTS ? { lockedUntil: new Date(now.getTime() + LOCK_DURATION_MS) } : {}),
        },
      });
      throw new UnauthorizedException("Invalid username or password");
    }

    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
    await this.prisma.$transaction([
      this.prisma.coreSession.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(token),
          expiresAt,
          userAgent: userAgent?.slice(0, 512),
        },
      }),
      this.prisma.coreUser.update({
        where: { id: user.id },
        data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: now },
      }),
    ]);
    await this.redis.clearLoginAttempts(clientKey, normalized);

    return { token, expiresAt, user: { id: user.id, username: user.username, displayName: user.displayName } };
  }

  async authenticate(token: string) {
    const session = await this.prisma.coreSession.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: { include: { memberships: { where: { status: "ACTIVE", tenant: { isActive: true } }, include: { tenant: true, defaultBranch: true } } } } },
    });
    const now = new Date();
    if (!session || session.revokedAt || session.expiresAt <= now || session.user.status !== "ACTIVE") {
      throw new UnauthorizedException("Authentication required");
    }
    return {
      sessionId: session.id,
      user: { id: session.user.id, username: session.user.username, displayName: session.user.displayName },
      memberships: session.user.memberships.map((membership) => ({
        id: membership.id,
        tenantId: membership.tenantId,
        tenantName: membership.tenant.name,
        defaultBranchId: membership.defaultBranchId,
        defaultBranchName: membership.defaultBranch?.name ?? null,
      })),
    };
  }

  async logout(token: string): Promise<void> {
    await this.prisma.coreSession.updateMany({
      where: { tokenHash: hashToken(token), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
