"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, CalendarDays, CheckCircle2, FileText, LoaderCircle, RotateCcw, ThumbsUp, Users } from "lucide-react";
import { GeoHeatmap } from "@/components/geo-heatmap";

export type AnalyticsItem = { label: string; count: number };
export type AnalyticsPattern = { area: string; category: string; count: number };
export type EmergingPattern = { area: string; category: string; recent_count: number; previous_count: number; change: number };
export type AnalyticsPoint = { latitude: number; longitude: number; count: number };
export type AnalyticsData = {
  total_reports: number;
  active_reports: number;
  resolved_reports: number;
  awaiting_review_reports: number;
  total_community_votes: number;
  unique_participating_residents: number;
  category_distribution: AnalyticsItem[];
  priority_distribution: AnalyticsItem[];
  status_distribution: AnalyticsItem[];
  area_distribution: AnalyticsItem[];
  recurring_patterns: AnalyticsPattern[];
  emerging_patterns: EmergingPattern[];
  resolved_over_time: { month: string; count: number }[];
  reliable_resolution_count: number;
  resolved_without_timestamp_count: number;
  trend_period_days: number;
  average_resolution_days: number | null;
  located_report_count: number;
  reports_without_coordinates: number;
  coordinate_heatmap: AnalyticsPoint[];
  filter_options: { categories: string[]; areas: string[]; priorities: string[]; statuses: string[] };
};
type Filters = { from: string; to: string; category: string; area: string; priority: string; status: string };

const emptyFilters: Filters = { from: "", to: "", category: "", area: "", priority: "", status: "" };
const colors = ["#00668c", "#43b7c5", "#78927d", "#d79d28", "#d76d42", "#8d70b1", "#5c7b8e", "#aabbb8"];
const inputClass = "min-h-10 w-full rounded-lg border border-[#dce4e5] bg-white px-3 text-sm text-[#17394b] outline-none transition focus:border-[#00668c] focus:ring-2 focus:ring-[#43b7c5]/20";
const dateLabel = (month: string) => {
  const parsed = new Date(`${month}-01T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? month : new Intl.DateTimeFormat(undefined, { month: "short", year: "2-digit", timeZone: "UTC" }).format(parsed);
};

function CountCard({ title, value, icon: Icon, note }: { title: string; value: number; icon: typeof FileText; note?: string }) {
  return <article className="app-surface p-5 sm:p-6"><div className="flex items-center justify-between gap-3 text-sm text-[#617986]">{title}<Icon className="h-5 w-5 shrink-0 text-[#00668c]" aria-hidden="true" /></div><p className="mt-4 text-3xl font-semibold tracking-tight text-[#17394b]">{value.toLocaleString()}</p>{note ? <p className="mt-1 text-xs text-[#91a0a6]">{note}</p> : null}</article>;
}

function Distribution({ title, rows, onPick, selected }: { title: string; rows: AnalyticsItem[]; onPick?: (label: string) => void; selected?: string }) {
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  let cursor = 0;
  const slices = rows.map((row, index) => {
    const start = cursor;
    cursor += total ? row.count / total * 100 : 0;
    return `${colors[index % colors.length]} ${start}% ${cursor}%`;
  });
  const background = total ? `conic-gradient(${slices.join(",")})` : "conic-gradient(#dce4e5 0% 100%)";
  return <section className="app-surface min-w-0 p-5 sm:p-6">
    <h2 className="text-base font-semibold text-[#17394b]">{title}</h2>
    {!total ? <p className="mt-6 rounded-lg bg-[#f6f8f7] p-4 text-sm text-[#718993]">No matching reports.</p> : <div className="mt-5 grid items-center gap-5 sm:grid-cols-[150px_minmax(0,1fr)]">
      <div className="relative mx-auto h-36 w-36 rounded-full" role="img" aria-label={`${title}: ${rows.map((row) => `${row.label}, ${row.count}`).join("; ")}`} style={{ background }}><div className="absolute inset-[24%] grid place-content-center rounded-full bg-white text-center"><strong className="text-2xl text-[#17394b]">{total.toLocaleString()}</strong><span className="text-[10px] uppercase tracking-wide text-[#718993]">reports</span></div></div>
      <ul className="space-y-2">{rows.map((row, index) => {
        const percent = total ? Math.round(row.count / total * 100) : 0;
        return <li key={row.label}><button type="button" onClick={() => onPick?.(selected === row.label ? "" : row.label)} disabled={!onPick} title={`${row.label}: ${row.count} reports (${percent}%)`} aria-label={`${row.label}: ${row.count} reports, ${percent} percent`} className={`flex w-full items-center justify-between gap-3 rounded-md px-1 py-1 text-left text-xs transition ${onPick ? "hover:bg-[#f1f5f4] focus-visible:outline-2 focus-visible:outline-[#00668c]" : "cursor-default"} ${selected === row.label ? "font-semibold text-[#00668c]" : "text-[#48606e]"}`}><span className="flex min-w-0 items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: colors[index % colors.length] }} /><span className="truncate">{row.label}</span></span><span className="shrink-0 tabular-nums text-[#718993]">{row.count.toLocaleString()} <span className="text-[#91a0a6]">({percent}%)</span></span></button></li>;
      })}</ul>
    </div>}
  </section>;
}

function HorizontalBars({ title, rows, onPick, selected, limit = 10 }: { title: string; rows: AnalyticsItem[]; onPick?: (label: string) => void; selected?: string; limit?: number }) {
  const visible = rows.slice(0, limit);
  const max = Math.max(1, ...visible.map((row) => row.count));
  return <section className="app-surface min-w-0 p-5 sm:p-6"><div className="flex items-baseline justify-between gap-2"><h2 className="text-base font-semibold text-[#17394b]">{title}</h2>{rows.length > limit ? <span className="text-xs text-[#91a0a6]">Top {limit} of {rows.length}</span> : null}</div>
    {visible.length ? <ul className="mt-5 space-y-3">{visible.map((row, index) => <li key={row.label}><button type="button" onClick={() => onPick?.(selected === row.label ? "" : row.label)} disabled={!onPick} className={`block w-full rounded-md text-left ${onPick ? "focus-visible:outline-2 focus-visible:outline-[#00668c]" : "cursor-default"}`} title={`${row.label}: ${row.count} reports`}><div className="mb-1.5 flex items-center justify-between gap-3 text-xs"><span className={`truncate ${selected === row.label ? "font-semibold text-[#00668c]" : "text-[#48606e]"}`}>{row.label}</span><strong className="shrink-0 tabular-nums text-[#17394b]">{row.count.toLocaleString()}</strong></div><span className="block h-2 overflow-hidden rounded-full bg-[#edf2f2]"><span className="block h-full rounded-full transition-[width] duration-500" style={{ width: `${row.count / max * 100}%`, backgroundColor: colors[index % colors.length] }} /></span></button></li>)}</ul> : <p className="mt-5 rounded-lg bg-[#f6f8f7] p-4 text-sm text-[#718993]">No matching reports.</p>}
  </section>;
}

function ResolutionTrend({ rows }: { rows: AnalyticsData["resolved_over_time"] }) {
  if (!rows.length) return <section className="app-surface p-5 sm:p-6"><h2 className="text-base font-semibold text-[#17394b]">Reports resolved over time</h2><p className="mt-5 rounded-lg bg-[#f6f8f7] p-4 text-sm text-[#718993]">No reliable resolution events are available for this selection.</p></section>;
  const width = 760;
  const height = 205;
  const padding = { top: 14, right: 18, bottom: 35, left: 32 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const max = Math.max(1, ...rows.map((row) => row.count));
  const points = rows.map((row, index) => ({
    ...row,
    x: rows.length === 1 ? padding.left + plotWidth / 2 : padding.left + index * plotWidth / (rows.length - 1),
    y: padding.top + plotHeight - row.count / max * plotHeight,
  }));
  return <section className="app-surface min-w-0 p-5 sm:p-6"><div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-base font-semibold text-[#17394b]">Reports resolved over time</h2><span className="text-xs text-[#718993]">Monthly · based on final recorded resolution events</span></div><div className="mt-4 w-full overflow-x-auto"><svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Reports resolved each month: ${rows.map((row) => `${dateLabel(row.month)}, ${row.count}`).join("; ")}`} className="h-auto min-w-[520px] w-full overflow-visible">
    {[0, 0.5, 1].map((fraction) => { const y = padding.top + plotHeight * fraction; return <g key={fraction}><line x1={padding.left} x2={width - padding.right} y1={y} y2={y} stroke="#e7ecec" strokeDasharray="3 5"/><text x={padding.left - 8} y={y + 4} textAnchor="end" fill="#91a0a6" fontSize="10">{Math.round(max * (1 - fraction))}</text></g>; })}
    <polyline points={points.map((point) => `${point.x},${point.y}`).join(" ")} fill="none" stroke="#00668c" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
    {points.map((point, index) => <g key={point.month}><circle cx={point.x} cy={point.y} r="5" fill="#fff" stroke="#00668c" strokeWidth="3" tabIndex={0}><title>{`${dateLabel(point.month)}: ${point.count} resolved reports`}</title></circle>{(rows.length <= 8 || index % Math.ceil(rows.length / 8) === 0 || index === rows.length - 1) ? <text x={point.x} y={height - 9} textAnchor="middle" fill="#718993" fontSize="10">{dateLabel(point.month)}</text> : null}</g>)}
  </svg></div></section>;
}

export function AnalyticsDashboard({ initialData, initialError }: { initialData: AnalyticsData | null; initialError: boolean }) {
  const [data, setData] = useState(initialData);
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(initialError || !initialData ? "Analytics could not be loaded. Apply the URBIX analytics migration and try again." : "");
  const [refreshKey, setRefreshKey] = useState(0);
  const shouldFetch = useRef(false);

  useEffect(() => {
    if (!shouldFetch.current) return;
    shouldFetch.current = false;
    const controller = new AbortController();
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
    fetch(`/api/analytics?${params}`, { signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(typeof payload?.error === "string" ? payload.error : "Analytics could not be loaded.");
        setData(payload.data as AnalyticsData);
        setError("");
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setData(null);
          setError(cause instanceof Error ? cause.message : "Analytics could not be loaded.");
        }
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [filters, refreshKey]);

  function setFilter(name: keyof Filters, value: string) {
    shouldFetch.current = true;
    setLoading(true);
    setError("");
    setFilters((current) => ({ ...current, [name]: value }));
  }

  function resetFilters() {
    shouldFetch.current = false;
    setFilters(emptyFilters);
    setData(initialData);
    setError(initialError || !initialData ? "Analytics could not be loaded. Apply the URBIX analytics migration and try again." : "");
    setLoading(false);
  }

  function retry() {
    if (Object.values(filters).some(Boolean)) {
      shouldFetch.current = true;
      setLoading(true);
      setError("");
      setRefreshKey((key) => key + 1);
    } else {
      window.location.reload();
    }
  }

  const selected = data ? Object.values(filters).some(Boolean) : false;
  const hasReports = Boolean(data?.total_reports);
  const totalResolved = data?.resolved_reports ?? 0;
  const reliable = data?.reliable_resolution_count ?? 0;
  const missingResolution = data?.resolved_without_timestamp_count ?? 0;

  return <div className="space-y-6">
    <section aria-label="Filter analytics" className="app-surface grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[repeat(2,minmax(140px,1fr))_repeat(4,minmax(140px,1fr))_auto]">
      <label className="text-xs font-medium text-[#617986]">From date<input type="date" value={filters.from} onChange={(event) => setFilter("from", event.target.value)} className={`${inputClass} mt-1.5`} /></label>
      <label className="text-xs font-medium text-[#617986]">To date<input type="date" value={filters.to} onChange={(event) => setFilter("to", event.target.value)} className={`${inputClass} mt-1.5`} /></label>
      <label className="text-xs font-medium text-[#617986]">Category<select value={filters.category} onChange={(event) => setFilter("category", event.target.value)} className={`${inputClass} mt-1.5`}><option value="">All categories</option>{data?.filter_options.categories.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="text-xs font-medium text-[#617986]">Area<select value={filters.area} onChange={(event) => setFilter("area", event.target.value)} className={`${inputClass} mt-1.5`}><option value="">All areas</option>{data?.filter_options.areas.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="text-xs font-medium text-[#617986]">Priority<select value={filters.priority} onChange={(event) => setFilter("priority", event.target.value)} className={`${inputClass} mt-1.5`}><option value="">All priorities</option>{data?.filter_options.priorities.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="text-xs font-medium text-[#617986]">Status<select value={filters.status} onChange={(event) => setFilter("status", event.target.value)} className={`${inputClass} mt-1.5`}><option value="">All statuses</option>{data?.filter_options.statuses.map((item) => <option key={item}>{item}</option>)}</select></label>
      <button type="button" onClick={resetFilters} disabled={!selected && !error} className="inline-flex min-h-10 items-center justify-center gap-2 self-end rounded-lg border border-[#dce4e5] bg-white px-3 text-sm font-medium text-[#48606e] transition hover:border-[#00668c]/40 hover:text-[#00668c] disabled:opacity-50"><RotateCcw className="h-4 w-4" aria-hidden="true" />Reset</button>
    </section>

    {loading ? <div role="status" className="grid min-h-44 place-content-center gap-3 rounded-xl border border-[#dce4e5] bg-white text-center text-sm text-[#617986]"><LoaderCircle className="mx-auto h-5 w-5 animate-spin text-[#00668c]" aria-hidden="true" />Updating filtered analytics…</div> : error ? <div role="alert" className="rounded-xl border border-[#f1c4bd] bg-[#fff1ee] p-5 text-sm text-[#963c34]"><p>{error}</p><button type="button" onClick={retry} className="mt-3 rounded-md border border-[#e2b4ad] bg-white px-3 py-1.5 font-medium">Retry</button></div> : data ? <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <CountCard title="Total reports" value={data.total_reports} icon={FileText} />
        <CountCard title="Active reports" value={data.active_reports} icon={AlertCircle} />
        <CountCard title="Resolved reports" value={data.resolved_reports} icon={CheckCircle2} />
        <CountCard title="Awaiting review" value={data.awaiting_review_reports} icon={CalendarDays} />
        <CountCard title="Community votes" value={data.total_community_votes} icon={ThumbsUp} />
        <CountCard title="Participating residents" value={data.unique_participating_residents} icon={Users} note="Unique report submitters and voters" />
      </div>

      {!hasReports ? <section className="app-surface px-6 py-12 text-center"><FileText className="mx-auto h-6 w-6 text-[#00668c]" aria-hidden="true" /><h2 className="mt-3 font-semibold text-[#17394b]">No report data for these filters</h2><p className="mt-2 text-sm text-[#617986]">Try widening the date range or resetting one or more filters.</p></section> : <>
        <div className="grid gap-5 xl:grid-cols-2">
          <Distribution title="Reports by category" rows={data.category_distribution} onPick={(value) => setFilter("category", value)} selected={filters.category} />
          <HorizontalBars title="Priority distribution" rows={data.priority_distribution} onPick={(value) => setFilter("priority", value)} selected={filters.priority} limit={8} />
          <Distribution title="Report status" rows={data.status_distribution} onPick={(value) => setFilter("status", value)} selected={filters.status} />
          <HorizontalBars title="Reports by area" rows={data.area_distribution} onPick={(value) => setFilter("area", value)} selected={filters.area} limit={12} />
        </div>

        <section className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(280px,.8fr)]">
          <GeoHeatmap points={data.coordinate_heatmap} locatedCount={data.located_report_count} missingCount={data.reports_without_coordinates} />
          <div className="space-y-5">
            <section className="app-surface p-5 sm:p-6"><div className="flex items-center justify-between gap-3"><h2 className="text-base font-semibold text-[#17394b]">Active vs resolved</h2><span className="text-xs text-[#718993]">{data.total_reports.toLocaleString()} total</span></div><div className="mt-5 flex h-3 overflow-hidden rounded-full bg-[#edf2f2]" role="img" aria-label={`${data.active_reports} active and ${data.resolved_reports} resolved reports`}>{data.active_reports ? <span className="bg-[#43b7c5] transition-[width] duration-500" style={{ width: `${data.active_reports / data.total_reports * 100}%` }} /> : null}{data.resolved_reports ? <span className="bg-[#78927d] transition-[width] duration-500" style={{ width: `${data.resolved_reports / data.total_reports * 100}%` }} /> : null}</div><div className="mt-3 flex flex-wrap justify-between gap-2 text-xs"><span className="text-[#48606e]"><i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-[#43b7c5]"/>Active {data.active_reports.toLocaleString()}</span><span className="text-[#48606e]"><i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-[#78927d]"/>Resolved {data.resolved_reports.toLocaleString()}</span></div></section>
            <section className="app-surface p-5 sm:p-6"><h2 className="text-base font-semibold text-[#17394b]">Average resolution time</h2>{reliable ? <><p className="mt-4 text-3xl font-semibold tracking-tight text-[#17394b]">{data.average_resolution_days === null ? "Unavailable" : `${data.average_resolution_days.toLocaleString()} days`}</p><p className="mt-2 text-xs leading-5 text-[#718993]">Calculated from {reliable.toLocaleString()} resolved reports with submission and resolution timestamps{missingResolution ? `; ${missingResolution.toLocaleString()} resolved reports lack a resolution event timestamp.` : "."}</p></> : totalResolved === 0 ? <><p className="mt-4 text-lg font-medium text-[#617986]">No resolved reports in this selection</p><p className="mt-1 text-xs text-[#91a0a6]">No average can be calculated from zero resolved records.</p></> : <><p className="mt-4 text-lg font-medium text-[#617986]">Unavailable</p><p className="mt-1 text-xs leading-5 text-[#718993]">No resolved reports have a reliable matching activity timestamp. {missingResolution.toLocaleString()} resolved records are missing timestamp evidence.</p></>}</section>
          </div>
        </section>

        <ResolutionTrend rows={data.resolved_over_time} />

        <section className="grid gap-5 xl:grid-cols-2">
          <article className="app-surface p-5 sm:p-6"><div className="flex items-start justify-between gap-4"><div><p className="eyebrow"><span className="eyebrow-dot" />Civic Memory · observed records</p><h2 className="mt-2 text-lg font-semibold text-[#17394b]">Recurring issues</h2></div><span className="rounded-full bg-[#edf2f2] px-2.5 py-1 text-xs text-[#48606e]">Area + category</span></div><p className="mt-2 text-xs leading-5 text-[#718993]">Groups are counted from submitted report records. These are descriptive patterns, not AI-generated findings.</p>{data.recurring_patterns.length ? <ul className="mt-4 divide-y divide-[#e7ecec]">{data.recurring_patterns.map((pattern) => <li key={`${pattern.area}-${pattern.category}`} className="flex items-center justify-between gap-4 py-3"><span className="min-w-0"><strong className="block truncate text-sm font-medium text-[#17394b]">{pattern.category}</strong><span className="mt-0.5 block truncate text-xs text-[#718993]">{pattern.area}</span></span><span className="shrink-0 rounded-full bg-[#e8f2f5] px-2.5 py-1 text-xs font-semibold text-[#186783]">{pattern.count} reports</span></li>)}</ul> : <p className="mt-4 rounded-lg bg-[#f6f8f7] p-4 text-sm text-[#718993]">No repeated area and category combinations in this selection.</p>}<Link href="/civic-memory" className="mt-4 inline-block text-xs font-medium text-[#147b9a] hover:text-[#00668c]">Open Civic Memory ↗</Link></article>
          <article className="app-surface p-5 sm:p-6"><div className="flex items-start justify-between gap-4"><div><p className="eyebrow"><span className="eyebrow-dot" />Civic Memory · period comparison</p><h2 className="mt-2 text-lg font-semibold text-[#17394b]">Emerging report patterns</h2></div><span className="rounded-full bg-[#edf2f2] px-2.5 py-1 text-xs text-[#48606e]">Count trend</span></div><p className="mt-2 text-xs leading-5 text-[#718993]">Compares the current {data.trend_period_days.toLocaleString()}-day window with the same-length prior window; only groups with at least 3 current reports and a higher count are shown. This is a count increase, not a prediction.</p>{data.emerging_patterns.length ? <ul className="mt-4 divide-y divide-[#e7ecec]">{data.emerging_patterns.map((pattern) => <li key={`${pattern.area}-${pattern.category}`} className="flex items-center justify-between gap-4 py-3"><span className="min-w-0"><strong className="block truncate text-sm font-medium text-[#17394b]">{pattern.category}</strong><span className="mt-0.5 block truncate text-xs text-[#718993]">{pattern.area} · {pattern.previous_count} → {pattern.recent_count}</span></span><span className="shrink-0 rounded-full bg-[#e7f5ef] px-2.5 py-1 text-xs font-semibold text-[#216f56]">+{pattern.change}</span></li>)}</ul> : <p className="mt-4 rounded-lg bg-[#f6f8f7] p-4 text-sm text-[#718993]">No area and category group has reached the 3-report threshold and increased in the current window.</p>}</article>
        </section>
      </>}
      <p className="text-xs leading-5 text-[#91a0a6]">All analytics are aggregated from report, vote, status activity, and coordinate records. Geographic spots represent approximate 0.05° coordinate cells. Reports without coordinates remain counted in every non-geographic metric.</p>
    </> : null}
  </div>;
}
