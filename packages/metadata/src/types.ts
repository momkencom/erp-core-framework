export type FieldType =
  | "string"
  | "text"
  | "integer"
  | "number"
  | "decimal"
  | "boolean"
  | "date"
  | "datetime"
  | "enum"
  | "json"
  | "relation";

export interface RelationDefinition {
  readonly model: string;
  readonly cardinality: "one" | "many";
  readonly foreignKey?: string;
}

export interface FieldDefinition {
  readonly name: string;
  readonly type: FieldType;
  readonly required?: boolean;
  readonly nullable?: boolean;
  readonly readonly?: boolean;
  readonly filterable?: boolean;
  readonly sortable?: boolean;
  readonly enumValues?: readonly string[];
  readonly relation?: RelationDefinition;
}

export interface ModelDefinition {
  readonly name: string;
  readonly module: string;
  readonly tableName: string;
  readonly tenantScoped: boolean;
  readonly fields: readonly FieldDefinition[];
  readonly version?: number;
}

export type MetadataErrorCode =
  | "INVALID_MODEL_NAME"
  | "INVALID_IDENTIFIER"
  | "DUPLICATE_MODEL"
  | "DUPLICATE_FIELD"
  | "INVALID_FIELD"
  | "MISSING_ID_FIELD"
  | "MISSING_TENANT_FIELD"
  | "REGISTRY_SEALED"
  | "MODEL_NOT_FOUND";

export class MetadataError extends Error {
  constructor(
    readonly code: MetadataErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "MetadataError";
  }
}
