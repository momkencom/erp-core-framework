"use client";

import { Fragment, type ReactNode } from "react";
import { createCoreUIComponentRegistry, type JsonValue, type UIDocument, type UINode } from "@momken/ui-contracts";

type Row = Readonly<Record<string, JsonValue>>;
type ActionHandler = (actionKey: string) => void;

export interface UIDocumentRendererProps {
  readonly document: UIDocument;
  readonly dataSources?: Readonly<Record<string, readonly Row[]>>;
  readonly grantedPermissions: ReadonlySet<string>;
  readonly onAction?: ActionHandler;
}

const components = createCoreUIComponentRegistry();

function localized(value: unknown, locale: string): string {
  if (typeof value === "string") return value;
  if (typeof value !== "object" || value === null || Array.isArray(value)) return "";
  const entries = value as Record<string, unknown>;
  const language = locale.split("-")[0];
  const selected = entries[locale] ?? entries[language] ?? entries.en ?? Object.values(entries)[0];
  return typeof selected === "string" ? selected : "";
}

function scalar(value: JsonValue | undefined): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value) ?? "";
}

function safeProps(node: Extract<UINode, { kind: "component" }>): Record<string, JsonValue> | null {
  try {
    const descriptor = components.get(node.component);
    if (descriptor.version !== node.componentVersion) return null;
    const props = node.props ?? {};
    if (Object.keys(props).some((key) => !descriptor.allowedProps.includes(key) || /^on/i.test(key) ||
      ["className", "style", "dangerouslySetInnerHTML", "innerHTML", "outerHTML", "srcDoc"].includes(key))) return null;
    return props as Record<string, JsonValue>;
  } catch {
    return null;
  }
}

export function UIDocumentRenderer({
  document,
  dataSources = {},
  grantedPermissions,
  onAction,
}: UIDocumentRendererProps) {
  const renderNode = (node: UINode, key: string): ReactNode => {
    if (node.kind === "text") {
      return <span key={key}>{localized(node.value, document.locale)}</span>;
    }
    if (node.kind === "fragment") {
      return <Fragment key={key}>{node.children.map((child, index) => renderNode(child, `${node.id}:${index}`))}</Fragment>;
    }

    const props = safeProps(node);
    if (!props) return null;
    const children = node.children?.map((child, index) => renderNode(child, `${node.id}:${index}`));
    const actionKey = typeof props.action === "string" ? props.action : undefined;
    const action = actionKey ? document.actions[actionKey] : undefined;
    const actionAllowed = Boolean(action && grantedPermissions.has(action.permission));

    switch (node.component) {
      case "ui.text": {
        const tone = props.tone === "accent" ? "text-cyan-300" : props.tone === "muted" ? "text-slate-400" : "text-slate-300";
        return <p key={key} className={`text-sm leading-6 ${tone}`}>{localized(props.value, document.locale)}</p>;
      }
      case "ui.card":
        return (
          <section key={key} className="rounded-xl border border-white/10 bg-white/[0.04] p-5">
            {props.title !== undefined && <h2 className="text-base font-semibold text-white">{localized(props.title, document.locale)}</h2>}
            {props.description !== undefined && <p className="mt-2 text-sm text-slate-400">{localized(props.description, document.locale)}</p>}
            {children}
          </section>
        );
      case "ui.stack": {
        const horizontal = props.direction === "horizontal";
        const gap = props.gap === "sm" ? "gap-2" : props.gap === "lg" ? "gap-6" : "gap-4";
        return <div key={key} className={`flex ${horizontal ? "flex-row flex-wrap" : "flex-col"} ${gap}`}>{children}</div>;
      }
      case "ui.button":
        if (!actionAllowed || !actionKey || !action || !onAction) return null;
        return (
          <button key={key} type="button" onClick={() => onAction(actionKey)}
            className={`inline-flex min-h-10 items-center justify-center rounded-lg px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${props.variant === "outline" ? "border border-white/20 text-white hover:bg-white/10" : "bg-cyan-300 text-slate-950 hover:bg-cyan-200"}`}>
            {localized(props.label ?? action.label, document.locale)}
          </button>
        );
      case "ui.table": {
        const sourceKey = typeof props.dataSource === "string" ? props.dataSource : "";
        const source = document.dataSources[sourceKey];
        const rows = dataSources[sourceKey] ?? [];
        const cellPadding = props.compact === true ? "px-3 py-2" : "px-4 py-3";
        if (!source || !document.permissions.every((permission) => grantedPermissions.has(permission))) return null;
        return (
          <div key={key} className="overflow-x-auto rounded-xl border border-white/10">
            <table className="min-w-full divide-y divide-white/10 text-start text-sm">
              <thead className="bg-white/[0.04]">
                <tr>{source.fields.map((field) => <th key={field} scope="col" className={`${cellPadding} text-start font-semibold text-slate-300`}>{field}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {rows.map((row, index) => (
                  <tr key={scalar(row.id) === "—" ? index : scalar(row.id)} className="text-slate-200">
                    {source.fields.map((field) => <td key={field} className={cellPadding}>{scalar(row[field])}</td>)}
                    {actionAllowed && actionKey && onAction && <td className="px-4 py-3"><button type="button" aria-label={localized(action?.label, document.locale)} className="text-cyan-300 underline underline-offset-4" onClick={() => onAction(actionKey)}>{localized(action?.label, document.locale)}</button></td>}
                  </tr>
                ))}
                {rows.length === 0 && <tr><td colSpan={Math.max(source.fields.length, 1)} className={`${cellPadding} py-8 text-center text-slate-500`}>No records</td></tr>}
              </tbody>
            </table>
          </div>
        );
      }
      default:
        return null;
    }
  };

  return <div lang={document.locale} dir={document.locale.startsWith("ar") ? "rtl" : "ltr"} className="space-y-6">
    <header>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">{document.module}</p>
      <h1 className="mt-2 text-2xl font-semibold text-white">{localized(document.title, document.locale)}</h1>
    </header>
    {document.nodes.map((node, index) => renderNode(node, `root:${index}`))}
  </div>;
}
