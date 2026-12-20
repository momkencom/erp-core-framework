import { createHash } from "node:crypto";
import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { CoreUIDocumentStatus, CoreUIDocumentScope, Prisma } from "@prisma/client";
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
        definition: definition as Prisma.InputJsonValue,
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
      data: { definition: definition as object, checksum: this.checksum(definition) },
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
        definition: source.definition as Prisma.InputJsonValue,
        checksum: source.checksum,
        createdBy: userId,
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
