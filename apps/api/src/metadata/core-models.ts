import { ModelRegistry, type ModelDefinition } from "@momken/metadata";

const coreModels: readonly ModelDefinition[] = [
  {
    name: "core.tenant",
    module: "core",
    tableName: "CoreTenant",
    tenantScoped: false,
    fields: [
      { name: "id", type: "string", required: true, nullable: false, readonly: true, filterable: true },
      { name: "slug", type: "string", required: true, nullable: false },
      { name: "name", type: "string", required: true, nullable: false },
      { name: "isActive", type: "boolean", required: true, nullable: false },
      { name: "createdAt", type: "datetime", required: true, nullable: false, readonly: true },
    ],
  },
  {
    name: "core.user",
    module: "core",
    tableName: "CoreUser",
    tenantScoped: false,
    fields: [
      { name: "id", type: "string", required: true, nullable: false, readonly: true },
      { name: "username", type: "string", required: true, nullable: false },
      { name: "displayName", type: "string", required: true, nullable: false },
      { name: "email", type: "string", nullable: true },
      { name: "status", type: "enum", required: true, nullable: false, enumValues: ["ACTIVE", "DISABLED", "LOCKED"] },
      { name: "createdAt", type: "datetime", required: true, nullable: false, readonly: true },
    ],
  },
  {
    name: "core.branch",
    module: "core",
    tableName: "CoreBranch",
    tenantScoped: true,
    fields: [
      { name: "id", type: "string", required: true, nullable: false, readonly: true },
      { name: "tenantId", type: "string", required: true, nullable: false, readonly: true },
      { name: "code", type: "string", required: true, nullable: false },
      { name: "name", type: "string", required: true, nullable: false },
      { name: "isActive", type: "boolean", required: true, nullable: false },
    ],
  },
  {
    name: "core.membership",
    module: "core",
    tableName: "CoreMembership",
    tenantScoped: true,
    fields: [
      { name: "id", type: "string", required: true, nullable: false, readonly: true },
      { name: "tenantId", type: "string", required: true, nullable: false, readonly: true },
      { name: "userId", type: "string", required: true, nullable: false },
      { name: "status", type: "enum", required: true, nullable: false, enumValues: ["INVITED", "ACTIVE", "SUSPENDED", "REVOKED"] },
      { name: "defaultBranchId", type: "string", nullable: true },
      { name: "joinedAt", type: "datetime", required: true, nullable: false, readonly: true },
    ],
  },
];

export function createCoreModelRegistry(): ModelRegistry {
  const registry = new ModelRegistry(1);
  for (const model of coreModels) registry.register(model);
  registry.seal();
  return registry;
}
