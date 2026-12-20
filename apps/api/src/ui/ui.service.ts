import { createHash } from "node:crypto";
import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { CoreUIDocumentStatus, CoreUIDocumentScope, CoreNavigationScope, CoreUIThemeScope, CoreUserDirection, Prisma } from "@prisma/client";
import { createCoreUIComponentRegistry } from "@momken/ui-contracts";
import { validateUIDocument, UIValidationError } from "@momken/ui-platform";
import { MetadataService } from "../metadata/metadata.service";
import { PrismaService } from "../infrastructure/prisma.service";

const MODULE_KEY = /^[a-z][a-z0-9_]*$/;
const registry = createCoreUIComponentRegistry();

@Injectable()
export class UiService {
  constructor(private readonly prisma: PrismaService, private readonly metadata: MetadataService) {}

  async listDocuments(tenantId: string, module?: string) {
    return this.prisma.coreUIDocument.findMany({
      where: { scopeType: CoreUIDocumentScope.TENANT, scopeId: tenantId, ...(module ? { module } : {}) },
      select: { id: true, module: true, documentKey: true, version: true, status: true, checksum: true, createdBy: true, publishedAt: true, createdAt: true, updatedAt: true },
      orderBy: [{ module: "asc" }, { documentKey: "asc" }, { version: "desc" }],
      take: 250,
    });
  }

  async getDocument(tenantId: string, documentId: string) {
    const document = await this.prisma.coreUIDocument.findFirst({
      where: { id: documentId, scopeType: CoreUIDocumentScope.TENANT, scopeId: tenantId },
    });
    if (!document) throw new NotFoundException("UI document not found");
    return document;
  }

  async getPublished(tenantId: string, module: string, documentKey: string) {
    const document = await this.prisma.coreUIDocument.findFirst({
      where: { scopeType: CoreUIDocumentScope.TENANT, scopeId: tenantId, module, documentKey, status: CoreUIDocumentStatus.PUBLISHED },
      orderBy: { version: "desc" },
    });
    if (!document) throw new NotFoundException("Published UI document not found");
    return document;
  }

  async createDraft(tenantId: string, userId: string, input: { module: string; documentKey: string; definition: unknown }) {
    this.assertIdentity(input.module, input.documentKey);
    this.assertDefinitionIdentity(input.definition, input.module, input.documentKey);
    const latest = await this.prisma.coreUIDocument.findFirst({
      where: { scopeType: CoreUIDocumentScope.TENANT, scopeId: tenantId, module: input.module, documentKey: input.documentKey },
      orderBy: { version: "desc" },
      select: { version: true, status: true },
    });
    if (latest?.status === CoreUIDocumentStatus.DRAFT || latest?.status === CoreUIDocumentStatus.VALIDATED) {
      throw new ConflictException("A draft already exists; update that draft instead");
    }
    const definition = this.validateDefinition(input.definition);
    return this.prisma.coreUIDocument.create({
      data: {
        scopeType: CoreUIDocumentScope.TENANT,
        scopeId: tenantId,
        module: input.module,
        documentKey: input.documentKey,
        version: (latest?.version ?? 0) + 1,
        status: CoreUIDocumentStatus.DRAFT,
        definition: definition as unknown as Prisma.InputJsonValue,
        checksum: this.checksum(definition),
        createdBy: userId,
      },
    });
  }

  async updateDraft(tenantId: string, documentId: string, input: unknown) {
    const document = await this.getDocument(tenantId, documentId);
    if (document.status !== CoreUIDocumentStatus.DRAFT) throw new ConflictException("Only draft documents can be edited");
    this.assertDefinitionIdentity(input, document.module, document.documentKey);
    const definition = this.validateDefinition(input);
    return this.prisma.coreUIDocument.update({
      where: { id: document.id },
      data: { definition: definition as unknown as Prisma.InputJsonValue, checksum: this.checksum(definition) },
    });
  }

  async validateDraft(tenantId: string, documentId: string) {
    const document = await this.getDocument(tenantId, documentId);
    if (document.status !== CoreUIDocumentStatus.DRAFT) throw new ConflictException("Only draft documents can be validated");
    this.assertDefinitionIdentity(document.definition, document.module, document.documentKey);
    const definition = this.validateDefinition(document.definition);
    return this.prisma.coreUIDocument.update({
      where: { id: document.id },
      data: { status: CoreUIDocumentStatus.VALIDATED, checksum: this.checksum(definition) },
    });
  }

  async publish(tenantId: string, documentId: string) {
    const document = await this.getDocument(tenantId, documentId);
    if (document.status !== CoreUIDocumentStatus.VALIDATED) throw new ConflictException("Document must pass validation before publishing");
    this.validateDefinition(document.definition);
    return this.prisma.$transaction(async (tx) => {
      await tx.coreUIDocument.updateMany({
        where: {
          scopeType: CoreUIDocumentScope.TENANT,
          scopeId: tenantId,
          module: document.module,
          documentKey: document.documentKey,
          status: CoreUIDocumentStatus.PUBLISHED,
        },
        data: { status: CoreUIDocumentStatus.ARCHIVED },
      });
      return tx.coreUIDocument.update({
        where: { id: document.id },
        data: { status: CoreUIDocumentStatus.PUBLISHED, publishedAt: new Date() },
      });
    });
  }

  async rollback(tenantId: string, userId: string, documentId: string, version: number) {
    if (!Number.isInteger(version) || version < 1) throw new BadRequestException("A positive source version is required");
    const current = await this.getDocument(tenantId, documentId);
    const source = await this.prisma.coreUIDocument.findFirst({
      where: {
        scopeType: CoreUIDocumentScope.TENANT,
        scopeId: tenantId,
        module: current.module,
        documentKey: current.documentKey,
        version,
        status: { in: [CoreUIDocumentStatus.PUBLISHED, CoreUIDocumentStatus.ARCHIVED] },
      },
    });
    if (!source) throw new NotFoundException("Rollback source version not found");
    const latest = await this.prisma.coreUIDocument.findFirst({
      where: { scopeType: CoreUIDocumentScope.TENANT, scopeId: tenantId, module: current.module, documentKey: current.documentKey },
      orderBy: { version: "desc" },
      select: { version: true },
    });
    return this.prisma.coreUIDocument.create({
      data: {
        scopeType: CoreUIDocumentScope.TENANT,
        scopeId: tenantId,
        module: current.module,
        documentKey: current.documentKey,
        version: (latest?.version ?? 0) + 1,
        status: CoreUIDocumentStatus.DRAFT,
        definition: source.definition as unknown as Prisma.InputJsonValue,
        checksum: source.checksum,
        createdBy: userId,
      },
    });
  }


  async listNavigation(tenantId: string, module: string, permissions: string[]) {
    const rows = await this.prisma.coreNavigationItem.findMany({
      where: { scopeType: CoreNavigationScope.TENANT, scopeId: tenantId, module, isActive: true },
      orderBy: [{ sortOrder: "asc" }, { key: "asc" }],
    });
    const granted = new Set(permissions);
    const visible = rows.filter((item) => item.requiredPermissions.every((permission) => granted.has(permission)));
    const visibleIds = new Set(visible.map((item) => item.id));
    return visible.filter((item) => item.parentId === null || visibleIds.has(item.parentId));
  }

  async listNavigationForAdmin(tenantId: string, module: string) {
    return this.prisma.coreNavigationItem.findMany({
      where: { scopeType: CoreNavigationScope.TENANT, scopeId: tenantId, module },
      orderBy: [{ sortOrder: "asc" }, { key: "asc" }],
    });
  }

  async replaceNavigationTree(tenantId: string, module: string, items: Array<{
    key: string; parentKey?: string | null; label: unknown; icon?: string | null; route?: string | null;
    sortOrder?: number; requiredPermissions?: string[]; isActive?: boolean;
  }>) {
    if (!MODULE_KEY.test(module) || !Array.isArray(items) || items.length > 250) throw new BadRequestException("Invalid navigation module or item count");
    const byKey = new Map<string, typeof items[number]>();
    for (const item of items) {
      if (!MODULE_KEY.test(item.key) || byKey.has(item.key)) throw new BadRequestException("Navigation keys must be unique lowercase identifiers");
      if (!(typeof item.label === "string" || (item.label && typeof item.label === "object" && !Array.isArray(item.label)))) throw new BadRequestException("Navigation labels must be text or localized text maps");
      if (item.route != null && (typeof item.route !== "string" || !/^\/(?:[A-Za-z0-9_-]+\/?)*$/.test(item.route))) throw new BadRequestException("Navigation route is invalid");
      if (item.icon != null && !/^[a-z][a-z0-9-]{0,39}$/.test(item.icon)) throw new BadRequestException("Navigation icon is invalid");
      if (item.requiredPermissions && (!Array.isArray(item.requiredPermissions) || item.requiredPermissions.some((key) => typeof key !== "string" || !/^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)+$/.test(key)))) throw new BadRequestException("Navigation permissions are invalid");
      byKey.set(item.key, item);
    }
    for (const item of items) if (item.parentKey && !byKey.has(item.parentKey)) throw new BadRequestException("Navigation parent does not exist in this tree");
    const visiting = new Set<string>();
    const visited = new Set<string>();
    const visit = (key: string) => {
      if (visiting.has(key)) throw new BadRequestException("Navigation tree cannot contain cycles");
      if (visited.has(key)) return;
      visiting.add(key);
      const parent = byKey.get(key)?.parentKey;
      if (parent) visit(parent);
      visiting.delete(key);
      visited.add(key);
    };
    for (const key of byKey.keys()) visit(key);

    const permissionKeys = [...new Set(items.flatMap((item) => item.requiredPermissions ?? []))];
    const known = await this.prisma.corePermission.findMany({ where: { key: { in: permissionKeys } }, select: { key: true } });
    if (known.length !== permissionKeys.length) throw new BadRequestException("Navigation contains an unknown permission");
    return this.prisma.$transaction(async (tx) => {
      await tx.coreNavigationItem.deleteMany({ where: { scopeType: CoreNavigationScope.TENANT, scopeId: tenantId, module } });
      const ids = new Map<string, string>();
      const pending = [...items];
      while (pending.length) {
        const index = pending.findIndex((item) => !item.parentKey || ids.has(item.parentKey));
        if (index < 0) throw new BadRequestException("Navigation tree could not be ordered");
        const [item] = pending.splice(index, 1);
        const created = await tx.coreNavigationItem.create({
          data: {
            scopeType: CoreNavigationScope.TENANT, scopeId: tenantId, module, key: item.key,
            parentId: item.parentKey ? ids.get(item.parentKey) : null,
            label: item.label as Prisma.InputJsonValue, icon: item.icon ?? null, route: item.route ?? null,
            sortOrder: item.sortOrder ?? 0, requiredPermissions: item.requiredPermissions ?? [], isActive: item.isActive ?? true,
          },
        });
        ids.set(item.key, created.id);
      }
      return tx.coreNavigationItem.findMany({
        where: { scopeType: CoreNavigationScope.TENANT, scopeId: tenantId, module },
        orderBy: [{ sortOrder: "asc" }, { key: "asc" }],
      });
    });
  }

  async listThemes(tenantId: string) {
    return this.prisma.coreUITheme.findMany({
      where: { OR: [
        { scopeType: CoreUIThemeScope.SYSTEM, scopeId: "" },
        { scopeType: CoreUIThemeScope.TENANT, scopeId: tenantId },
      ], isActive: true },
      orderBy: [{ scopeType: "asc" }, { key: "asc" }],
    });
  }

  async upsertTheme(tenantId: string, key: string, tokens: unknown) {
    if (!MODULE_KEY.test(key) || !tokens || typeof tokens !== "object" || Array.isArray(tokens)) throw new BadRequestException("Theme key and tokens are invalid");
    const entries = Object.entries(tokens as Record<string, unknown>);
    if (entries.length === 0 || entries.length > 100) throw new BadRequestException("A theme must contain between 1 and 100 tokens");
    for (const [name, value] of entries) {
      if (!/^[a-z][a-z0-9-]{0,63}$/.test(name) || typeof value !== "string" || value.length > 120 ||
          /url\s*\(|expression\s*\(|javascript:|[;{}<>]/i.test(value)) {
        throw new BadRequestException("Theme tokens must be safe, bounded string values");
      }
    }
    const json = tokens as Prisma.InputJsonValue;
    return this.prisma.coreUITheme.upsert({
      where: { scopeType_scopeId_key: { scopeType: CoreUIThemeScope.TENANT, scopeId: tenantId, key } },
      create: { scopeType: CoreUIThemeScope.TENANT, scopeId: tenantId, key, tokens: json },
      update: { tokens: json, version: { increment: 1 }, isActive: true },
    });
  }

  async getPreferences(tenantId: string, userId: string) {
    return this.prisma.coreUserPreference.findUnique({ where: { userId_tenantId: { userId, tenantId } } });
  }

  async upsertPreferences(tenantId: string, userId: string, input: {
    locale?: string; themeKey?: string | null; direction?: "AUTO" | "LTR" | "RTL"; density?: string;
  }) {
    if (input.locale !== undefined && !/^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(input.locale)) throw new BadRequestException("Locale is invalid");
    if (input.direction !== undefined && !Object.values(CoreUserDirection).includes(input.direction)) throw new BadRequestException("Direction is invalid");
    if (input.density !== undefined && !["compact", "comfortable", "spacious"].includes(input.density)) throw new BadRequestException("Density is invalid");
    if (input.themeKey) {
      const theme = await this.prisma.coreUITheme.findFirst({
        where: { key: input.themeKey, isActive: true, OR: [
          { scopeType: CoreUIThemeScope.SYSTEM, scopeId: "" },
          { scopeType: CoreUIThemeScope.TENANT, scopeId: tenantId },
        ] },
        select: { id: true },
      });
      if (!theme) throw new BadRequestException("Selected theme is not available in this tenant");
    }
    return this.prisma.coreUserPreference.upsert({
      where: { userId_tenantId: { userId, tenantId } },
      create: { tenantId, userId, locale: input.locale ?? "en", themeKey: input.themeKey ?? null, direction: input.direction ?? CoreUserDirection.AUTO, density: input.density ?? "comfortable" },
      update: {
        ...(input.locale !== undefined ? { locale: input.locale } : {}),
        ...(input.themeKey !== undefined ? { themeKey: input.themeKey } : {}),
        ...(input.direction !== undefined ? { direction: input.direction } : {}),
        ...(input.density !== undefined ? { density: input.density } : {}),
      },
    });
  }

  private validateDefinition(input: unknown) {
    try {
      validateUIDocument(input, registry, this.metadata.registry);
      return input;
    } catch (error) {
      if (error instanceof UIValidationError) throw new BadRequestException({ code: error.code, path: error.path, message: error.message });
      throw error;
    }
  }

  private assertIdentity(module: string, documentKey: string) {
    if (!MODULE_KEY.test(module) || !MODULE_KEY.test(documentKey)) throw new BadRequestException("Module and document key must be lowercase identifiers");
  }

  private assertDefinitionIdentity(input: unknown, module: string, documentKey: string) {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new BadRequestException("Document definition must be an object");
    const definition = input as Record<string, unknown>;
    if (definition.module !== module || definition.key !== documentKey) throw new BadRequestException("Document definition identity must match its persistence identity");
  }

  private checksum(value: unknown) {
    return createHash("sha256").update(JSON.stringify(value)).digest("hex");
  }
}
