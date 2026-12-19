import { compileDomainToPostgres } from "@momken/domain";
import type { ModelRegistry } from "@momken/metadata";
import { UIComponentRegistry } from "@momken/ui-contracts";
import type { UIDocument, UINode } from "@momken/ui-contracts";

const IDENTIFIER = /^[a-z][a-z0-9_]*$/;
const PERMISSION = /^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)+$/;
const ROUTE = /^\/(?:[A-Za-z0-9_-]+\/?)*$/;
const FORBIDDEN_PROPS = new Set(["className", "style", "dangerouslySetInnerHTML", "innerHTML", "outerHTML", "srcDoc"]);

export class UIValidationError extends Error {
  constructor(readonly code: string, readonly path: string, message: string) {
    super(message);
    this.name = "UIValidationError";
  }
}

function fail(code: string, path: string, message: string): never {
  throw new UIValidationError(code, path, message);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateJson(value: unknown, path: string, depth = 0): void {
  if (depth > 20) fail("JSON_TOO_COMPLEX", path, "JSON value exceeds maximum depth");
  if (value === null || typeof value === "string" || typeof value === "boolean") return;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) fail("INVALID_JSON", path, "JSON numbers must be finite");
    return;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) validateJson(value[i], `${path}[${i}]`, depth + 1);
    return;
  }
  if (!isRecord(value)) fail("INVALID_JSON", path, "Only JSON-compatible values are allowed");
  for (const [key, child] of Object.entries(value)) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") fail("UNSAFE_JSON_KEY", path, "Unsafe object key");
    validateJson(child, `${path}.${key}`, depth + 1);
  }
}

function validateLocalizedText(value: unknown, path: string): void {
  if (typeof value === "string") return;
  if (!isRecord(value) || Object.keys(value).length === 0) fail("INVALID_LOCALIZED_TEXT", path, "Expected a string or localized text map");
  for (const [locale, text] of Object.entries(value)) {
    if (!/^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(locale) || typeof text !== "string") {
      fail("INVALID_LOCALIZED_TEXT", path, "Localized text entries must use locale keys and string values");
    }
  }
}

export interface UIValidationOptions {
  readonly knownPermissions?: ReadonlySet<string>;
  readonly maxNodes?: number;
  readonly maxDepth?: number;
}

export function validateUIDocument(
  input: unknown,
  components: UIComponentRegistry,
  models: ModelRegistry,
  options: UIValidationOptions = {},
): asserts input is UIDocument {
  if (!isRecord(input)) fail("INVALID_DOCUMENT", "$", "Document must be an object");
  const document = input as unknown as UIDocument;
  if (typeof document.id !== "string" || !document.id || typeof document.module !== "string" || !IDENTIFIER.test(document.module) ||
      typeof document.key !== "string" || !IDENTIFIER.test(document.key)) {
    fail("INVALID_DOCUMENT_IDENTITY", "$", "Document id, module or key is invalid");
  }
  if (!Number.isInteger(document.version) || document.version < 1) fail("INVALID_VERSION", "$.version", "Document version must be a positive integer");
  if (typeof document.locale !== "string" || !/^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(document.locale)) {
    fail("INVALID_LOCALE", "$.locale", "Document locale is invalid");
  }
  validateLocalizedText(document.title, "$.title");
  if (!isRecord(document.page) || typeof document.page.route !== "string" || !ROUTE.test(document.page.route) ||
      document.page.route.includes("..") || document.page.route.includes("//") ||
      !["single", "split", "dashboard"].includes(document.page.layout)) {
    fail("INVALID_PAGE", "$.page", "Page route or layout is invalid");
  }

  if (!Array.isArray(document.permissions) || new Set(document.permissions).size !== document.permissions.length) {
    fail("INVALID_PERMISSIONS", "$.permissions", "Permissions must be a unique array");
  }
  for (const permission of document.permissions) {
    if (typeof permission !== "string" || !PERMISSION.test(permission)) fail("INVALID_PERMISSION", "$.permissions", "Permission key is invalid");
    if (options.knownPermissions && !options.knownPermissions.has(permission)) fail("UNKNOWN_PERMISSION", "$.permissions", `Unknown permission: ${permission}`);
  }

  if (!isRecord(document.dataSources) || !isRecord(document.actions) || !Array.isArray(document.nodes)) {
    fail("INVALID_DOCUMENT_CONTENT", "$", "Data sources, actions and nodes are required");
  }

  for (const [name, source] of Object.entries(document.dataSources)) {
    const path = `$.dataSources.${name}`;
    if (!IDENTIFIER.test(name) || !isRecord(source) || typeof source.model !== "string" || !Array.isArray(source.fields)) {
      fail("INVALID_DATA_SOURCE", path, "Data source descriptor is invalid");
    }
    const model = models.get(source.model);
    if (new Set(source.fields).size !== source.fields.length) fail("INVALID_DATA_SOURCE_FIELDS", path, "Data source fields must be unique");
    for (const fieldName of source.fields) {
      if (typeof fieldName !== "string" || !model.fields.some((field) => field.name === fieldName)) {
        fail("UNKNOWN_DATA_SOURCE_FIELD", path, `Unknown field: ${String(fieldName)}`);
      }
    }
    if (source.pageSize !== undefined && (!Number.isInteger(source.pageSize) || source.pageSize < 1 || source.pageSize > 200)) {
      fail("INVALID_PAGE_SIZE", path, "Data source page size must be between 1 and 200");
    }
    compileDomainToPostgres(model, source.domain, model.tenantScoped ? { tenantId: "__ui_validation__" } : {});
  }

  for (const [name, action] of Object.entries(document.actions)) {
    const path = `$.actions.${name}`;
    if (!IDENTIFIER.test(name) || !isRecord(action) ||
        !["API_ACTION", "WORKFLOW_TRANSITION"].includes(action.kind) ||
        typeof action.permission !== "string" || !PERMISSION.test(action.permission)) {
      fail("INVALID_ACTION", path, "Action descriptor is invalid");
    }
    if (!document.permissions.includes(action.permission)) fail("ACTION_PERMISSION_MISSING", path, "Action permission must be declared by the document");
    if (options.knownPermissions && !options.knownPermissions.has(action.permission)) fail("UNKNOWN_PERMISSION", path, `Unknown permission: ${action.permission}`);
    validateLocalizedText(action.label, `${path}.label`);
    if (action.parameters !== undefined) {
      if (!isRecord(action.parameters)) fail("INVALID_ACTION_PARAMETERS", path, "Action parameters must be an object");
      for (const [parameter, type] of Object.entries(action.parameters)) {
        if (!IDENTIFIER.test(parameter) || !["string", "number", "boolean"].includes(String(type))) {
          fail("INVALID_ACTION_PARAMETERS", path, "Action parameter definition is invalid");
        }
      }
    }
  }

  if (document.events !== undefined) {
    if (!isRecord(document.events)) fail("INVALID_EVENTS", "$.events", "Events must be an object");
    for (const [eventName, actionName] of Object.entries(document.events)) {
      if (!IDENTIFIER.test(eventName) || typeof actionName !== "string" || !document.actions[actionName]) {
        fail("INVALID_EVENT_ACTION", `$.events.${eventName}`, "Event must reference a declared action");
      }
    }
  }
  if (document.resources !== undefined) {
    if (!isRecord(document.resources)) fail("INVALID_RESOURCES", "$.resources", "Resources must be an object");
    for (const [resourceName, resource] of Object.entries(document.resources)) {
      if (!IDENTIFIER.test(resourceName) || !isRecord(resource) ||
          !["dataSource", "asset"].includes(String(resource.kind)) || typeof resource.reference !== "string") {
        fail("INVALID_RESOURCE", `$.resources.${resourceName}`, "Resource descriptor is invalid");
      }
      if (resource.kind === "dataSource" && !document.dataSources[resource.reference]) {
        fail("UNKNOWN_RESOURCE", `$.resources.${resourceName}`, "Resource references an unknown data source");
      }
    }
  }
  if (document.state !== undefined) validateJson(document.state, "$.state");
  if (document.theme !== undefined && !IDENTIFIER.test(document.theme)) fail("INVALID_THEME", "$.theme", "Theme key is invalid");

  const ids = new Set<string>();
  let nodes = 0;
  const maxNodes = options.maxNodes ?? 1_000;
  const maxDepth = options.maxDepth ?? 24;
  const visit = (node: unknown, path: string, depth: number): void => {
    nodes += 1;
    if (nodes > maxNodes || depth > maxDepth) fail("UI_TOO_COMPLEX", path, "UI document exceeds node or depth limits");
    if (!isRecord(node) || typeof node.kind !== "string" || typeof node.id !== "string" || !IDENTIFIER.test(node.id)) {
      fail("INVALID_NODE", path, "UI node identity is invalid");
    }
    if (ids.has(node.id)) fail("DUPLICATE_NODE_ID", path, `Duplicate node id: ${node.id}`);
    ids.add(node.id);

    if (node.kind === "text") {
      validateLocalizedText(node.value, `${path}.value`);
      return;
    }
    if (node.kind === "fragment") {
      if (!Array.isArray(node.children)) fail("INVALID_CHILDREN", path, "Fragment children must be an array");
      node.children.forEach((child, index) => visit(child, `${path}.children[${index}]`, depth + 1));
      return;
    }
    if (node.kind !== "component" || typeof node.component !== "string" || !Number.isInteger(node.componentVersion)) {
      fail("INVALID_NODE_KIND", path, "Unsupported UI node kind or component version");
    }
    const descriptor = components.get(node.component);
    if (descriptor.version !== node.componentVersion) fail("COMPONENT_VERSION_MISMATCH", path, "Component version is not supported");
    for (const permission of descriptor.requiredPermissions ?? []) {
      if (!document.permissions.includes(permission)) fail("COMPONENT_PERMISSION_MISSING", path, `Missing component permission: ${permission}`);
      if (options.knownPermissions && !options.knownPermissions.has(permission)) fail("UNKNOWN_PERMISSION", path, `Unknown permission: ${permission}`);
    }
    const props = node.props ?? {};
    if (!isRecord(props)) fail("INVALID_PROPS", `${path}.props`, "Component props must be an object");
    for (const [prop, value] of Object.entries(props)) {
      if (FORBIDDEN_PROPS.has(prop) || /^on/i.test(prop) || !descriptor.allowedProps.includes(prop)) {
        fail("UNSAFE_OR_UNKNOWN_PROP", `${path}.props.${prop}`, "Component prop is not permitted");
      }
      validateJson(value, `${path}.props.${prop}`);
      if (prop === "dataSource" && (typeof value !== "string" || !document.dataSources[value])) {
        fail("UNKNOWN_DATA_SOURCE", `${path}.props.${prop}`, "Component references an unknown data source");
      }
      if (prop === "action" && (typeof value !== "string" || !document.actions[value])) {
        fail("UNKNOWN_ACTION", `${path}.props.${prop}`, "Component references an unknown action");
      }
    }
    if (node.children !== undefined) {
      if (!Array.isArray(node.children)) fail("INVALID_CHILDREN", path, "Component children must be an array");
      node.children.forEach((child, index) => visit(child, `${path}.children[${index}]`, depth + 1));
    }
    if (node.slots !== undefined) {
      if (!isRecord(node.slots)) fail("INVALID_SLOTS", path, "Component slots must be an object");
      for (const [slot, children] of Object.entries(node.slots)) {
        if (!(descriptor.slots ?? []).includes(slot) || !Array.isArray(children)) {
          fail("INVALID_SLOT", `${path}.slots.${slot}`, "Slot is not declared or its content is invalid");
        }
        children.forEach((child, index) => visit(child, `${path}.slots.${slot}[${index}]`, depth + 1));
      }
    }
  };

  document.nodes.forEach((node, index) => visit(node, `$.nodes[${index}]`, 0));
}
