"use client";

import { useCallback, useEffect, useState } from "react";

type NavigationItem = {
  id: string; key: string; parentId: string | null; label: unknown; icon: string | null;
  route: string | null; sortOrder: number; requiredPermissions: string[]; isActive: boolean;
};
type Theme = { id: string; key: string; tokens: Record<string, string>; version: number };
type Preferences = { locale: string; themeKey: string | null; direction: "AUTO" | "LTR" | "RTL"; density: string } | null;
type Tab = "navigation" | "themes" | "preferences";

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init, credentials: "same-origin", cache: "no-store",
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { message?: string } | null;
    throw new Error(body?.message ?? `HTTP ${response.status}`);
  }
  return response.json() as Promise<T>;
}

const labels = {
  ar: {
    title: "إعدادات منصة الواجهات", navigation: "التنقل", themes: "الثيمات", preferences: "التفضيلات",
    module: "الوحدة", load: "تحميل", save: "حفظ التغييرات", key: "المفتاح", label: "التسمية",
    route: "المسار", icon: "الأيقونة", parent: "المفتاح الأب", permissions: "الصلاحيات (مفصولة بفواصل)",
    order: "الترتيب", active: "نشط", add: "إضافة عنصر", themeKey: "مفتاح الثيم",
    tokens: "رموز التصميم (JSON)", locale: "اللغة", direction: "الاتجاه", density: "كثافة العرض",
    auto: "تلقائي", ltr: "من اليسار لليمين", rtl: "من اليمين لليسار", compact: "مضغوط",
    comfortable: "مريح", spacious: "واسع", saved: "تم الحفظ بنجاح.", loading: "جارٍ التحميل…",
    error: "تعذر إكمال العملية.", help: "تُطبق صلاحيات الوصول على الخادم، وتظل المؤسسة الحالية محددة من جلسة الدخول.",
  },
  en: {
    title: "UI platform settings", navigation: "Navigation", themes: "Themes", preferences: "Preferences",
    module: "Module", load: "Load", save: "Save changes", key: "Key", label: "Label",
    route: "Route", icon: "Icon", parent: "Parent key", permissions: "Permissions (comma separated)",
    order: "Order", active: "Active", add: "Add item", themeKey: "Theme key",
    tokens: "Design tokens (JSON)", locale: "Locale", direction: "Direction", density: "Density",
    auto: "Automatic", ltr: "Left to right", rtl: "Right to left", compact: "Compact",
    comfortable: "Comfortable", spacious: "Spacious", saved: "Changes saved.", loading: "Loading…",
    error: "The operation could not be completed.", help: "Access permissions are enforced by the API; tenant context comes from the authenticated session.",
  },
} as const;

export default function UIPlatformSettingsPage() {
  const [locale, setLocale] = useState<"ar" | "en">("ar");
  const t = labels[locale];
  const [tab, setTab] = useState<Tab>("navigation");
  const [moduleName, setModuleName] = useState("core");
  const [navigation, setNavigation] = useState<NavigationItem[]>([]);
  const [themes, setThemes] = useState<Theme[]>([]);
  const [themeKey, setThemeKey] = useState("default");
  const [tokensText, setTokensText] = useState('{"color-primary":"#0891b2","color-surface":"#0f172a","radius-card":"12px"}');
  const [preferences, setPreferences] = useState<NonNullable<Preferences>>({ locale: "ar", themeKey: null, direction: "AUTO", density: "comfortable" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setBusy(true); setError("");
    try {
      const [nav, themeRows, prefs] = await Promise.all([
        api<NavigationItem[]>(`/ui/navigation/admin?module=${encodeURIComponent(moduleName)}`),
        api<Theme[]>("/ui/themes"),
        api<Preferences>("/ui/preferences"),
      ]);
      setNavigation(nav);
      setThemes(themeRows);
      if (themeRows[0]) {
        setThemeKey(themeRows[0].key);
        setTokensText(JSON.stringify(themeRows[0].tokens, null, 2));
      }
      if (prefs) setPreferences(prefs);
    } catch (cause) { setError(cause instanceof Error ? cause.message : t.error); }
    finally { setBusy(false); }
  }, [moduleName, t.error]);

  useEffect(() => { void load(); }, []);

  function updateItem(index: number, patch: Partial<NavigationItem>) {
    setNavigation((items) => items.map((item, i) => i === index ? { ...item, ...patch } : item));
  }

  async function saveNavigation() {
    setBusy(true); setError(""); setNotice("");
    try {
      const keyById = new Map(navigation.map((item) => [item.id, item.key]));
      const items = navigation.map((item) => ({
        key: item.key, parentKey: item.parentId ? keyById.get(item.parentId) ?? null : null,
        label: item.label, icon: item.icon, route: item.route, sortOrder: item.sortOrder,
        requiredPermissions: item.requiredPermissions, isActive: item.isActive,
      }));
      await api("/ui/navigation", { method: "PUT", body: JSON.stringify({ module: moduleName, items }) });
      setNotice(t.saved); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : t.error); }
    finally { setBusy(false); }
  }

  async function saveTheme() {
    let tokens: Record<string, string>;
    try {
      const parsed: unknown = JSON.parse(tokensText);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
      tokens = parsed as Record<string, string>;
    } catch { setError("Invalid theme JSON"); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      await api(`/ui/themes/${encodeURIComponent(themeKey)}`, { method: "POST", body: JSON.stringify({ tokens }) });
      setNotice(t.saved); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : t.error); }
    finally { setBusy(false); }
  }

  async function savePreferences() {
    setBusy(true); setError(""); setNotice("");
    try {
      const saved = await api<NonNullable<Preferences>>("/ui/preferences", { method: "PATCH", body: JSON.stringify(preferences) });
      setPreferences(saved); setNotice(t.saved);
    } catch (cause) { setError(cause instanceof Error ? cause.message : t.error); }
    finally { setBusy(false); }
  }

  const inputClass = "w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-cyan-300";
  const fieldClass = "block space-y-2 text-sm text-slate-300";

  return <main dir={locale === "ar" ? "rtl" : "ltr"} lang={locale} className="min-h-screen bg-slate-950 px-4 py-8 text-slate-100 sm:px-8">
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div><a href="/" className="text-xs font-semibold tracking-[0.2em] text-cyan-300">MOMKEN / ERP CORE</a>
          <h1 className="mt-3 text-3xl font-semibold">{t.title}</h1><p className="mt-2 text-sm text-slate-400">{t.help}</p></div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setLocale(locale === "ar" ? "en" : "ar")} className="rounded-lg border border-white/15 px-3 py-2 text-sm">{locale === "ar" ? "English" : "العربية"}</button>
          <button type="button" onClick={() => void load()} disabled={busy} className="rounded-lg border border-white/15 px-3 py-2 text-sm">{t.load}</button>
        </div>
      </header>
      {error && <div role="alert" className="rounded-lg border border-rose-400/30 bg-rose-400/10 p-3 text-sm text-rose-200">{error}</div>}
      {notice && <div role="status" className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 p-3 text-sm text-emerald-200">{notice}</div>}
      <nav className="flex flex-wrap gap-2" aria-label={t.title}>
        {(["navigation", "themes", "preferences"] as const).map((name) => <button key={name} type="button" onClick={() => setTab(name)}
          aria-pressed={tab === name} className={`rounded-lg px-4 py-2 text-sm ${tab === name ? "bg-cyan-300 font-semibold text-slate-950" : "border border-white/15 text-slate-300"}`}>{t[name]}</button>)}
      </nav>

      {tab === "navigation" && <section className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-6">
        <div className="flex flex-wrap items-end gap-3"><label className={fieldClass}>{t.module}<input className={inputClass} value={moduleName} onChange={(e) => setModuleName(e.target.value)} /></label>
          <button type="button" onClick={() => void load()} className="rounded-lg border border-white/15 px-4 py-2 text-sm">{t.load}</button>
          <button type="button" onClick={() => setNavigation((items) => [...items, { id: `new-${items.length}`, key: "new_item", parentId: null, label: { ar: "عنصر جديد", en: "New item" }, icon: null, route: "/", sortOrder: items.length, requiredPermissions: [], isActive: true }])} className="rounded-lg border border-cyan-300/40 px-4 py-2 text-sm text-cyan-200">{t.add}</button>
        </div>
        {navigation.map((item, index) => <div key={item.id} className="grid gap-3 rounded-xl border border-white/10 p-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className={fieldClass}>{t.key}<input className={inputClass} value={item.key} onChange={(e) => updateItem(index, { key: e.target.value })} /></label>
          <label className={fieldClass}>{t.label}<input className={inputClass} value={typeof item.label === "string" ? item.label : JSON.stringify(item.label)} onChange={(e) => updateItem(index, { label: e.target.value })} /></label>
          <label className={fieldClass}>{t.route}<input className={inputClass} value={item.route ?? ""} onChange={(e) => updateItem(index, { route: e.target.value || null })} /></label>
          <label className={fieldClass}>{t.icon}<input className={inputClass} value={item.icon ?? ""} onChange={(e) => updateItem(index, { icon: e.target.value || null })} /></label>
          <label className={fieldClass}>{t.parent}<select className={inputClass} value={item.parentId ?? ""} onChange={(e) => updateItem(index, { parentId: e.target.value || null })}><option value="">—</option>{navigation.filter((candidate) => candidate.id !== item.id).map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.key}</option>)}</select></label>
          <label className={fieldClass}>{t.permissions}<input className={inputClass} value={item.requiredPermissions.join(", ")} onChange={(e) => updateItem(index, { requiredPermissions: e.target.value.split(",").map((v) => v.trim()).filter(Boolean) })} /></label>
          <label className={fieldClass}>{t.order}<input type="number" className={inputClass} value={item.sortOrder} onChange={(e) => updateItem(index, { sortOrder: Number(e.target.value) })} /></label>
          <label className="flex items-center gap-2 text-sm text-slate-300"><input type="checkbox" checked={item.isActive} onChange={(e) => updateItem(index, { isActive: e.target.checked })} />{t.active}</label>
          <button type="button" onClick={() => setNavigation((items) => items.filter((_, i) => i !== index))} className="text-start text-sm text-rose-300">Remove</button>
        </div>)}
        <button type="button" disabled={busy} onClick={() => void saveNavigation()} className="rounded-lg bg-cyan-300 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50">{busy ? t.loading : t.save}</button>
      </section>}

      {tab === "themes" && <section className="grid gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:grid-cols-2 sm:p-6">
        <label className={fieldClass}>{t.themeKey}<input className={inputClass} value={themeKey} onChange={(e) => setThemeKey(e.target.value)} /></label>
        <label className={fieldClass}>{t.themes}<select className={inputClass} value={themeKey} onChange={(e) => { const key = e.target.value; setThemeKey(key); const theme = themes.find((v) => v.key === key); if (theme) setTokensText(JSON.stringify(theme.tokens, null, 2)); }}>{themes.map((theme) => <option key={theme.id} value={theme.key}>{theme.key} · v{theme.version}</option>)}</select></label>
        <label className={`${fieldClass} sm:col-span-2`}>{t.tokens}<textarea rows={18} spellCheck={false} className={`${inputClass} font-mono text-xs leading-6`} value={tokensText} onChange={(e) => setTokensText(e.target.value)} /></label>
        <button type="button" disabled={busy} onClick={() => void saveTheme()} className="w-fit rounded-lg bg-cyan-300 px-4 py-2 text-sm font-semibold text-slate-950">{t.save}</button>
      </section>}

      {tab === "preferences" && <section className="grid gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:grid-cols-2 sm:p-6">
        <label className={fieldClass}>{t.locale}<select className={inputClass} value={preferences.locale} onChange={(e) => setPreferences((p) => ({ ...p, locale: e.target.value }))}><option value="ar">العربية</option><option value="en">English</option></select></label>
        <label className={fieldClass}>{t.direction}<select className={inputClass} value={preferences.direction} onChange={(e) => setPreferences((p) => ({ ...p, direction: e.target.value as "AUTO" | "LTR" | "RTL" }))}><option value="AUTO">{t.auto}</option><option value="LTR">{t.ltr}</option><option value="RTL">{t.rtl}</option></select></label>
        <label className={fieldClass}>{t.density}<select className={inputClass} value={preferences.density} onChange={(e) => setPreferences((p) => ({ ...p, density: e.target.value }))}><option value="compact">{t.compact}</option><option value="comfortable">{t.comfortable}</option><option value="spacious">{t.spacious}</option></select></label>
        <label className={fieldClass}>{t.themes}<select className={inputClass} value={preferences.themeKey ?? ""} onChange={(e) => setPreferences((p) => ({ ...p, themeKey: e.target.value || null }))}><option value="">Default</option>{themes.map((theme) => <option key={theme.id} value={theme.key}>{theme.key}</option>)}</select></label>
        <button type="button" disabled={busy} onClick={() => void savePreferences()} className="w-fit rounded-lg bg-cyan-300 px-4 py-2 text-sm font-semibold text-slate-950">{t.save}</button>
      </section>}
    </div>
  </main>;
}
