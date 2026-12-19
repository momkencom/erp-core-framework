import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type {
  ConfigurationContext,
  ConfigurationRecord,
  ConfigurationStore,
  JsonValue,
} from "@momken/configuration";
import { PrismaService } from "../infrastructure/prisma.service";

@Injectable()
export class PrismaConfigurationStore implements ConfigurationStore {
  constructor(private readonly prisma: PrismaService) {}

  async findCandidates(keys: readonly string[], context: ConfigurationContext): Promise<readonly ConfigurationRecord[]> {
    const scopes: Prisma.CoreConfigurationWhereInput[] = [
      { scopeType: "SYSTEM", scopeId: "", module: "" },
    ];
    if (context.module) scopes.push({ scopeType: "MODULE", scopeId: context.module, module: context.module });
    if (context.tenantId) scopes.push({ scopeType: "TENANT", scopeId: context.tenantId, module: "" });
    if (context.companyId) scopes.push({ scopeType: "COMPANY", scopeId: context.companyId, module: "" });
    if (context.branchId) scopes.push({ scopeType: "BRANCH", scopeId: context.branchId, module: "" });
    if (context.userId) scopes.push({ scopeType: "USER", scopeId: context.userId, module: "" });

    const rows = await this.prisma.coreConfiguration.findMany({
      where: { key: { in: [...keys] }, isActive: true, OR: scopes },
      select: {
        key: true,
        scopeType: true,
        scopeId: true,
        module: true,
        value: true,
        secretRef: true,
        isSecret: true,
        updatedAt: true,
      },
    });
    return rows.map((row) => ({ ...row, value: row.value as JsonValue | null }));
  }
}
