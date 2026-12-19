import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Req, UnauthorizedException, UseGuards } from "@nestjs/common";
import type { Request } from "express";
import { AuthContext } from "../auth/auth-context.types";
import { RequirePermissions } from "../auth/permissions.decorator";
import { PermissionsGuard } from "../auth/permissions.guard";
import { SessionAuthGuard } from "../auth/session-auth.guard";
import { TenantContextGuard } from "../auth/tenant-context.guard";
import { CreateGroupDto, CreateRoleDto, UpdateGroupDto, UpdateRoleDto } from "./dto/group-role.dto";
import { ReplaceIdsDto } from "./dto/replace-ids.dto";
import { ReplaceMembershipBranchesDto } from "./dto/replace-membership-branches.dto";
import { ReplaceRolePermissionsDto } from "./dto/replace-role-permissions.dto";
import { IamService } from "./iam.service";

type AuthenticatedRequest = Request & { authContext?: AuthContext };

@Controller("iam")
@UseGuards(SessionAuthGuard, TenantContextGuard, PermissionsGuard)
export class IamController {
  constructor(private readonly iam: IamService) {}

  @Get("users")
  @RequirePermissions("core.users.read")
  users(@Req() request: AuthenticatedRequest) {
    return this.iam.listUsers(this.tenantId(request));
  }

  @Get("memberships")
  @RequirePermissions("core.memberships.read")
  memberships(@Req() request: AuthenticatedRequest) {
    return this.iam.listMemberships(this.tenantId(request));
  }

  @Get("branches")
  @RequirePermissions("core.branches.read")
  branches(@Req() request: AuthenticatedRequest) {
    return this.iam.listBranches(this.tenantId(request));
  }

  @Get("roles")
  @RequirePermissions("core.roles.read")
  roles(@Req() request: AuthenticatedRequest) {
    return this.iam.listRoles(this.tenantId(request));
  }

  @Get("permissions")
  @RequirePermissions("core.permissions.read")
  permissions() {
    return this.iam.listPermissions();
  }

  @Get("groups")
  @RequirePermissions("core.groups.read")
  groups(@Req() request: AuthenticatedRequest) {
    return this.iam.listGroups(this.tenantId(request));
  }

  @Post("groups")
  @RequirePermissions("core.groups.manage")
  createGroup(@Req() request: AuthenticatedRequest, @Body() body: CreateGroupDto) {
    return this.iam.createGroup(this.tenantId(request), body);
  }

  @Patch("groups/:groupId")
  @RequirePermissions("core.groups.manage")
  updateGroup(@Req() request: AuthenticatedRequest, @Param("groupId") groupId: string, @Body() body: UpdateGroupDto) {
    return this.iam.updateGroup(this.tenantId(request), groupId, body);
  }

  @Put("groups/:groupId/members")
  @RequirePermissions("core.groups.manage")
  replaceGroupMembers(@Req() request: AuthenticatedRequest, @Param("groupId") groupId: string, @Body() body: ReplaceIdsDto) {
    return this.iam.replaceGroupMembers(this.tenantId(request), groupId, body.ids, this.permissionKeys(request));
  }

  @Put("groups/:groupId/roles")
  @RequirePermissions("core.groups.manage")
  replaceGroupRoles(@Req() request: AuthenticatedRequest, @Param("groupId") groupId: string, @Body() body: ReplaceIdsDto) {
    return this.iam.replaceGroupRoles(this.tenantId(request), groupId, body.ids, this.permissionKeys(request));
  }

  @Post("roles")
  @RequirePermissions("core.roles.manage")
  createRole(@Req() request: AuthenticatedRequest, @Body() body: CreateRoleDto) {
    return this.iam.createRole(this.tenantId(request), body);
  }

  @Patch("roles/:roleId")
  @RequirePermissions("core.roles.manage")
  updateRole(@Req() request: AuthenticatedRequest, @Param("roleId") roleId: string, @Body() body: UpdateRoleDto) {
    return this.iam.updateRole(this.tenantId(request), roleId, body);
  }

  @Put("roles/:roleId/permissions")
  @RequirePermissions("core.roles.manage")
  replaceRolePermissions(@Req() request: AuthenticatedRequest, @Param("roleId") roleId: string, @Body() body: ReplaceRolePermissionsDto) {
    return this.iam.replaceRolePermissions(this.tenantId(request), roleId, body.permissionKeys, this.permissionKeys(request));
  }

  @Put("memberships/:membershipId/roles")
  @RequirePermissions("core.roles.manage")
  replaceMembershipRoles(@Req() request: AuthenticatedRequest, @Param("membershipId") membershipId: string, @Body() body: ReplaceIdsDto) {
    return this.iam.replaceMembershipRoles(this.tenantId(request), membershipId, body.ids, this.permissionKeys(request));
  }

  @Put("memberships/:membershipId/branches")
  @RequirePermissions("core.branches.assign")
  assignBranches(@Req() request: AuthenticatedRequest, @Param("membershipId") membershipId: string, @Body() body: ReplaceMembershipBranchesDto) {
    return this.iam.replaceMembershipBranches(this.tenantId(request), membershipId, body.branchIds);
  }

  @Get("sessions")
  @RequirePermissions("core.sessions.read")
  sessions(@Req() request: AuthenticatedRequest) {
    return this.iam.listSessions(request.authContext!.user.id);
  }

  @Delete("sessions/:sessionId")
  @RequirePermissions("core.sessions.revoke")
  revokeSession(@Req() request: AuthenticatedRequest, @Param("sessionId") sessionId: string) {
    return this.iam.revokeSession(request.authContext!.user.id, sessionId);
  }

  private tenantId(request: AuthenticatedRequest): string {
    const tenantId = request.authContext?.tenantContext?.tenant.id;
    if (!tenantId) throw new UnauthorizedException("Validated tenant context is missing");
    return tenantId;
  }

  private permissionKeys(request: AuthenticatedRequest): string[] {
    return request.authContext?.tenantContext?.permissions ?? [];
  }
}
