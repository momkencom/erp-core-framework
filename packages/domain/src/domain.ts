import type { FieldDefinition, ModelDefinition } from "@momken/metadata";
import {
  DomainError,
  type CompiledDomain,
  type DomainNode,
  type DomainScope,
  type DomainOperator,
} from "./types";

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;
const MAX_DEPTH = 20;
const MAX_NODES = 500;
const MAX_DOMAIN_VALUES = 2_000;
const MAX_SET_VALUES = 500;
const MAX_STRING_VALUE_LENGTH = 4_096;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDateValue(value: unknown): value is string | Date {
  if (value instanceof Date) return Number.isFinite(value.getTime());
  return typeof value === "string" && value.length > 0 && Number.isFinite(Date.parse(value));
}

function validateScalar(field: FieldDefinition, value: unknown): void {
  switch (field.type) {
    case "string":
    case "text":
      if (typeof value !== "string" || value.length > MAX_STRING_VALUE_LENGTH) {
        throw new DomainError("INVALID_VALUE", `Field ${field.name} expects a string of at most ${MAX_STRING_VALUE_LENGTH} characters`);
      }
      return;
    case "integer":
      if (typeof value !== "number" || !Number.isSafeInteger(value)) throw new DomainError("INVALID_VALUE", `Field ${field.name} expects a safe integer`);
      return;
    case "number":
    case "decimal":
      if (typeof value !== "number" || !Number.isFinite(value)) throw new DomainError("INVALID_VALUE", `Field ${field.name} expects a finite number`);
      return;
    case "boolean":
      if (typeof value !== "boolean") throw new DomainError("INVALID_VALUE", `Field ${field.name} expects a boolean`);
      return;
    case "date":
    case "datetime":
      if (!isDateValue(value)) throw new DomainError("INVALID_VALUE", `Field ${field.name} expects a valid date`);
      return;
    case "enum":
      if (typeof value !== "string" || !field.enumValues?.includes(value)) throw new DomainError("INVALID_VALUE", `Field ${field.name} expects a declared enum value`);
      return;
    case "json":
    case "relation":
      throw new DomainError("UNSUPPORTED_OPERATOR", `Field type ${field.type} cannot be filtered with scalar operators`);
  }
}

function validatePredicate(model: ModelDefinition, node: Record<string, unknown>): void {
  const fieldName = node.field;
  const operator = node.operator;
  if (typeof fieldName !== "string") throw new DomainError("INVALID_DOMAIN", "Predicate field must be a string");
  if (typeof operator !== "string") throw new DomainError("INVALID_DOMAIN", "Predicate operator must be a string");

  const field = model.fields.find((candidate) => candidate.name === fieldName);
  if (!field) throw new DomainError("UNKNOWN_FIELD", `Unknown field ${fieldName} on ${model.name}`);
  if (field.filterable === false || field.type === "relation" || field.type === "json") {
    throw new DomainError("UNFILTERABLE_FIELD", `Field ${fieldName} is not filterable`);
  }

  const allowed: readonly DomainOperator[] = [
    "eq", "ne", "lt", "lte", "gt", "gte", "in", "notIn",
    "contains", "startsWith", "endsWith", "isNull",
  ];
  if (!allowed.includes(operator as DomainOperator)) {
    throw new DomainError("UNSUPPORTED_OPERATOR", `Unsupported operator ${operator}`);
  }

  const op = operator as DomainOperator;
  const value = node.value;
  if (op === "isNull") {
    if (typeof value !== "boolean" || (value && field.nullable === false)) {
      throw new DomainError("INVALID_VALUE", `isNull on ${fieldName} requires a valid boolean and nullable field`);
    }
    return;
  }
  if (op === "in" || op === "notIn") {
    if (!Array.isArray(value) || value.length > MAX_SET_VALUES) {
      throw new DomainError("INVALID_VALUE", `${op} requires an array of at most ${MAX_SET_VALUES} values`);
    }
    for (const item of value) validateScalar(field, item);
    return;
  }
  if (op === "contains" || op === "startsWith" || op === "endsWith") {
    if (field.type !== "string" && field.type !== "text") throw new DomainError("UNSUPPORTED_OPERATOR", `${op} requires a string field`);
    validateScalar(field, value);
    return;
  }
  if (op === "lt" || op === "lte" || op === "gt" || op === "gte") {
    if (!["integer", "number", "decimal", "date", "datetime"].includes(field.type)) {
      throw new DomainError("UNSUPPORTED_OPERATOR", `${op} is not supported for ${field.type}`);
    }
    validateScalar(field, value);
    return;
  }
  if (value === null) {
    if (field.nullable === false) throw new DomainError("INVALID_VALUE", `${fieldName} is not nullable`);
    return;
  }
  validateScalar(field, value);
}

export function validateDomain(model: ModelDefinition, domain: unknown): asserts domain is DomainNode {
  let nodes = 0;
  let values = 0;
  const visit = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_NODES || depth > MAX_DEPTH) throw new DomainError("DOMAIN_TOO_COMPLEX", "Domain exceeds complexity limits");
    if (!isObject(node) || typeof node.kind !== "string") throw new DomainError("INVALID_DOMAIN", "Domain node must be an object with a kind");
    switch (node.kind) {
      case "predicate":
        validatePredicate(model, node);
        values += Array.isArray(node.value) ? node.value.length : node.value === undefined ? 0 : 1;
        if (values > MAX_DOMAIN_VALUES) throw new DomainError("DOMAIN_TOO_COMPLEX", "Domain contains too many values");
        return;
      case "and":
      case "or":
        if (!Array.isArray(node.terms)) throw new DomainError("INVALID_DOMAIN", `${node.kind} requires terms`);
        for (const term of node.terms) visit(term, depth + 1);
        return;
      case "not":
        visit(node.term, depth + 1);
        return;
      default:
        throw new DomainError("INVALID_DOMAIN", `Unknown domain node kind: ${node.kind}`);
    }
  };
  visit(domain, 0);
}

function quote(identifier: string): string {
  if (!IDENTIFIER.test(identifier)) throw new DomainError("INVALID_SQL_ALIAS", "Unsafe SQL identifier");
  return `"${identifier}"`;
}

export function compileDomainToPostgres(
  model: ModelDefinition,
  domain: unknown,
  scope: DomainScope,
  alias = "t",
): CompiledDomain {
  validateDomain(model, domain);
  if (!IDENTIFIER.test(alias)) throw new DomainError("INVALID_SQL_ALIAS", "Unsafe SQL alias");

  const params: unknown[] = [];
  const bind = (value: unknown): string => {
    params.push(value);
    return `$${params.length}`;
  };
  const column = (field: string): string => `${quote(alias)}.${quote(field)}`;

  const compile = (node: DomainNode): string => {
    switch (node.kind) {
      case "and":
        return node.terms.length ? `(${node.terms.map(compile).join(" AND ")})` : "TRUE";
      case "or":
        return node.terms.length ? `(${node.terms.map(compile).join(" OR ")})` : "FALSE";
      case "not":
        return `(NOT ${compile(node.term)})`;
      case "predicate": {
        const field = model.fields.find((candidate) => candidate.name === node.field)!;
        const col = column(field.name);
        const value = node.value;
        switch (node.operator) {
          case "eq": return value === null ? `(${col} IS NULL)` : `(${col} = ${bind(value)})`;
          case "ne": return value === null ? `(${col} IS NOT NULL)` : `(${col} <> ${bind(value)})`;
          case "lt": return `(${col} < ${bind(value)})`;
          case "lte": return `(${col} <= ${bind(value)})`;
          case "gt": return `(${col} > ${bind(value)})`;
          case "gte": return `(${col} >= ${bind(value)})`;
          case "in": {
            const values = value as readonly unknown[];
            return values.length ? `(${col} IN (${values.map(bind).join(", ")}))` : "FALSE";
          }
          case "notIn": {
            const values = value as readonly unknown[];
            return values.length ? `(${col} NOT IN (${values.map(bind).join(", ")}))` : "TRUE";
          }
          case "contains": return `(POSITION(${bind(value)} IN ${col}) > 0)`;
          case "startsWith": {
            const parameter = bind(value);
            return `(LEFT(${col}, CHAR_LENGTH(${parameter})) = ${parameter})`;
          }
          case "endsWith": {
            const parameter = bind(value);
            return `(RIGHT(${col}, CHAR_LENGTH(${parameter})) = ${parameter})`;
          }
          case "isNull": return value ? `(${col} IS NULL)` : `(${col} IS NOT NULL)`;
        }
      }
    }
  };

  const clauses: string[] = [];
  if (model.tenantScoped) {
    if (!scope.tenantId) throw new DomainError("MISSING_TENANT_SCOPE", `Tenant scope is required for ${model.name}`);
    clauses.push(`(${column("tenantId")} = ${bind(scope.tenantId)})`);
  }
  if (scope.branchId !== undefined) {
    if (!model.fields.some((field) => field.name === "branchId" && field.type === "string")) {
      throw new DomainError("INVALID_BRANCH_SCOPE", `${model.name} does not support branch scope`);
    }
    clauses.push(`(${column("branchId")} = ${bind(scope.branchId)})`);
  }
  clauses.push(compile(domain));
  return Object.freeze({ sql: clauses.join(" AND "), params: Object.freeze(params) });
}

function compare(left: unknown, right: unknown): number {
  if (left instanceof Date || right instanceof Date) {
    const a = left instanceof Date ? left.getTime() : Date.parse(String(left));
    const b = right instanceof Date ? right.getTime() : Date.parse(String(right));
    return a - b;
  }
  if (typeof left === "number" && typeof right === "number") return left - right;
  return String(left).localeCompare(String(right));
}

export function evaluateDomain(
  model: ModelDefinition,
  domain: unknown,
  record: Readonly<Record<string, unknown>>,
  scope: DomainScope,
): boolean {
  validateDomain(model, domain);
  if (model.tenantScoped && (!scope.tenantId || record.tenantId !== scope.tenantId)) return false;
  if (scope.branchId !== undefined && record.branchId !== scope.branchId) return false;

  const evaluate = (node: DomainNode): boolean => {
    switch (node.kind) {
      case "and": return node.terms.every(evaluate);
      case "or": return node.terms.some(evaluate);
      case "not": return !evaluate(node.term);
      case "predicate": {
        const left = record[node.field];
        const right = node.value;
        switch (node.operator) {
          case "eq": return left === right;
          case "ne": return left !== right;
          case "lt": return left !== null && left !== undefined && compare(left, right) < 0;
          case "lte": return left !== null && left !== undefined && compare(left, right) <= 0;
          case "gt": return left !== null && left !== undefined && compare(left, right) > 0;
          case "gte": return left !== null && left !== undefined && compare(left, right) >= 0;
          case "in": return (right as readonly unknown[]).includes(left);
          case "notIn": return !(right as readonly unknown[]).includes(left);
          case "contains": return typeof left === "string" && left.includes(String(right));
          case "startsWith": return typeof left === "string" && left.startsWith(String(right));
          case "endsWith": return typeof left === "string" && left.endsWith(String(right));
          case "isNull": return right ? left === null || left === undefined : left !== null && left !== undefined;
        }
      }
    }
  };
  return evaluate(domain as DomainNode);
}
