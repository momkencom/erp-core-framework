export type ConfigurationScopeType = "SYSTEM" | "MODULE" | "TENANT" | "COMPANY" | "BRANCH" | "USER";
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export interface ConfigurationContext {
  readonly module?: string;
  readonly tenantId?: string;
  readonly companyId?: string;
  readonly branchId?: string;
  readonly userId?: string;
}

export interface ConfigurationRecord {
  readonly key: string;
  readonly scopeType: ConfigurationScopeType;
  readonly scopeId: string;
  readonly module: string;
  readonly value: JsonValue | null;
  readonly secretRef: string | null;
  readonly isSecret: boolean;
  readonly updatedAt?: Date;
}

export interface ConfigurationStore {
  findCandidates(keys: readonly string[], context: ConfigurationContext): Promise<readonly ConfigurationRecord[]>;
}

export type ResolvedConfiguration =
  | { readonly kind: "value"; readonly key: string; readonly value: JsonValue; readonly scopeType: ConfigurationScopeType; readonly scopeId: string }
  | { readonly kind: "secret"; readonly key: string; readonly reference: string; readonly scopeType: ConfigurationScopeType; readonly scopeId: string };

export class ConfigurationError extends Error {
  constructor(readonly code: "INVALID_KEY" | "INVALID_CONTEXT" | "INVALID_RECORD", message: string) {
    super(message);
    this.name = "ConfigurationError";
  }
}
