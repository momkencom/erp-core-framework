import type { ModelDefinition } from "@momken/metadata";
import {
  ExpressionError,
  type BinaryOperator,
  type ExpressionNode,
  type SafeFunction,
} from "./types";

const MAX_DEPTH = 20;
const MAX_NODES = 500;
const MAX_ARGUMENTS = 50;
const MAX_STRING_LENGTH = 4_096;

const functionArity: Record<SafeFunction, readonly [number, number]> = {
  concat: [1, MAX_ARGUMENTS],
  lower: [1, 1],
  upper: [1, 1],
  trim: [1, 1],
  coalesce: [1, MAX_ARGUMENTS],
  round: [1, 2],
  abs: [1, 1],
  min: [1, MAX_ARGUMENTS],
  max: [1, MAX_ARGUMENTS],
  addDays: [2, 2],
  dateDiffDays: [2, 2],
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateNode(model: ModelDefinition, node: unknown, depth: number, budget: { nodes: number }): asserts node is ExpressionNode {
  budget.nodes += 1;
  if (budget.nodes > MAX_NODES || depth > MAX_DEPTH) {
    throw new ExpressionError("EXPRESSION_TOO_COMPLEX", "Expression exceeds complexity limits");
  }
  if (!isObject(node) || typeof node.kind !== "string") {
    throw new ExpressionError("INVALID_EXPRESSION", "Expression node must be an object with a kind");
  }

  switch (node.kind) {
    case "literal":
      if (node.value !== null && typeof node.value !== "string" && typeof node.value !== "number" && typeof node.value !== "boolean") {
        throw new ExpressionError("INVALID_EXPRESSION", "Literal values must be scalar");
      }
      if (typeof node.value === "number" && !Number.isFinite(node.value)) {
        throw new ExpressionError("INVALID_EXPRESSION", "Numeric literals must be finite");
      }
      if (typeof node.value === "string" && node.value.length > MAX_STRING_LENGTH) {
        throw new ExpressionError("EXPRESSION_TOO_COMPLEX", "String literal is too long");
      }
      return;
    case "field": {
      if (typeof node.name !== "string") throw new ExpressionError("INVALID_EXPRESSION", "Field name must be a string");
      const field = model.fields.find((candidate) => candidate.name === node.name);
      if (!field) throw new ExpressionError("UNKNOWN_FIELD", `Unknown field: ${node.name}`);
      if (field.type === "relation" || field.type === "json") {
        throw new ExpressionError("UNSUPPORTED_FIELD", `Field type ${field.type} cannot be used in expressions`);
      }
      return;
    }
    case "unary":
      if (node.operator !== "not" && node.operator !== "negate") {
        throw new ExpressionError("INVALID_EXPRESSION", "Unsupported unary operator");
      }
      validateNode(model, node.operand, depth + 1, budget);
      return;
    case "binary": {
      const operators: readonly BinaryOperator[] = [
        "add", "subtract", "multiply", "divide", "modulo",
        "eq", "ne", "lt", "lte", "gt", "gte", "and", "or",
      ];
      if (typeof node.operator !== "string" || !operators.includes(node.operator as BinaryOperator)) {
        throw new ExpressionError("INVALID_EXPRESSION", "Unsupported binary operator");
      }
      validateNode(model, node.left, depth + 1, budget);
      validateNode(model, node.right, depth + 1, budget);
      return;
    }
    case "conditional":
      validateNode(model, node.condition, depth + 1, budget);
      validateNode(model, node.then, depth + 1, budget);
      validateNode(model, node.otherwise, depth + 1, budget);
      return;
    case "call": {
      if (typeof node.name !== "string" || !Object.prototype.hasOwnProperty.call(functionArity, node.name)) {
        throw new ExpressionError("UNKNOWN_FUNCTION", "Function is not in the safe allowlist");
      }
      if (!Array.isArray(node.args) || node.args.length > MAX_ARGUMENTS) {
        throw new ExpressionError("INVALID_ARITY", "Function arguments exceed the allowed limit");
      }
      const [min, max] = functionArity[node.name as SafeFunction];
      if (node.args.length < min || node.args.length > max) {
        throw new ExpressionError("INVALID_ARITY", `Function ${node.name} expects ${min}-${max} arguments`);
      }
      for (const argument of node.args) validateNode(model, argument, depth + 1, budget);
      return;
    }
    default:
      throw new ExpressionError("INVALID_EXPRESSION", `Unknown expression node: ${node.kind}`);
  }
}

export function validateExpression(model: ModelDefinition, expression: unknown): asserts expression is ExpressionNode {
  validateNode(model, expression, 0, { nodes: 0 });
}

function asNumber(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new ExpressionError("INVALID_OPERAND", "Expected a finite number");
  }
  return value;
}

function asString(value: unknown): string {
  if (typeof value !== "string" || value.length > MAX_STRING_LENGTH) {
    throw new ExpressionError("INVALID_OPERAND", "Expected a bounded string");
  }
  return value;
}

function finiteResult(value: number): number {
  if (!Number.isFinite(value)) throw new ExpressionError("INVALID_OPERAND", "Numeric result is outside the supported range");
  return value;
}

function asDate(value: unknown): Date {
  const date = value instanceof Date ? value : typeof value === "string" ? new Date(value) : null;
  if (!date || !Number.isFinite(date.getTime())) throw new ExpressionError("INVALID_OPERAND", "Expected a valid date");
  return date;
}

function compare(left: unknown, right: unknown): number {
  if (typeof left === "number" && typeof right === "number") return left - right;
  if (typeof left === "string" && typeof right === "string") return left.localeCompare(right);
  if ((left instanceof Date || typeof left === "string") && (right instanceof Date || typeof right === "string")) {
    return asDate(left).getTime() - asDate(right).getTime();
  }
  throw new ExpressionError("INVALID_OPERAND", "Comparison operands must have compatible scalar types");
}

export function evaluateExpression(
  model: ModelDefinition,
  expression: unknown,
  record: Readonly<Record<string, unknown>>,
): unknown {
  validateExpression(model, expression);

  const evaluate = (node: ExpressionNode): unknown => {
    switch (node.kind) {
      case "literal": return node.value;
      case "field": return record[node.name];
      case "unary": {
        const operand = evaluate(node.operand);
        if (node.operator === "not") {
          if (typeof operand !== "boolean") throw new ExpressionError("INVALID_OPERAND", "not expects a boolean");
          return !operand;
        }
        return finiteResult(-asNumber(operand));
      }
      case "binary": {
        const left = evaluate(node.left);
        if (node.operator === "and") {
          if (typeof left !== "boolean") throw new ExpressionError("INVALID_OPERAND", "and expects booleans");
          return left && requireBoolean(evaluate(node.right));
        }
        if (node.operator === "or") {
          if (typeof left !== "boolean") throw new ExpressionError("INVALID_OPERAND", "or expects booleans");
          return left || requireBoolean(evaluate(node.right));
        }
        const right = evaluate(node.right);
        switch (node.operator) {
          case "add": return finiteResult(asNumber(left) + asNumber(right));
          case "subtract": return finiteResult(asNumber(left) - asNumber(right));
          case "multiply": return finiteResult(asNumber(left) * asNumber(right));
          case "divide":
            if (asNumber(right) === 0) throw new ExpressionError("DIVISION_BY_ZERO", "Division by zero");
            return finiteResult(asNumber(left) / asNumber(right));
          case "modulo":
            if (asNumber(right) === 0) throw new ExpressionError("DIVISION_BY_ZERO", "Modulo by zero");
            return finiteResult(asNumber(left) % asNumber(right));
          case "eq": return left === right;
          case "ne": return left !== right;
          case "lt": return compare(left, right) < 0;
          case "lte": return compare(left, right) <= 0;
          case "gt": return compare(left, right) > 0;
          case "gte": return compare(left, right) >= 0;
        }
      }
      case "conditional":
        return requireBoolean(evaluate(node.condition)) ? evaluate(node.then) : evaluate(node.otherwise);
      case "call": {
        const args = node.args.map(evaluate);
        switch (node.name) {
          case "concat": {
            const result = args.map((value) => value === null || value === undefined ? "" : String(value)).join("");
            return asString(result);
          }
          case "lower": return asString(args[0]).toLocaleLowerCase();
          case "upper": return asString(args[0]).toLocaleUpperCase();
          case "trim": return asString(args[0]).trim();
          case "coalesce": return args.find((value) => value !== null && value !== undefined) ?? null;
          case "round": {
            const value = asNumber(args[0]);
            const precision = args[1] === undefined ? 0 : asNumber(args[1]);
            if (!Number.isInteger(precision) || precision < 0 || precision > 10) {
              throw new ExpressionError("INVALID_OPERAND", "round precision must be an integer from 0 to 10");
            }
            const factor = 10 ** precision;
            return finiteResult(Math.round(value * factor) / factor);
          }
          case "abs": return finiteResult(Math.abs(asNumber(args[0])));
          case "min": return finiteResult(Math.min(...args.map(asNumber)));
          case "max": return finiteResult(Math.max(...args.map(asNumber)));
          case "addDays": {
            const date = asDate(args[0]);
            const days = asNumber(args[1]);
            if (!Number.isSafeInteger(days)) throw new ExpressionError("INVALID_OPERAND", "addDays expects a whole number of days");
            const result = new Date(date.getTime());
            result.setUTCDate(result.getUTCDate() + days);
            if (!Number.isFinite(result.getTime())) throw new ExpressionError("INVALID_OPERAND", "addDays result is outside the supported date range");
            return result;
          }
          case "dateDiffDays": return finiteResult((asDate(args[0]).getTime() - asDate(args[1]).getTime()) / 86_400_000);
        }
      }
    }
  };

  return evaluate(expression);
}

function requireBoolean(value: unknown): boolean {
  if (typeof value !== "boolean") throw new ExpressionError("INVALID_OPERAND", "Expected a boolean");
  return value;
}
