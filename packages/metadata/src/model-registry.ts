import {
  MetadataError,
  type FieldDefinition,
  type ModelDefinition,
} from "./types";

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;
const MODEL_NAME = /^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/;

function assertIdentifier(value: string, label: string): void {
  if (!IDENTIFIER.test(value)) {
    throw new MetadataError("INVALID_IDENTIFIER", `${label} is not a safe SQL identifier`);
  }
}

function freezeDefinition(definition: ModelDefinition): ModelDefinition {
  const fields = definition.fields.map((field) =>
    Object.freeze({
      ...field,
      enumValues: field.enumValues ? Object.freeze([...field.enumValues]) : undefined,
      relation: field.relation ? Object.freeze({ ...field.relation }) : undefined,
    }),
  );
  return Object.freeze({
    ...definition,
    fields: Object.freeze(fields),
  });
}

export class ModelRegistry {
  private readonly models = new Map<string, ModelDefinition>();
  private sealed = false;

  constructor(readonly version = 1) {}

  register(definition: ModelDefinition): void {
    if (this.sealed) {
      throw new MetadataError("REGISTRY_SEALED", "The model registry is sealed");
    }
    if (!MODEL_NAME.test(definition.name)) {
      throw new MetadataError("INVALID_MODEL_NAME", `Invalid model name: ${definition.name}`);
    }
    if (this.models.has(definition.name)) {
      throw new MetadataError("DUPLICATE_MODEL", `Model already registered: ${definition.name}`);
    }
    if ([...this.models.values()].some((model) => model.tableName === definition.tableName)) {
      throw new MetadataError("DUPLICATE_MODEL", `Table already registered: ${definition.tableName}`);
    }
    assertIdentifier(definition.tableName, "tableName");
    assertIdentifier(definition.module, "module");

    const names = new Set<string>();
    for (const field of definition.fields) {
      assertIdentifier(field.name, "field name");
      if (names.has(field.name)) {
        throw new MetadataError("DUPLICATE_FIELD", `Duplicate field: ${field.name}`);
      }
      names.add(field.name);
      this.validateField(field);
    }

    const id = definition.fields.find((field) => field.name === "id");
    if (!id || id.type !== "string" || id.nullable) {
      throw new MetadataError("MISSING_ID_FIELD", `${definition.name} requires a non-null string id field`);
    }
    if (definition.tenantScoped) {
      const tenantId = definition.fields.find((field) => field.name === "tenantId");
      if (!tenantId || tenantId.type !== "string" || tenantId.nullable) {
        throw new MetadataError("MISSING_TENANT_FIELD", `${definition.name} requires a non-null string tenantId field`);
      }
    }

    this.models.set(definition.name, freezeDefinition(definition));
  }

  get(modelName: string): ModelDefinition {
    const model = this.models.get(modelName);
    if (!model) {
      throw new MetadataError("MODEL_NOT_FOUND", `Model not registered: ${modelName}`);
    }
    return model;
  }

  find(modelName: string): ModelDefinition | undefined {
    return this.models.get(modelName);
  }

  list(): readonly ModelDefinition[] {
    return Object.freeze([...this.models.values()].sort((a, b) => a.name.localeCompare(b.name)));
  }

  seal(): void {
    this.sealed = true;
  }

  isSealed(): boolean {
    return this.sealed;
  }

  private validateField(field: FieldDefinition): void {
    if (field.type === "enum") {
      if (!field.enumValues?.length || new Set(field.enumValues).size !== field.enumValues.length) {
        throw new MetadataError("INVALID_FIELD", `Enum field ${field.name} requires unique enumValues`);
      }
    } else if (field.enumValues) {
      throw new MetadataError("INVALID_FIELD", `Non-enum field ${field.name} cannot declare enumValues`);
    }

    if (field.type === "relation") {
      if (!field.relation || !MODEL_NAME.test(field.relation.model) || !["one", "many"].includes(field.relation.cardinality)) {
        throw new MetadataError("INVALID_FIELD", `Relation field ${field.name} requires valid relation metadata`);
      }
      if (field.relation.foreignKey) assertIdentifier(field.relation.foreignKey, "relation foreignKey");
    }
    if (field.type !== "relation" && field.relation) {
      throw new MetadataError("INVALID_FIELD", `Non-relation field ${field.name} cannot declare relation metadata`);
    }
  }
}
