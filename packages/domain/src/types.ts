export type DomainOperator =
  | "eq"
  | "ne"
  | "lt"
  | "lte"
  | "gt"
  | "gte"
  | "in"
  | "notIn"
  | "contains"
  | "startsWith"
  | "endsWith"
  | "isNull";

export interface PredicateNode {
  readonly kind: "predicate";
  readonly field: string;
  readonly operator: DomainOperator;
  readonly value?: unknown;
}

export interface AndNode {
  readonly kind: "and";
  readonly terms: readonly DomainNode[];
}

export interface OrNode {
  readonly kind: "or";
  readonly terms: readonly DomainNode[];
}

export interface NotNode {
  readonly kind: "not";
  readonly term: DomainNode;
}

export type DomainNode = PredicateNode | AndNode | OrNode | NotNode;

export interface DomainScope {
  readonly tenantId?: string;
  readonly branchId?: string;
}

export interface CompiledDomain {
  readonly sql: string;
  readonly params: readonly unknown[];
}

export type DomainErrorCode =
  | "INVALID_DOMAIN"
  | "DOMAIN_TOO_COMPLEX"
  | "UNKNOWN_FIELD"
  | "UNFILTERABLE_FIELD"
  | "UNSUPPORTED_OPERATOR"
  | "INVALID_VALUE"
  | "MISSING_TENANT_SCOPE"
  | "INVALID_BRANCH_SCOPE"
  | "INVALID_SQL_ALIAS";

export class DomainError extends Error {
  constructor(readonly code: DomainErrorCode, message: string) {
    super(message);
    this.name = "DomainError";
  }
}
