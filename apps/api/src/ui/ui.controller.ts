import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, Req, UnauthorizedException, UseGuards } from "@nestjs/common";
import type { Request } from "express";
import type { AuthContext } from "../auth/auth-context.types";
import { RequirePermissions } from "../auth/permissions.decorator";
import { PermissionsGuard } from "../auth/permissions.guard";
import { SessionAuthGuard } from "../auth/session-auth.guard";
import { TenantContextGuard } from "../auth/tenant-context.guard";
import { UiService } from "./ui.service";

type AuthenticatedRequest = Request & { authContext?: AuthContext };

@Controller("ui")
@UseGuards(SessionAuthGuard, TenantContextGuard, PermissionsGuard)
export class UiController {
  constructor(private readonly ui: UiService) {}

  @Get("documents")
  @RequirePermissions("ui.documents.read")
  listDocuments(@Req() request: AuthenticatedRequest, @Query("module") module?: string) {
    return this.ui.listDocuments(this.tenantId(request), module);
  }

  @Get("documents/:documentId")
  @RequirePermissions("ui.documents.read")
  getDocument(@Req() request: AuthenticatedRequest, @Param("documentId") documentId: string) {
    return this.ui.getDocument(this.tenantId(request), documentId);
  }

  @Get("published/:module/:documentKey")
  @RequirePermissions("ui.documents.read")
  getPublished(@Req() request: AuthenticatedRequest, @Param("module") module: string, @Param("documentKey") documentKey: string) {
    return this.ui.getPublished(this.tenantId(request), module, documentKey);
  }

  @Post("documents")
  @RequirePermissions("ui.documents.manage")
  createDraft(@Req() request: AuthenticatedRequest, @Body() body: { module: string; documentKey: string; definition: unknown }) {
    return this.ui.createDraft(this.tenantId(request), this.userId(request), body);
  }

  @Patch("documents/:documentId")
  @RequirePermissions("ui.documents.manage")
  updateDraft(@Req() request: AuthenticatedRequest, @Param("documentId") documentId: string, @Body() body: { definition: unknown }) {
    return this.ui.updateDraft(this.tenantId(request), documentId, body.definition);
  }

  @Post("documents/:documentId/validate")
  @RequirePermissions("ui.documents.manage")
  validate(@Req() request: AuthenticatedRequest, @Param("documentId") documentId: string) {
    return this.ui.validateDraft(this.tenantId(request), documentId);
  }

  @Post("documents/:documentId/publish")
  @RequirePermissions("ui.documents.manage")
  publish(@Req() request: AuthenticatedRequest, @Param("documentId") documentId: string) {
    return this.ui.publish(this.tenantId(request), documentId);
  }

  @Post("documents/:documentId/rollback")
  @RequirePermissions("ui.documents.manage")
  rollback(@Req() request: AuthenticatedRequest, @Param("documentId") documentId: string, @Body() body: { version: number }) {
    return this.ui.rollback(this.tenantId(request), this.userId(request), documentId, body.version);
  }

  private tenantId(request: AuthenticatedRequest): string {
    const id = request.authContext?.tenantContext?.tenant.id;
    if (!id) throw new UnauthorizedException("Validated tenant context is missing");
    return id;
  }

  private userId(request: AuthenticatedRequest): string {
    const id = request.authContext?.user.id;
    if (!id) throw new UnauthorizedException("Authenticated user is missing");
    return id;
  }
}
