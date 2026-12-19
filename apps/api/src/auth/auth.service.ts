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
      // Keep the threshold decision inside the same SQL UPDATE as the increment.
      // Concurrent failures therefore cannot all observe the same stale counter.
      await this.prisma.$executeRaw`
        UPDATE "CoreUser"
        SET
          "failedLoginAttempts" = "failedLoginAttempts" + 1,
          "lockedUntil" = CASE
            WHEN "failedLoginAttempts" + 1 >= ${MAX_FAILED_ATTEMPTS}
              THEN ${new Date(now.getTime() + LOCK_DURATION_MS)}
            ELSE "lockedUntil"
          END,
          "updatedAt" = ${now}
        WHERE "id" = ${user.id}
      `;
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

    const lastSeenCutoff = new Date(now.getTime() - 5 * 60 * 1000);
    await this.prisma.coreSession.updateMany({
      where: {
        id: session.id,
        revokedAt: null,
        expiresAt: { gt: now },
        OR: [{ lastSeenAt: null }, { lastSeenAt: { lt: lastSeenCutoff } }],
      },
      data: { lastSeenAt: now },
    });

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


  async resolveTenantContext(userId: string, tenantId: string, branchId?: string) {
    const membership = await this.prisma.coreMembership.findFirst({
      where: {
        userId,
        tenantId,
        status: "ACTIVE",
        tenant: { isActive: true },
      },
      include: { tenant: true },
    });
    if (!membership) throw new UnauthorizedException("Tenant membership or branch is not active");

    const effectiveBranchId = branchId ?? membership.defaultBranchId ?? undefined;
    if (effectiveBranchId) {
      const allowedBranch = await this.prisma.coreMembershipBranch.findFirst({
        where: { membershipId: membership.id, branchId: effectiveBranchId, tenantId, branch: { isActive: true } },
        select: { branch: { select: { id: true, name: true } } },
      });
      if (!allowedBranch) throw new UnauthorizedException("Tenant membership or branch is not active");
    }

    const [directAssignments, groupMemberships] = await Promise.all([
      this.prisma.coreMembershipRole.findMany({
        where: { membershipId: membership.id, tenantId, role: { isActive: true } },
        include: { role: { include: { permissions: { include: { permission: true } } } } },
      }),
      this.prisma.coreGroupMember.findMany({
        where: { membershipId: membership.id, tenantId, group: { isActive: true } },
        include: { group: { include: { roles: { where: { role: { isActive: true } }, include: { role: { include: { permissions: { include: { permission: true } } } } } } } } },
      }),
    ]);

    const roleMap = new Map<string, { id: string; code: string; name: string }>();
    const permissionKeys = new Set<string>();
    for (const assignment of directAssignments) {
      roleMap.set(assignment.role.id, { id: assignment.role.id, code: assignment.role.code, name: assignment.role.name });
      for (const item of assignment.role.permissions) permissionKeys.add(item.permission.key);
    }
    for (const groupMembership of groupMemberships) {
      for (const groupRole of groupMembership.group.roles) {
        roleMap.set(groupRole.role.id, { id: groupRole.role.id, code: groupRole.role.code, name: groupRole.role.name });
        for (const item of groupRole.role.permissions) permissionKeys.add(item.permission.key);
      }
    }

    return {
      membershipId: membership.id,
      tenant: { id: membership.tenant.id, slug: membership.tenant.slug, name: membership.tenant.name },
      branchId: effectiveBranchId ?? null,
      roles: [...roleMap.values()],
      permissions: [...permissionKeys].sort(),
    };
  }

  async logout(token: string): Promise<void> {
    await this.prisma.coreSession.updateMany({
      where: { tokenHash: hashToken(token), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
