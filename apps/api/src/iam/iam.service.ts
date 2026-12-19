import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../infrastructure/prisma.service";

@Injectable()
export class IamService {
  constructor(private readonly prisma: PrismaService) {}

  async listUsers(tenantId: string) {
    return this.prisma.coreUser.findMany({
      where: { memberships: { some: { tenantId } } },
      select: {
        id: true,
        username: true,
        displayName: true,
        email: true,
        status: true,
        createdAt: true,
        memberships: {
          where: { tenantId },
          select: { id: true, status: true, defaultBranchId: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
  }

  async listMemberships(tenantId: string) {
    return this.prisma.coreMembership.findMany({
      where: { tenantId },
      select: {
        id: true,
        status: true,
        joinedAt: true,
        defaultBranchId: true,
        user: { select: { id: true, username: true, displayName: true, email: true, status: true } },
        defaultBranch: { select: { id: true, code: true, name: true, isActive: true } },
        allowedBranches: { select: { branch: { select: { id: true, code: true, name: true, isActive: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
  }

  async listBranches(tenantId: string) {
    return this.prisma.coreBranch.findMany({
      where: { tenantId, isActive: true },
      select: { id: true, code: true, name: true },
      orderBy: { code: "asc" },
    });
  }

  async listRoles(tenantId: string) {
    return this.prisma.coreRole.findMany({
      where: { tenantId, isActive: true },
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
        isSystem: true,
        permissions: { select: { permission: { select: { key: true, module: true, resource: true, action: true } } } },
      },
      orderBy: { code: "asc" },
    });
  }

  async listPermissions() {
    return this.prisma.corePermission.findMany({
      select: { key: true, module: true, resource: true, action: true, description: true },
      orderBy: [{ module: "asc" }, { resource: "asc" }, { action: "asc" }],
    });
  }

  async replaceMembershipBranches(tenantId: string, membershipId: string, branchIds: string[]) {
    return this.prisma.$transaction(async (tx) => {
      const membership = await tx.coreMembership.findFirst({
        where: { id: membershipId, tenantId },
        select: { id: true, defaultBranchId: true },
      });
      if (!membership) throw new NotFoundException("Membership not found");
      if (membership.defaultBranchId && !branchIds.includes(membership.defaultBranchId)) {
        throw new ForbiddenException("The default branch must remain explicitly assigned");
      }

      const branches = await tx.coreBranch.findMany({
        where: { tenantId, id: { in: branchIds }, isActive: true },
        select: { id: true },
      });
      if (branches.length !== branchIds.length) {
        throw new ForbiddenException("One or more branches are inactive or outside this tenant");
      }

      await tx.coreMembershipBranch.deleteMany({ where: { membershipId, tenantId } });
      if (branchIds.length) {
        await tx.coreMembershipBranch.createMany({
          data: branchIds.map((branchId) => ({ membershipId, branchId, tenantId })),
        });
      }
      return { membershipId, branchIds };
    });
  }

  async listSessions(userId: string) {
    return this.prisma.coreSession.findMany({
      where: { userId },
      select: { id: true, createdAt: true, lastSeenAt: true, expiresAt: true, revokedAt: true, userAgent: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
  }

  async revokeSession(userId: string, sessionId: string) {
    const result = await this.prisma.coreSession.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (result.count === 0) throw new NotFoundException("Active session not found");
    return { success: true };
  }
}
