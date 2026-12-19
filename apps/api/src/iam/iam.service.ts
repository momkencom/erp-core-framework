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

  async listGroups(tenantId: string) {
    return this.prisma.coreGroup.findMany({
      where: { tenantId },
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
        isActive: true,
        _count: { select: { members: true, roles: true } },
      },
      orderBy: { code: "asc" },
    });
  }

  async createGroup(tenantId: string, input: { code: string; name: string; description?: string }) {
    return this.prisma.coreGroup.create({
      data: { tenantId, code: input.code.trim(), name: input.name.trim(), description: input.description?.trim() || null },
      select: { id: true, code: true, name: true, description: true, isActive: true },
    });
  }

  async updateGroup(tenantId: string, groupId: string, input: { name?: string; description?: string; isActive?: boolean }) {
    const result = await this.prisma.coreGroup.updateMany({
      where: { id: groupId, tenantId },
      data: { ...(input.name !== undefined ? { name: input.name.trim() } : {}), ...(input.description !== undefined ? { description: input.description.trim() || null } : {}), ...(input.isActive !== undefined ? { isActive: input.isActive } : {}) },
    });
    if (result.count === 0) throw new NotFoundException("Group not found");
    return this.prisma.coreGroup.findFirst({ where: { id: groupId, tenantId }, select: { id: true, code: true, name: true, description: true, isActive: true } });
  }

  async replaceGroupMembers(tenantId: string, groupId: string, membershipIds: string[], callerPermissions: string[]) {
    return this.prisma.$transaction(async (tx) => {
      const group = await tx.coreGroup.findFirst({
        where: { id: groupId, tenantId, isActive: true },
        select: {
          id: true,
          roles: {
            select: {
              role: {
                select: {
                  permissions: {
                    select: { permission: { select: { key: true } } },
                  },
                },
              },
            },
          },
        },
      });
      if (!group) throw new NotFoundException("Active group not found");
      const grantable = new Set(callerPermissions);
      for (const groupRole of group.roles) for (const item of groupRole.role.permissions) {
        if (!grantable.has(item.permission.key)) throw new ForbiddenException("You cannot add members to a group with permissions you do not hold");
      }
      const memberships = await tx.coreMembership.findMany({
        where: { id: { in: membershipIds }, tenantId, status: "ACTIVE" },
        select: { id: true },
      });
      if (memberships.length !== membershipIds.length) throw new ForbiddenException("One or more memberships are inactive or outside this tenant");
      await tx.coreGroupMember.deleteMany({ where: { groupId, tenantId } });
      if (membershipIds.length) await tx.coreGroupMember.createMany({ data: membershipIds.map((membershipId) => ({ groupId, membershipId, tenantId })) });
      return { groupId, membershipIds };
    });
  }

  async createRole(tenantId: string, input: { code: string; name: string; description?: string }) {
    return this.prisma.coreRole.create({
      data: { tenantId, code: input.code.trim(), name: input.name.trim(), description: input.description?.trim() || null },
      select: { id: true, code: true, name: true, description: true, isSystem: true, isActive: true },
    });
  }

  async updateRole(tenantId: string, roleId: string, input: { name?: string; description?: string; isActive?: boolean }) {
    const role = await this.prisma.coreRole.findFirst({ where: { id: roleId, tenantId }, select: { id: true, isSystem: true } });
    if (!role) throw new NotFoundException("Role not found");
    if (role.isSystem) throw new ForbiddenException("System roles cannot be changed through tenant administration");
    await this.prisma.coreRole.update({
      where: { id: role.id },
      data: { ...(input.name !== undefined ? { name: input.name.trim() } : {}), ...(input.description !== undefined ? { description: input.description.trim() || null } : {}), ...(input.isActive !== undefined ? { isActive: input.isActive } : {}) },
    });
    return this.prisma.coreRole.findUnique({ where: { id: role.id }, select: { id: true, code: true, name: true, description: true, isSystem: true, isActive: true } });
  }

  async replaceRolePermissions(tenantId: string, roleId: string, permissionKeys: string[], callerPermissions: string[]) {
    return this.prisma.$transaction(async (tx) => {
      const role = await tx.coreRole.findFirst({ where: { id: roleId, tenantId }, select: { id: true, isSystem: true } });
      if (!role) throw new NotFoundException("Role not found");
      if (role.isSystem) throw new ForbiddenException("System roles cannot be changed through tenant administration");
      const grantable = new Set(callerPermissions);
      if (permissionKeys.some((key) => !grantable.has(key))) throw new ForbiddenException("You cannot grant permissions you do not hold");
      const permissions = await tx.corePermission.findMany({ where: { key: { in: permissionKeys } }, select: { id: true, key: true } });
      if (permissions.length !== permissionKeys.length) throw new ForbiddenException("Unknown permission key");
      await tx.coreRolePermission.deleteMany({ where: { roleId } });
      if (permissions.length) await tx.coreRolePermission.createMany({ data: permissions.map((permission) => ({ roleId, permissionId: permission.id })) });
      return { roleId, permissionKeys: permissions.map((permission) => permission.key).sort() };
    });
  }

  async replaceMembershipRoles(tenantId: string, membershipId: string, roleIds: string[], callerPermissions: string[]) {
    return this.prisma.$transaction(async (tx) => {
      const membership = await tx.coreMembership.findFirst({ where: { id: membershipId, tenantId, status: "ACTIVE" }, select: { id: true } });
      if (!membership) throw new NotFoundException("Active membership not found");
      const roles = await tx.coreRole.findMany({
        where: { id: { in: roleIds }, tenantId, isActive: true },
        select: { id: true, permissions: { select: { permission: { select: { key: true } } } } },
      });
      if (roles.length !== roleIds.length) throw new ForbiddenException("One or more roles are inactive or outside this tenant");
      const grantable = new Set(callerPermissions);
      for (const role of roles) for (const item of role.permissions) {
        if (!grantable.has(item.permission.key)) throw new ForbiddenException("You cannot assign a role with permissions you do not hold");
      }
      await tx.coreMembershipRole.deleteMany({ where: { membershipId, tenantId } });
      if (roleIds.length) await tx.coreMembershipRole.createMany({ data: roleIds.map((roleId) => ({ membershipId, roleId, tenantId })) });
      return { membershipId, roleIds };
    });
  }

  async replaceGroupRoles(tenantId: string, groupId: string, roleIds: string[], callerPermissions: string[]) {
    return this.prisma.$transaction(async (tx) => {
      const group = await tx.coreGroup.findFirst({ where: { id: groupId, tenantId, isActive: true }, select: { id: true } });
      if (!group) throw new NotFoundException("Active group not found");
      const roles = await tx.coreRole.findMany({
        where: { id: { in: roleIds }, tenantId, isActive: true },
        select: { id: true, permissions: { select: { permission: { select: { key: true } } } } },
      });
      if (roles.length !== roleIds.length) throw new ForbiddenException("One or more roles are inactive or outside this tenant");
      const grantable = new Set(callerPermissions);
      for (const role of roles) for (const item of role.permissions) {
        if (!grantable.has(item.permission.key)) throw new ForbiddenException("You cannot assign a role with permissions you do not hold");
      }
      await tx.coreGroupRole.deleteMany({ where: { groupId, tenantId } });
      if (roleIds.length) await tx.coreGroupRole.createMany({ data: roleIds.map((roleId) => ({ groupId, roleId, tenantId })) });
      return { groupId, roleIds };
    });
  }
}
