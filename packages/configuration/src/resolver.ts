import {
  ConfigurationError,
  type ConfigurationContext,
  type ConfigurationRecord,
  type ConfigurationStore,
  type ResolvedConfiguration,
} from "./types";

const KEY_PATTERN = /^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/;
const MODULE_PATTERN = /^[a-z][a-z0-9_]*$/;

function scopeIdFor(record: ConfigurationRecord, context: ConfigurationContext): string | undefined {
  switch (record.scopeType) {
    case "SYSTEM": return "";
    case "MODULE": return context.module;
    case "TENANT": return context.tenantId;
    case "COMPANY": return context.companyId;
    case "BRANCH": return context.branchId;
    case "USER": return context.userId;
  }
}

const precedence = { SYSTEM: 0, MODULE: 1, TENANT: 2, COMPANY: 3, BRANCH: 4, USER: 5 } as const;

function validateRecord(record: ConfigurationRecord): void {
  if (!KEY_PATTERN.test(record.key)) throw new ConfigurationError("INVALID_RECORD", "Stored configuration key is invalid");
  if (record.isSecret) {
    if (!record.secretRef || record.value !== null) throw new ConfigurationError("INVALID_RECORD", "Secret settings must contain only a secret reference");
  } else if (record.secretRef !== null || record.value === null) {
    throw new ConfigurationError("INVALID_RECORD", "Non-secret settings must contain a value and no secret reference");
  }
}

export class ConfigurationResolver {
  constructor(private readonly store: ConfigurationStore) {}

  async get(key: string, context: ConfigurationContext): Promise<ResolvedConfiguration | undefined> {
    return (await this.resolveMany([key], context)).get(key);
  }

  async resolveMany(keys: readonly string[], context: ConfigurationContext): Promise<ReadonlyMap<string, ResolvedConfiguration>> {
    if (!keys.length) return new Map();
    for (const key of keys) if (!KEY_PATTERN.test(key)) throw new ConfigurationError("INVALID_KEY", `Invalid configuration key: ${key}`);
    if (context.module && !MODULE_PATTERN.test(context.module)) throw new ConfigurationError("INVALID_CONTEXT", "Invalid module context");

    const candidates = await this.store.findCandidates(keys, context);
    const selected = new Map<string, { record: ConfigurationRecord; rank: number }>();
    for (const record of candidates) {
      validateRecord(record);
      const expectedScopeId = scopeIdFor(record, context);
      if (expectedScopeId === undefined || record.scopeId !== expectedScopeId) continue;
      if (record.scopeType === "MODULE" && record.module !== context.module) continue;
      const rank = precedence[record.scopeType];
      const current = selected.get(record.key);
      if (!current || rank > current.rank || (rank === current.rank && (record.updatedAt?.getTime() ?? 0) > (current.record.updatedAt?.getTime() ?? 0))) {
        selected.set(record.key, { record, rank });
      }
    }

    const result = new Map<string, ResolvedConfiguration>();
    for (const [key, { record }] of selected) {
      result.set(key, record.isSecret
        ? { kind: "secret", key, reference: record.secretRef!, scopeType: record.scopeType, scopeId: record.scopeId }
        : { kind: "value", key, value: record.value!, scopeType: record.scopeType, scopeId: record.scopeId });
    }
    return result;
  }
}
