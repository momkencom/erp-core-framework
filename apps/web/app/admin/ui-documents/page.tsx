"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type DocumentSummary = {
  id: string;
  module: string;
  documentKey: string;
  version: number;
  status: "DRAFT" | "VALIDATED" | "PUBLISHED" | "ARCHIVED";
  checksum: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

type UIDocumentRecord = DocumentSummary & { definition: unknown };

const copy = {
  ar: {
    title: "إدارة مستندات الواجهات", subtitle: "إدارة صفحات ERP المعرّفة بالبيانات ونشر إصداراتها.",
    refresh: "تحديث", create: "مسودة جديدة", module: "الوحدة", key: "مفتاح المستند",
    select: "اختر مستندًا", definition: "تعريف الصفحة (JSON)", save: "حفظ المسودة",
    validate: "التحقق", publish: "نشر", versions: "الإصدار", status: "الحالة",
    empty: "لا توجد مستندات بعد.", loading: "جارٍ التحميل…", loadError: "تعذر تحميل المستندات.",
    history: "سجل الإصدارات", rollback: "استعادة كمسودة", rollbackDone: "تم إنشاء مسودة من الإصدار المحدد.",
    saved: "تم حفظ المسودة.", validated: "اجتاز المستند التحقق.", published: "تم نشر الإصدار.",
    invalidJson: "تعريف JSON غير صالح.", required: "الوحدة والمفتاح مطلوبان.",
    newHelp: "أدخل تعريف UIDocument كاملًا. يجب أن تتطابق module و key مع الحقول أعلاه.",
    auth: "يلزم تسجيل الدخول وامتلاك صلاحية ui.documents.read لإدارة المستندات.",
    saveError: "تعذر تنفيذ العملية.", noSelection: "اختر مستندًا من القائمة لعرض تعريفه.",
    draft: "مسودة", validatedStatus: "تم التحقق", publishedStatus: "منشور", archived: "مؤرشف",
  },
  en: {
    title: "UI document administration", subtitle: "Manage data-driven ERP pages and publish versioned documents.",
    refresh: "Refresh", create: "New draft", module: "Module", key: "Document key",
    select: "Select a document", definition: "Page definition (JSON)", save: "Save draft",
    validate: "Validate", publish: "Publish", versions: "Version", status: "Status",
    empty: "No documents yet.", loading: "Loading…", loadError: "Could not load documents.",
    history: "Version history", rollback: "Restore as draft", rollbackDone: "A draft was created from the selected version.",
    saved: "Draft saved.", validated: "Document validation passed.", published: "Version published.",
    invalidJson: "The JSON definition is invalid.", required: "Module and document key are required.",
    newHelp: "Enter a complete UIDocument definition. Its module and key must match the fields above.",
    auth: "Sign in and ensure ui.documents.read permission is granted to administer documents.",
    saveError: "The operation failed.", noSelection: "Choose a document to inspect its definition.",
    draft: "Draft", validatedStatus: "Validated", publishedStatus: "Published", archived: "Archived",
  },
} as const;

function statusLabel(status: DocumentSummary["status"], t: (typeof copy)[keyof typeof copy]) {
  return status === "DRAFT" ? t.draft : status === "VALIDATED" ? t.validatedStatus :
    status === "PUBLISHED" ? t.publishedStatus : t.archived;
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    credentials: "same-origin",
    cache: "no-store",
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { message?: string | { message?: string } } | null;
    const message = typeof payload?.message === "string" ? payload.message :
      typeof payload?.message?.message === "string" ? payload.message.message : `HTTP ${response.status}`;
    throw new Error(message);
  }
  return response.json() as Promise<T>;
}

export default function UIDocumentsAdminPage() {
  const [locale, setLocale] = useState<"ar" | "en">("ar");
  const t = copy[locale];
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [selected, setSelected] = useState<UIDocumentRecord | null>(null);
  const [moduleName, setModuleName] = useState("core");
  const [documentKey, setDocumentKey] = useState("new_page");
  const [definitionText, setDefinitionText] = useState("");
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async (preferredId?: string) => {
    setLoading(true);
    setError("");
    try {
      const rows = await api<DocumentSummary[]>("/ui/documents");
      setDocuments(rows);
      const nextId = preferredId ?? (rows.some((row) => row.id === selectedId) ? selectedId : rows[0]?.id ?? "");
      setSelectedId(nextId);
      if (nextId) {
        const record = await api<UIDocumentRecord>(`/ui/documents/${encodeURIComponent(nextId)}`);
        setSelected(record);
        setDefinitionText(JSON.stringify(record.definition, null, 2));
        setModuleName(record.module);
        setDocumentKey(record.documentKey);
      } else {
        setSelected(null);
        setDefinitionText("");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t.loadError);
    } finally {
      setLoading(false);
    }
  }, [selectedId, t.loadError]);

  useEffect(() => { void refresh(); }, []);

  const selectedSummary = useMemo(
    () => documents.find((document) => document.id === selectedId) ?? null,
    [documents, selectedId],
  );

  async function selectDocument(id: string) {
    setSelectedId(id);
    setCreating(false);
    setError("");
    setNotice("");
    try {
      const record = await api<UIDocumentRecord>(`/ui/documents/${encodeURIComponent(id)}`);
      setSelected(record);
      setDefinitionText(JSON.stringify(record.definition, null, 2));
      setModuleName(record.module);
      setDocumentKey(record.documentKey);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t.loadError);
    }
  }

  function beginCreate() {
    setCreating(true);
    setSelected(null);
    setSelectedId("");
    setError("");
    setNotice("");
    setModuleName("core");
    setDocumentKey("new_page");
    setDefinitionText(JSON.stringify({
      id: "new_page",
      module: "core",
      key: "new_page",
      version: 1,
      locale: "ar-YE",
      title: { ar: "صفحة جديدة", en: "New page" },
      page: { route: "/new-page", layout: "dashboard" },
      permissions: [],
      dataSources: {},
      actions: {},
      nodes: [],
    }, null, 2));
  }

  async function saveDraft() {
    if (!moduleName.trim() || !documentKey.trim()) { setError(t.required); return; }
    let definition: unknown;
    try { definition = JSON.parse(definitionText); }
    catch { setError(t.invalidJson); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      const record = creating
        ? await api<UIDocumentRecord>("/ui/documents", {
            method: "POST",
            body: JSON.stringify({ module: moduleName, documentKey, definition }),
          })
        : await api<UIDocumentRecord>(`/ui/documents/${encodeURIComponent(selectedId)}`, {
            method: "PATCH", body: JSON.stringify({ definition }),
          });
      setCreating(false);
      setNotice(t.saved);
      await refresh(record.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t.saveError);
    } finally { setBusy(false); }
  }

  async function rollbackVersion(version: number) {
    if (!selectedId) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const record = await api<UIDocumentRecord>(`/ui/documents/${encodeURIComponent(selectedId)}/rollback`, {
        method: "POST", body: JSON.stringify({ version }),
      });
      setNotice(t.rollbackDone);
      await refresh(record.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t.saveError);
    } finally { setBusy(false); }
  }

  async function runDocumentAction(action: "validate" | "publish") {
    if (!selectedId) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await api<UIDocumentRecord>(`/ui/documents/${encodeURIComponent(selectedId)}/${action}`, { method: "POST" });
      setNotice(action === "validate" ? t.validated : t.published);
      await refresh(selectedId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t.saveError);
    } finally { setBusy(false); }
  }

  return (
    <main dir={locale === "ar" ? "rtl" : "ltr"} lang={locale} className="min-h-screen bg-slate-950 px-4 py-8 text-slate-100 sm:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <a href="/" className="text-xs font-semibold tracking-[0.2em] text-cyan-300">MOMKEN / ERP CORE</a>
            <h1 className="mt-3 text-3xl font-semibold">{t.title}</h1>
            <p className="mt-2 text-sm text-slate-400">{t.subtitle}</p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setLocale(locale === "ar" ? "en" : "ar")} className="rounded-lg border border-white/15 px-3 py-2 text-sm">{locale === "ar" ? "English" : "العربية"}</button>
            <button type="button" onClick={() => void refresh()} disabled={loading} className="rounded-lg border border-white/15 px-3 py-2 text-sm disabled:opacity-50">{t.refresh}</button>
            <button type="button" onClick={beginCreate} className="rounded-lg bg-cyan-300 px-3 py-2 text-sm font-semibold text-slate-950">{t.create}</button>
          </div>
        </header>

        {error && <div role="alert" className="rounded-lg border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">{error}<p className="mt-1 text-xs text-rose-200/70">{t.auth}</p></div>}
        {notice && <div role="status" className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200">{notice}</div>}

        <div className="grid gap-6 lg:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.6fr)]">
          <aside className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
            <div className="border-b border-white/10 px-4 py-4">
              <h2 className="font-semibold">{t.title}</h2>
              <p className="mt-1 text-xs text-slate-500">{documents.length} documents</p>
            </div>
            {loading ? <p className="p-5 text-sm text-slate-400">{t.loading}</p> :
              documents.length === 0 ? <p className="p-5 text-sm text-slate-500">{t.empty}</p> :
              <ul className="divide-y divide-white/5">
                {documents.map((document) => (
                  <li key={document.id}>
                    <button type="button" onClick={() => void selectDocument(document.id)}
                      aria-current={selectedId === document.id ? "page" : undefined}
                      className={`w-full px-4 py-4 text-start transition hover:bg-white/5 ${selectedId === document.id ? "bg-cyan-300/10" : ""}`}>
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-medium">{document.module}/{document.documentKey}</span>
                        <span className="rounded-full border border-white/10 px-2 py-0.5 text-[11px] text-slate-400">{statusLabel(document.status, t)}</span>
                      </span>
                      <span className="mt-2 block text-xs text-slate-500">{t.versions} {document.version} · {new Date(document.updatedAt).toLocaleDateString(locale)}</span>
                    </button>
                  </li>
                ))}
              </ul>}
          </aside>

          <section className="min-w-0 rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-6">
            {!creating && !selected ? <p className="py-12 text-center text-sm text-slate-500">{t.noSelection}</p> : <>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">{creating ? t.create : `${selected?.module ?? ""} / ${selected?.documentKey ?? ""}`}</h2>
                {selectedSummary && <span className="text-xs text-slate-400">{t.versions} {selectedSummary.version} · {statusLabel(selectedSummary.status, t)}</span>}
              </div>
              {!creating && selected && <section className="mb-5 rounded-xl border border-white/10 p-4">
                <h3 className="mb-3 text-sm font-semibold">{t.history}</h3>
                <ul className="space-y-2">
                  {documents.filter((item) => item.module === selected.module && item.documentKey === selected.documentKey)
                    .sort((a, b) => b.version - a.version).map((item) => (
                      <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/[0.03] px-3 py-2 text-xs">
                        <span>v{item.version} · {statusLabel(item.status, t)} · {new Date(item.updatedAt).toLocaleString(locale)}</span>
                        <div className="flex gap-2">
                          <button type="button" onClick={() => void selectDocument(item.id)} className="text-cyan-200 underline">{t.select}</button>
                          {(item.status === "PUBLISHED" || item.status === "ARCHIVED") && <button type="button" disabled={busy} onClick={() => void rollbackVersion(item.version)} className="text-amber-200 underline disabled:opacity-50">{t.rollback}</button>}
                        </div>
                      </li>
                    ))}
                </ul>
              </section>}
              <div className="mb-4 grid gap-3 sm:grid-cols-2">
                <label className="text-sm text-slate-300">{t.module}
                  <input value={moduleName} onChange={(event) => setModuleName(event.target.value)} disabled={!creating}
                    className="mt-2 w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-cyan-300 disabled:opacity-60" />
                </label>
                <label className="text-sm text-slate-300">{t.key}
                  <input value={documentKey} onChange={(event) => setDocumentKey(event.target.value)} disabled={!creating}
                    className="mt-2 w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-cyan-300 disabled:opacity-60" />
                </label>
              </div>
              {creating && <p className="mb-3 text-xs text-slate-500">{t.newHelp}</p>}
              <label className="block text-sm font-medium text-slate-300">{t.definition}
                <textarea value={definitionText} onChange={(event) => setDefinitionText(event.target.value)}
                  spellCheck={false} rows={24} className="mt-2 w-full rounded-xl border border-white/15 bg-slate-900 p-4 font-mono text-xs leading-6 text-cyan-100 outline-none focus:border-cyan-300" />
              </label>
              <div className="mt-4 flex flex-wrap gap-2">
                {(creating || selected?.status === "DRAFT") && <button type="button" disabled={busy} onClick={() => void saveDraft()} className="rounded-lg bg-cyan-300 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50">{busy ? t.loading : t.save}</button>}
                {!creating && selected?.status === "DRAFT" && <button type="button" disabled={busy} onClick={() => void runDocumentAction("validate")} className="rounded-lg border border-amber-300/30 px-4 py-2 text-sm text-amber-200 disabled:opacity-50">{t.validate}</button>}
                {!creating && selected?.status === "VALIDATED" && <button type="button" disabled={busy} onClick={() => void runDocumentAction("publish")} className="rounded-lg bg-emerald-400 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50">{t.publish}</button>}
              </div>
            </>}
          </section>
        </div>
      </div>
    </main>
  );
}
