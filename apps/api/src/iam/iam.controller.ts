import { Controller, Delete, Get, Param, Put, Body, Req, UseGuards } from "@nestjs/common";
import type { Request } from "express";
import { AuthContext } from "../auth/auth-context.types";
import { RequirePermissions } from "../auth/permissions.decorator";
import { PermissionsGuard } from "../auth/permissions.guard";
import { SessionAuthGuard } from "../auth/session-auth.guard";
import { TenantContextGuard } from "../auth/tenant-context.guard";
import { ReplaceMembershipBranchesDto } from "./dto/replace-membership-branches.dto";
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

  @Put("memberships/:membershipId/branches")
  @RequirePermissions("core.branches.assign")
  assignBranches(
    @Req() request: AuthenticatedRequest,
    @Param("membershipId") membershipId: string,
    @Body() body: ReplaceMembershipBranchesDto,
  ) {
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
    if (!tenantId) throw new Error("Validated tenant context is missing");
    return tenantId;
  }
}
