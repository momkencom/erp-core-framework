import assert from "node:assert/strict";
import { test } from "node:test";
import { ModelRegistry } from "@momken/metadata";
import { createCoreUIComponentRegistry, UIComponentRegistry } from "@momken/ui-contracts";
import { UIValidationError, validateUIDocument } from "@momken/ui-platform";

const models = new ModelRegistry();
models.register({
  name: "school.student",
  module: "school",
  tableName: "school_student",
  tenantScoped: true,
  fields: [
    { name: "id", type: "string", required: true, nullable: false, readonly: true },
    { name: "tenantId", type: "string", required: true, nullable: false, readonly: true },
    { name: "name", type: "string", required: true, nullable: false },
    { name: "status", type: "enum", required: true, nullable: false, enumValues: ["ACTIVE", "INACTIVE"] },
  ],
});
models.seal();

function createComponents(): UIComponentRegistry {
  const registry = new UIComponentRegistry();
  registry.register({
    name: "ui.table",
    version: 1,
    allowedProps: ["dataSource", "action", "compact"],
    slots: ["toolbar"],
    requiredPermissions: ["school.student.read"],
  });
  registry.register({
    name: "ui.button",
    version: 2,
    allowedProps: ["action", "label", "variant"],
  });
  registry.seal();
  return registry;
}

function createDocument() {
  return {
    id: "student_list",
    module: "school",
    key: "student_list",
    version: 1,
    locale: "ar-YE",
    title: { ar: "الطلاب", en: "Students" },
    page: { route: "/school/students", layout: "single" },
    permissions: ["school.student.read"],
    state: { selectedStudentId: null },
    resources: { student_rows: { kind: "dataSource", reference: "students" } },
    events: { row_click: "open_student" },
    dataSources: {
      students: {
        model: "school.student",
        fields: ["id", "name", "status"],
        domain: {
          kind: "predicate",
          field: "status",
          operator: "eq",
          value: "ACTIVE",
        },
        pageSize: 50,
      },
    },
    actions: {
      open_student: {
        kind: "API_ACTION",
        permission: "school.student.read",
        label: { ar: "فتح", en: "Open" },
        parameters: { student_id: "string" },
      },
    },
    nodes: [{
      kind: "component",
      id: "student_table",
      component: "ui.table",
      componentVersion: 1,
      props: { dataSource: "students", action: "open_student", compact: true },
      slots: {
        toolbar: [{ kind: "text", id: "toolbar_label", value: { ar: "قائمة الطلاب", en: "Student list" } }],
      },
    }],
  };
}

test("UI document validates against trusted component and model registries", () => {
  const document = createDocument();
  validateUIDocument(document, createComponents(), models, {
    knownPermissions: new Set(["school.student.read"]),
  });
});

test("UI document rejects unsafe props, unknown components and component version drift", () => {
  const components = createComponents();
  const unsafe = createDocument();
  (unsafe.nodes[0].props as Record<string, unknown>).className = "bg-red-500";
  assert.throws(
    () => validateUIDocument(unsafe, components, models),
    (error: unknown) => error instanceof UIValidationError && error.code === "UNSAFE_OR_UNKNOWN_PROP",
  );

  const unknown = createDocument();
  unknown.nodes[0].component = "ui.untrusted";
  assert.throws(() => validateUIDocument(unknown, components, models));

  const version = createDocument();
  version.nodes[0].componentVersion = 99;
  assert.throws(
    () => validateUIDocument(version, components, models),
    (error: unknown) => error instanceof UIValidationError && error.code === "COMPONENT_VERSION_MISMATCH",
  );
});

test("UI document rejects unknown model fields, undeclared actions and permission escalation", () => {
  const unknownField = createDocument();
  unknownField.dataSources.students.fields = ["id", "passwordHash"];
  assert.throws(() => validateUIDocument(unknownField, createComponents(), models));

  const unknownAction = createDocument();
  unknownAction.nodes[0].props.action = "adminDelete";
  assert.throws(
    () => validateUIDocument(unknownAction, createComponents(), models),
    (error: unknown) => error instanceof UIValidationError && error.code === "UNKNOWN_ACTION",
  );

  const missingPermission = createDocument();
  missingPermission.permissions = [];
  assert.throws(
    () => validateUIDocument(missingPermission, createComponents(), models),
    (error: unknown) => error instanceof UIValidationError && error.code === "COMPONENT_PERMISSION_MISSING",
  );
});

test("UI document rejects unsafe routes, duplicate node IDs and unregistered permissions", () => {
  const unsafeRoute = createDocument();
  unsafeRoute.page.route = "/school/../admin";
  assert.throws(() => validateUIDocument(unsafeRoute, createComponents(), models));

  const duplicate = createDocument();
  duplicate.nodes.push({ kind: "component", id: "student_table", component: "ui.table", componentVersion: 1, props: { dataSource: "students" } });
  assert.throws(
    () => validateUIDocument(duplicate, createComponents(), models),
    (error: unknown) => error instanceof UIValidationError && error.code === "DUPLICATE_NODE_ID",
  );

  assert.throws(
    () => validateUIDocument(createDocument(), createComponents(), models, { knownPermissions: new Set() }),
    (error: unknown) => error instanceof UIValidationError && error.code === "UNKNOWN_PERMISSION",
  );
});

test("core UI component registry is sealed and exposes only versioned built-ins", () => {
  const registry = createCoreUIComponentRegistry();
  assert.equal(registry.isSealed(), true);
  assert.deepEqual(registry.list().map((component) => component.name), [
    "ui.text",
    "ui.card",
    "ui.stack",
    "ui.button",
    "ui.table",
  ]);
  assert.throws(() => registry.register({ name: "ui.inject", version: 1, allowedProps: [] }));
});
