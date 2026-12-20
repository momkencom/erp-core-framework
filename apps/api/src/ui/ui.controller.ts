import { Body, Controller, Get, Param, Patch, Post, Put, Query, Req, UnauthorizedException, UseGuards } from "@nestjs/common";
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


  @Get("navigation")
  @RequirePermissions("ui.navigation.read")
  listNavigation(@Req() request: AuthenticatedRequest, @Query("module") module: string) {
    return this.ui.listNavigation(this.tenantId(request), module, request.authContext?.tenantContext?.permissions ?? []);
  }

  @Get("navigation/admin")
  @RequirePermissions("ui.navigation.manage")
  listNavigationForAdmin(@Req() request: AuthenticatedRequest, @Query("module") module: string) {
    return this.ui.listNavigationForAdmin(this.tenantId(request), module);
  }

  @Put("navigation")
  @RequirePermissions("ui.navigation.manage")
  replaceNavigation(@Req() request: AuthenticatedRequest, @Body() body: { module: string; items: Array<{
    key: string; parentKey?: string | null; label: unknown; icon?: string | null; route?: string | null;
    sortOrder?: number; requiredPermissions?: string[]; isActive?: boolean;
  }> }) {
    return this.ui.replaceNavigationTree(this.tenantId(request), body.module, body.items);
  }

  @Get("themes")
  @RequirePermissions("ui.themes.read")
  listThemes(@Req() request: AuthenticatedRequest) {
    return this.ui.listThemes(this.tenantId(request));
  }

  @Post("themes/:key")
  @RequirePermissions("ui.themes.manage")
  upsertTheme(@Req() request: AuthenticatedRequest, @Param("key") key: string, @Body() body: { tokens: unknown }) {
    return this.ui.upsertTheme(this.tenantId(request), key, body.tokens);
  }

  @Get("preferences")
  @RequirePermissions("ui.preferences.read")
  getPreferences(@Req() request: AuthenticatedRequest) {
    return this.ui.getPreferences(this.tenantId(request), this.userId(request));
  }

  @Patch("preferences")
  @RequirePermissions("ui.preferences.manage")
  updatePreferences(@Req() request: AuthenticatedRequest, @Body() body: {
    locale?: string; themeKey?: string | null; direction?: "AUTO" | "LTR" | "RTL"; density?: string;
  }) {
    return this.ui.upsertPreferences(this.tenantId(request), this.userId(request), body);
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
