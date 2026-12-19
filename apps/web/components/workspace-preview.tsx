"use client";

import { useState } from "react";
import type { UIDocument } from "@momken/ui-contracts";
import { UIDocumentRenderer } from "./ui-document-renderer";

const grantedPermissions = new Set(["school.student.read"]);

export function WorkspacePreview({
  document,
  students,
}: {
  readonly document: UIDocument;
  readonly students: readonly Readonly<Record<string, string>>[];
}) {
  const [lastAction, setLastAction] = useState<string | null>(null);
  return (
    <div className="space-y-6">
      <nav className="flex items-center justify-between border-b border-white/10 pb-5">
        <a href="/" className="text-sm font-semibold tracking-[0.18em] text-cyan-300">MOMKEN / ERP CORE</a>
        <span className="rounded-full border border-white/15 px-3 py-1 text-xs text-slate-300">UI RENDERER PREVIEW</span>
      </nav>
      <UIDocumentRenderer
        document={document}
        dataSources={{ students }}
        grantedPermissions={grantedPermissions}
        onAction={(actionKey) => setLastAction(actionKey)}
      />
      {lastAction && (
        <p role="status" className="rounded-lg border border-cyan-300/20 bg-cyan-300/10 px-4 py-3 text-sm text-cyan-100">
          تم استدعاء الإجراء المسجل: {lastAction}. لم يتم إرسال طلب إلى API.
        </p>
      )}
    </div>
  );
}
