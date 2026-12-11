import Link from "next/link";
import { AlertTriangle, ArrowUpRight, BrainCircuit, FileText, Lightbulb, Sparkles } from "lucide-react";
import { Reveal } from "@/components/reveal";

type Evidence = { id: string; title: string | null; created_at: string | null; status: string | null };
type Recurring = { area: string; category: string; count: number; suggested_action: string; reports: Evidence[] };
type DuplicateCluster = { title: string; area: string; category: string; count: number; match_rule: string; reports: Evidence[] };
type Emerging = { area: string; category: string; recent_count: number; previous_count: number; change: number; recent_reports: Evidence[]; historical_reports: Evidence[] };
type AiSuggestion = {
  report_id: string;
  title: string | null;
  created_at: string | null;
  category: string | null;
  reported_priority: string | null;
  ai_suggested_category: string | null;
  ai_suggested_priority: string | null;
  ai_key_issue: string | null;
  ai_summary: string | null;
  ai_analysis_note: string | null;
  ai_suggested_action: string | null;
  ai_explanation: string | null;
  ai_analysis_source: string | null;
};
export type CivicIntelligenceData = { report_count: number; recurring_patterns: Recurring[]; duplicate_clusters: DuplicateCluster[]; emerging_patterns: Emerging[]; ai_suggestions: AiSuggestion[] };

function date(value: string | null) {
  if (!value) return "Date unavailable";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "Date unavailable" : new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(parsed);
}

function EvidenceLinks({ reports, label }: { reports: Evidence[]; label: string }) {
  return <div className="mt-4"><p className="text-[10px] font-semibold uppercase tracking-[.14em] text-[#718993]">{label}</p>{reports.length ? <ul className="mt-2 flex flex-wrap gap-2">{reports.map((report) => <li key={report.id}><Link href={`/reports/${encodeURIComponent(report.id)}`} title={`${report.title || "Untitled report"} · ${date(report.created_at)}${report.status ? ` · ${report.status}` : ""}`} className="inline-flex max-w-full items-center gap-1 rounded-lg border border-[#dce4e5] bg-white px-3 py-2 text-xs text-[#147b9a] transition hover:border-[#00668c]/40 hover:text-[#00668c]"><span className="max-w-[260px] truncate">{report.title || "Untitled report"}</span><ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true"/></Link></li>)}</ul> : <p className="mt-2 text-xs text-[#91a0a6]">No report links available.</p>}</div>;
}

export function CivicIntelligenceDashboard({ data }: { data: CivicIntelligenceData }) {
  return <div className="space-y-7">
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <article className="app-surface p-5"><p className="text-xs text-[#718993]">Reports analyzed</p><p className="mt-2 text-3xl font-semibold text-[#17394b]">{data.report_count.toLocaleString()}</p></article>
      <article className="app-surface p-5"><p className="text-xs text-[#718993]">Recurring groups</p><p className="mt-2 text-3xl font-semibold text-[#17394b]">{data.recurring_patterns.length.toLocaleString()}</p></article>
      <article className="app-surface p-5"><p className="text-xs text-[#718993]">Exact title clusters</p><p className="mt-2 text-3xl font-semibold text-[#17394b]">{data.duplicate_clusters.length.toLocaleString()}</p></article>
      <article className="app-surface p-5"><p className="text-xs text-[#718993]">Rising area/category counts</p><p className="mt-2 text-3xl font-semibold text-[#17394b]">{data.emerging_patterns.length.toLocaleString()}</p></article>
    </div>

    <section className="grid gap-5 xl:grid-cols-2">
      <div className="space-y-4"><header><p className="eyebrow"><span className="eyebrow-dot"/>Record-based Civic Memory</p><h2 className="mt-2 text-xl font-semibold text-[#17394b]">Recurring area observations</h2><p className="mt-1 text-xs leading-5 text-[#718993]">Groups use reported area and category, with the latest records linked as evidence.</p></header>
        {data.recurring_patterns.length ? data.recurring_patterns.map((pattern, index) => <Reveal key={`${pattern.area}-${pattern.category}`} delay={Math.min(index, 4) * 45}><article className="app-surface p-5"><div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold text-[#17394b]">{pattern.category}</h3><p className="mt-1 text-sm text-[#617986]">{pattern.area}</p></div><span className="shrink-0 rounded-full bg-[#e8f2f5] px-2.5 py-1 text-xs font-semibold text-[#186783]">{pattern.count} reports</span></div><div className="mt-4 flex gap-2 rounded-lg bg-[#f7f9f8] p-3"><Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#98751e]" aria-hidden="true"/><p className="text-xs leading-5 text-[#617986]"><strong className="font-semibold text-[#48606e]">Rules-based review suggestion:</strong> {pattern.suggested_action}</p></div><EvidenceLinks reports={pattern.reports} label="Supporting reports"/></article></Reveal>) : <div className="app-surface p-5 text-sm text-[#718993]">No repeated area/category groups are present in the reports.</div>}
      </div>

      <div className="space-y-4"><header><p className="eyebrow"><span className="eyebrow-dot"/>Deterministic matching</p><h2 className="mt-2 text-xl font-semibold text-[#17394b]">Potential duplicate clusters</h2><p className="mt-1 text-xs leading-5 text-[#718993]">These records share the same normalized title, area, and category. This exact-match rule is not an AI decision.</p></header>
        {data.duplicate_clusters.length ? data.duplicate_clusters.map((cluster, index) => <Reveal key={`${cluster.title}-${cluster.area}-${cluster.category}`} delay={Math.min(index, 4) * 45}><article className="app-surface p-5"><div className="flex items-start gap-3"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#98751e]" aria-hidden="true"/><div className="min-w-0 flex-1"><h3 className="font-semibold text-[#17394b]">{cluster.title}</h3><p className="mt-1 text-sm text-[#617986]">{cluster.area} · {cluster.category}</p><p className="mt-2 text-xs text-[#718993]">{cluster.count} reports · {cluster.match_rule}</p><EvidenceLinks reports={cluster.reports} label="Review each original report"/></div></div></article></Reveal>) : <div className="app-surface p-5 text-sm text-[#718993]">No exact title/area/category clusters were found.</div>}
      </div>
    </section>

    <section className="app-surface p-5 sm:p-6"><div className="flex items-start gap-3"><ArrowUpRight className="mt-1 h-5 w-5 text-[#00668c]" aria-hidden="true"/><div><p className="eyebrow eyebrow-muted">30-day comparison</p><h2 className="mt-1 text-lg font-semibold text-[#17394b]">Emerging report patterns</h2><p className="mt-1 text-xs leading-5 text-[#718993]">Groups need at least 3 recent reports and a higher count than the prior 30 days. Counts show change, not cause or prediction.</p></div></div>
      {data.emerging_patterns.length ? <div className="mt-4 grid gap-3 md:grid-cols-2">{data.emerging_patterns.map((pattern, index) => <Reveal key={`${pattern.area}-${pattern.category}`} delay={Math.min(index, 4) * 40}><article className="rounded-xl border border-[#dce4e5] bg-[#f9fbfa] p-4"><div className="flex justify-between gap-3"><div><h3 className="text-sm font-semibold text-[#17394b]">{pattern.category} · {pattern.area}</h3><p className="mt-1 text-xs text-[#718993]">Prior 30 days: {pattern.previous_count} · Recent 30 days: {pattern.recent_count}</p></div><span className="h-fit rounded-full bg-[#e7f5ef] px-2.5 py-1 text-xs font-semibold text-[#216f56]">+{pattern.change}</span></div><div className="mt-3 grid gap-3 sm:grid-cols-2"><EvidenceLinks reports={pattern.historical_reports} label="Prior evidence"/><EvidenceLinks reports={pattern.recent_reports} label="Recent evidence"/></div></article></Reveal>)}</div> : <p className="mt-4 rounded-lg bg-[#f6f8f7] p-4 text-sm text-[#718993]">No area/category count met the threshold and increased in the latest 30-day period.</p>}
    </section>

    <section><header className="mb-4 flex items-start gap-3"><BrainCircuit className="mt-1 h-5 w-5 text-[#00668c]" aria-hidden="true"/><div><p className="eyebrow eyebrow-muted">Model-assisted, human-reviewed</p><h2 className="mt-1 text-xl font-semibold text-[#17394b]">Report intelligence suggestions</h2><p className="mt-1 text-xs leading-5 text-[#718993]">These are model or demo fallback suggestions for review. No confidence scores are shown because they have not been calibrated.</p></div></header>
      {data.ai_suggestions.length ? <div className="grid gap-4 lg:grid-cols-2">{data.ai_suggestions.map((suggestion, index) => <Reveal key={suggestion.report_id} delay={Math.min(index, 4) * 40}><article className="app-surface p-5"><div className="flex flex-wrap items-center justify-between gap-2"><p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#00668c]"><Sparkles className="h-3.5 w-3.5" aria-hidden="true"/>{suggestion.ai_analysis_source === "openai" ? "AI model suggestion" : "Rule-based demo suggestion"}</p><time className="text-[10px] text-[#91a0a6]">{date(suggestion.created_at)}</time></div><h3 className="mt-3 text-base font-semibold text-[#17394b]">{suggestion.ai_key_issue || suggestion.title || "Untitled report"}</h3><p className="mt-1 text-xs text-[#718993]">{suggestion.title} · {suggestion.category || "Category unassigned"}{suggestion.reported_priority ? ` · Reported urgency ${suggestion.reported_priority}` : ""}</p>{suggestion.ai_analysis_note ? <p className="mt-3 rounded-lg bg-[#f7f2e5] p-3 text-xs leading-5 text-[#765e2a]">{suggestion.ai_analysis_note}</p> : null}<div className="mt-3 flex flex-wrap gap-2">{suggestion.ai_suggested_category ? <span className="rounded-full bg-[#edf2f2] px-2.5 py-1 text-xs text-[#48606e]">Suggested category: {suggestion.ai_suggested_category}</span> : null}{suggestion.ai_suggested_priority ? <span className="rounded-full bg-[#edf2f2] px-2.5 py-1 text-xs text-[#48606e]">Suggested priority: {suggestion.ai_suggested_priority}</span> : null}</div>{suggestion.ai_summary ? <p className="mt-3 text-sm leading-6 text-[#48606e]">{suggestion.ai_summary}</p> : null}{suggestion.ai_explanation ? <p className="mt-3 text-xs leading-5 text-[#617986]"><strong className="font-semibold text-[#17394b]">Evidence basis:</strong> {suggestion.ai_explanation}</p> : null}{suggestion.ai_suggested_action ? <p className="mt-3 rounded-lg border-l-2 border-[#43b7c5] bg-[#f7f9f8] p-3 text-xs leading-5 text-[#48606e]"><strong>Suggested administrative action:</strong> {suggestion.ai_suggested_action}</p> : null}<Link href={`/reports/${encodeURIComponent(suggestion.report_id)}`} className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#147b9a] hover:text-[#00668c]">Review source report and administrator decisions<FileText className="h-3.5 w-3.5" aria-hidden="true"/></Link></article></Reveal>)}</div> : <div className="app-surface p-5 text-sm text-[#718993]">No report analysis suggestions are available yet.</div>}
    </section>

    <p className="text-xs leading-5 text-[#91a0a6]">Every observation above is tied to submitted reports. Exact-title groups and count comparisons are statistical rules; the model-assisted section is labeled separately. Verify source reports before taking action.</p>
  </div>;
}
