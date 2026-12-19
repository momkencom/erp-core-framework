export type ExpressionLiteral = string | number | boolean | null;

export type UnaryOperator = "not" | "negate";
export type BinaryOperator =
  | "add" | "subtract" | "multiply" | "divide" | "modulo"
  | "eq" | "ne" | "lt" | "lte" | "gt" | "gte"
  | "and" | "or";

export type SafeFunction =
  | "concat" | "lower" | "upper" | "trim" | "coalesce"
  | "round" | "abs" | "min" | "max" | "addDays" | "dateDiffDays";

export interface LiteralExpression {
  readonly kind: "literal";
  readonly value: ExpressionLiteral;
}

export interface FieldExpression {
  readonly kind: "field";
  readonly name: string;
}

export interface UnaryExpression {
  readonly kind: "unary";
  readonly operator: UnaryOperator;
  readonly operand: ExpressionNode;
}

export interface BinaryExpression {
  readonly kind: "binary";
  readonly operator: BinaryOperator;
  readonly left: ExpressionNode;
  readonly right: ExpressionNode;
}

export interface ConditionalExpression {
  readonly kind: "conditional";
  readonly condition: ExpressionNode;
  readonly then: ExpressionNode;
  readonly otherwise: ExpressionNode;
}

export interface CallExpression {
  readonly kind: "call";
  readonly name: SafeFunction;
  readonly args: readonly ExpressionNode[];
}

export type ExpressionNode =
  | LiteralExpression
  | FieldExpression
  | UnaryExpression
  | BinaryExpression
  | ConditionalExpression
  | CallExpression;

export type ExpressionErrorCode =
  | "INVALID_EXPRESSION"
  | "EXPRESSION_TOO_COMPLEX"
  | "UNKNOWN_FIELD"
  | "UNSUPPORTED_FIELD"
  | "UNKNOWN_FUNCTION"
  | "INVALID_ARITY"
  | "INVALID_OPERAND"
  | "DIVISION_BY_ZERO";

export class ExpressionError extends Error {
  constructor(readonly code: ExpressionErrorCode, message: string) {
    super(message);
    this.name = "ExpressionError";
  }
}
