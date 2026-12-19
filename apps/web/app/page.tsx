import { Activity, Boxes, Database, ShieldCheck } from "lucide-react";
async function getApiStatus() {
  try {
    const apiBase = process.env.API_INTERNAL_URL || "http://localhost:3001";
    const response = await fetch(apiBase + "/api/health", { cache: "no-store" });
    return response.ok ? "API online" : "API unavailable";
  } catch { return "API unreachable"; }
}
export default async function HomePage() {
  const apiStatus = await getApiStatus();
  const cards = [
    { title: "Runtime foundation", detail: "Modular-monolith baseline", icon: Boxes },
    { title: "Data platform", detail: "PostgreSQL with Prisma", icon: Database },
    { title: "Security first", detail: "Identity and policy work follows in the next slice", icon: ShieldCheck },
    { title: "Service health", detail: apiStatus, icon: Activity },
  ];
  return <main className="min-h-screen px-6 py-16 sm:px-10"><div className="mx-auto max-w-6xl">
    <div className="mb-16 flex items-center justify-between"><span className="text-sm font-semibold tracking-[0.24em] text-cyan-300">MOMKEN / ERP CORE</span><a href="/workspace" className="rounded-full border border-cyan-300/30 px-3 py-1 text-xs text-cyan-200 hover:bg-cyan-300/10">Open UI workspace</a></div>
    <section className="max-w-3xl"><p className="mb-5 text-sm font-medium uppercase tracking-[0.28em] text-cyan-300">Enterprise runtime</p><h1 className="text-5xl font-semibold leading-tight tracking-tight sm:text-7xl">One core. <span className="text-cyan-300">Many industries.</span></h1><p className="mt-7 max-w-2xl text-lg leading-8 text-slate-300">A reusable, metadata-driven ERP foundation. School ERP is the first reference application; domain modules remain separate from the runtime.</p></section>
    <section className="mt-16 grid gap-4 sm:grid-cols-2">{cards.map(({ title, detail, icon: Icon }) => <article key={title} className="rounded-2xl border border-white/10 bg-white/[0.04] p-6"><Icon className="mb-8 h-6 w-6 text-cyan-300" aria-hidden="true" /><h2 className="text-lg font-semibold">{title}</h2><p className="mt-2 text-sm leading-6 text-slate-400">{detail}</p></article>)}</section>
    <footer className="mt-16 border-t border-white/10 pt-6 text-xs text-slate-500">Phase 5.2 UI renderer preview · Development environment · Sample data only</footer>
  </div></main>;
}
