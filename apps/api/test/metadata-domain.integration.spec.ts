import assert from "node:assert/strict";
import { test } from "node:test";
import { ModelRegistry, MetadataError } from "@momken/metadata";
import { compileDomainToPostgres, DomainError, evaluateDomain } from "@momken/domain";
import { createCoreModelRegistry } from "../src/metadata/core-models";
import { MetadataService } from "../src/metadata/metadata.service";
import { DomainService } from "../src/domain/domain.service";
import { ExpressionService } from "../src/expression/expression.service";
import { evaluateExpression, ExpressionError } from "@momken/expression";

const studentModel = {
  name: "school.student",
  module: "school",
  tableName: "school_student",
  tenantScoped: true,
  fields: [
    { name: "id", type: "string" as const, required: true, nullable: false, readonly: true },
    { name: "tenantId", type: "string" as const, required: true, nullable: false, readonly: true },
    { name: "branchId", type: "string" as const, required: true, nullable: false },
    { name: "name", type: "string" as const, required: true, nullable: false },
    { name: "status", type: "enum" as const, required: true, nullable: false, enumValues: ["ACTIVE", "INACTIVE"] },
    { name: "age", type: "integer" as const, nullable: true },
    { name: "internalNotes", type: "text" as const, nullable: true, filterable: false },
  ],
};

test("model registry validates and freezes trusted metadata", () => {
  const registry = new ModelRegistry();
  registry.register(studentModel);
  registry.seal();

  assert.equal(registry.get("school.student").tableName, "school_student");
  assert.equal(registry.list().length, 1);
  assert.throws(() => registry.register(studentModel), MetadataError);
});

test("model registry rejects unsafe identifiers and missing tenant keys", () => {
  const registry = new ModelRegistry();
  assert.throws(
    () => registry.register({ ...studentModel, tableName: 'student"; DROP TABLE CoreUser; --' }),
    (error: unknown) => error instanceof MetadataError && error.code === "INVALID_IDENTIFIER",
  );
  assert.throws(
    () => registry.register({ ...studentModel, fields: studentModel.fields.filter((field) => field.name !== "tenantId") }),
    (error: unknown) => error instanceof MetadataError && error.code === "MISSING_TENANT_FIELD",
  );
});

test("PostgreSQL compiler binds values and always applies tenant and branch scope", () => {
  const domain = {
    kind: "and" as const,
    terms: [
      { kind: "predicate" as const, field: "status", operator: "eq" as const, value: "ACTIVE" },
      { kind: "predicate" as const, field: "age", operator: "gte" as const, value: 18 },
      { kind: "predicate" as const, field: "name", operator: "contains" as const, value: "O'Reilly" },
    ],
  };

  const compiled = compileDomainToPostgres(studentModel, domain, { tenantId: "tenant-1", branchId: "branch-1" });
  assert.match(compiled.sql, /"t"\."tenantId" = \$1/);
  assert.match(compiled.sql, /"t"\."branchId" = \$2/);
  assert.deepEqual(compiled.params, ["tenant-1", "branch-1", "ACTIVE", 18, "O'Reilly"]);
  assert.equal(compiled.sql.includes("O'Reilly"), false);
});

test("domain evaluation enforces tenant and branch isolation", () => {
  const domain = {
    kind: "and" as const,
    terms: [
      { kind: "predicate" as const, field: "status", operator: "eq" as const, value: "ACTIVE" },
      { kind: "predicate" as const, field: "age", operator: "gte" as const, value: 18 },
    ],
  };
  const record = { id: "s1", tenantId: "tenant-1", branchId: "branch-1", status: "ACTIVE", age: 19 };

  assert.equal(evaluateDomain(studentModel, domain, record, { tenantId: "tenant-1", branchId: "branch-1" }), true);
  assert.equal(evaluateDomain(studentModel, domain, record, { tenantId: "tenant-2", branchId: "branch-1" }), false);
  assert.equal(evaluateDomain(studentModel, domain, record, { tenantId: "tenant-1", branchId: "branch-2" }), false);
});

test("domain validation rejects unknown, unfilterable and type-invalid predicates", () => {
  assert.throws(
    () => compileDomainToPostgres(studentModel, { kind: "predicate", field: "passwordHash", operator: "eq", value: "x" }, { tenantId: "t1" }),
    (error: unknown) => error instanceof DomainError && error.code === "UNKNOWN_FIELD",
  );
  assert.throws(
    () => compileDomainToPostgres(studentModel, { kind: "predicate", field: "internalNotes", operator: "contains", value: "secret" }, { tenantId: "t1" }),
    (error: unknown) => error instanceof DomainError && error.code === "UNFILTERABLE_FIELD",
  );
  assert.throws(
    () => compileDomainToPostgres(studentModel, { kind: "predicate", field: "age", operator: "gte", value: "18" }, { tenantId: "t1" }),
    (error: unknown) => error instanceof DomainError && error.code === "INVALID_VALUE",
  );
});

test("tenant-scoped models cannot compile without tenant context", () => {
  assert.throws(
    () => compileDomainToPostgres(studentModel, { kind: "and", terms: [] }, {}),
    (error: unknown) => error instanceof DomainError && error.code === "MISSING_TENANT_SCOPE",
  );
});

test("API boots with an immutable generic Core model catalog", () => {
  const registry = createCoreModelRegistry();
  assert.equal(registry.isSealed(), true);
  assert.deepEqual(registry.list().map((model) => model.name), [
    "core.branch",
    "core.membership",
    "core.tenant",
    "core.user",
  ]);
  assert.throws(() => registry.register(studentModel), MetadataError);
});

test("domain input size is bounded", () => {
  assert.throws(
    () => compileDomainToPostgres(studentModel, {
      kind: "predicate", field: "status", operator: "in", value: Array.from({ length: 501 }, () => "ACTIVE"),
    }, { tenantId: "t1" }),
    (error: unknown) => error instanceof DomainError && error.code === "INVALID_VALUE",
  );
  assert.throws(
    () => compileDomainToPostgres(studentModel, {
      kind: "predicate", field: "name", operator: "contains", value: "x".repeat(4097),
    }, { tenantId: "t1" }),
    (error: unknown) => error instanceof DomainError && error.code === "INVALID_VALUE",
  );
});

test("metadata rejects duplicate physical tables and invalid relation targets", () => {
  const registry = new ModelRegistry();
  registry.register(studentModel);
  assert.throws(
    () => registry.register({ ...studentModel, name: "school.learner" }),
    (error: unknown) => error instanceof MetadataError && error.code === "DUPLICATE_MODEL",
  );
  assert.throws(
    () => registry.register({
      ...studentModel,
      name: "school.class",
      tableName: "school_class",
      fields: [
        ...studentModel.fields,
        { name: "homeroom", type: "relation" as const, relation: { model: "school.class; DROP TABLE", cardinality: "one" as const } },
      ],
    }),
    (error: unknown) => error instanceof MetadataError && error.code === "INVALID_FIELD",
  );
});

test("API DomainService compiles only registered runtime models", () => {
  const service = new DomainService(new MetadataService());
  const compiled = service.compile(
    "core.branch",
    { kind: "predicate", field: "isActive", operator: "eq", value: true },
    { tenantId: "tenant-42" },
  );
  assert.match(compiled.sql, /"t"\."tenantId" = \$1/);
  assert.deepEqual(compiled.params, ["tenant-42", true]);
  assert.throws(() => service.compile("school.unknown", { kind: "and", terms: [] }, { tenantId: "tenant-42" }));
});

test("safe expression evaluator supports allowlisted functions and arithmetic", () => {
  const expression = {
    kind: "call" as const,
    name: "concat" as const,
    args: [
      { kind: "field" as const, name: "name" },
      { kind: "literal" as const, value: " / " },
      {
        kind: "call" as const,
        name: "upper" as const,
        args: [{ kind: "field" as const, name: "status" }],
      },
    ],
  };
  assert.equal(evaluateExpression(studentModel, expression, { name: "Amina", status: "active" }), "Amina / ACTIVE");

  const arithmetic = {
    kind: "call" as const,
    name: "round" as const,
    args: [{
      kind: "binary" as const,
      operator: "divide" as const,
      left: { kind: "field" as const, name: "age" },
      right: { kind: "literal" as const, value: 3 },
    }, { kind: "literal" as const, value: 2 }],
  };
  assert.equal(evaluateExpression(studentModel, arithmetic, { age: 20 }), 6.67);
});

test("safe expression evaluator rejects unknown fields, inherited functions and division by zero", () => {
  assert.throws(
    () => evaluateExpression(studentModel, { kind: "field", name: "passwordHash" }, {}),
    (error: unknown) => error instanceof ExpressionError && error.code === "UNKNOWN_FIELD",
  );
  assert.throws(
    () => evaluateExpression(studentModel, { kind: "call", name: "constructor", args: [] }, {}),
    (error: unknown) => error instanceof ExpressionError && error.code === "UNKNOWN_FUNCTION",
  );
  assert.throws(
    () => evaluateExpression(studentModel, {
      kind: "binary", operator: "divide",
      left: { kind: "literal", value: 10 },
      right: { kind: "literal", value: 0 },
    }, {}),
    (error: unknown) => error instanceof ExpressionError && error.code === "DIVISION_BY_ZERO",
  );
});

test("API ExpressionService evaluates against the registered Core metadata", () => {
  const service = new ExpressionService(new MetadataService());
  assert.equal(
    service.evaluate("core.user", {
      kind: "call", name: "upper", args: [{ kind: "field", name: "displayName" }],
    }, { displayName: "Dawood" }),
    "DAWOOD",
  );
});
