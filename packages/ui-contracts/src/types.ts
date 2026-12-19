import type { DomainNode } from "@momken/domain";
import type { LocalizedText } from "@momken/localization";

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export interface UIComponentDescriptor {
  readonly name: string;
  readonly version: number;
  readonly allowedProps: readonly string[];
  readonly slots?: readonly string[];
  readonly requiredPermissions?: readonly string[];
}

export interface DataSourceDescriptor {
  readonly model: string;
  readonly fields: readonly string[];
  readonly domain: DomainNode;
  readonly pageSize?: number;
}

export interface UIActionDescriptor {
  readonly kind: "API_ACTION" | "WORKFLOW_TRANSITION";
  readonly permission: string;
  readonly label: LocalizedText;
  readonly parameters?: Readonly<Record<string, "string" | "number" | "boolean">>;
}

export interface UIComponentNode {
  readonly kind: "component";
  readonly id: string;
  readonly component: string;
  readonly componentVersion: number;
  readonly props?: Readonly<Record<string, JsonValue>>;
  readonly slots?: Readonly<Record<string, readonly UINode[]>>;
  readonly children?: readonly UINode[];
}

export interface UITextNode {
  readonly kind: "text";
  readonly id: string;
  readonly value: LocalizedText;
}

export interface UIFragmentNode {
  readonly kind: "fragment";
  readonly id: string;
  readonly children: readonly UINode[];
}

export type UINode = UIComponentNode | UITextNode | UIFragmentNode;

export interface UIDocument {
  readonly id: string;
  readonly module: string;
  readonly key: string;
  readonly version: number;
  readonly locale: string;
  readonly title: LocalizedText;
  readonly page: {
    readonly route: string;
    readonly layout: "single" | "split" | "dashboard";
  };
  readonly permissions: readonly string[];
  readonly state?: Readonly<Record<string, JsonValue>>;
  readonly resources?: Readonly<Record<string, { readonly kind: "dataSource" | "asset"; readonly reference: string }>>;
  readonly events?: Readonly<Record<string, string>>;
  readonly dataSources: Readonly<Record<string, DataSourceDescriptor>>;
  readonly actions: Readonly<Record<string, UIActionDescriptor>>;
  readonly nodes: readonly UINode[];
  readonly theme?: string;
}

export type UIDocumentStatus = "DRAFT" | "VALIDATED" | "PUBLISHED" | "ARCHIVED";

export class UIContractError extends Error {
  constructor(readonly code: "INVALID_COMPONENT" | "DUPLICATE_COMPONENT" | "REGISTRY_SEALED", message: string) {
    super(message);
    this.name = "UIContractError";
  }
}
