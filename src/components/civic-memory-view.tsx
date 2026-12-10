"use client";

import type { CivicReport } from "@/components/report-explorer";

function words(report: CivicReport) {
  return new Set(`${report.title ?? ""} ${report.description ?? ""}`
    .toLowerCase().match(/[a-z0-9]{3,}/g) ?? []);
}

function textSimilarity(a: CivicReport, b: CivicReport) {
  const left = words(a);
  const right = words(b);
  if (!left.size || !right.size) return 0;
  let shared = 0;
  for (const word of left) if (right.has(word)) shared += 1;
  return shared / (left.size + right.size - shared);
}

function matchScore(a: CivicReport, b: CivicReport) {
  const sameArea = a.area?.trim().toLowerCase() === b.area?.trim().toLowerCase();
  const sameCategory = a.category?.trim().toLowerCase() === b.category?.trim().toLowerCase();
  return (sameArea ? 0.3 : 0) + (sameCategory ? 0.25 : 0) + textSimilarity(a, b) * 0.45;
}

export function CivicMemoryView({ reports }: { reports: CivicReport[] }) {
  if (!reports.length) return <div className="rounded-2xl border border-white/[0.08] bg-[#101a2c] px-6 py-12 text-center">
    <h2 className="font-semibold text-white">No civic patterns yet</h2>
    <p className="mt-2 text-sm text-slate-400">As reports are submitted, related concerns will appear here.</p>
  </div>;

  const groups = new Map<string, CivicReport[]>();
  for (const report of reports) {
    const area = report.area?.trim() || "Area not provided";
    const category = report.category?.trim() || "Other";
    const key = `${area.toLowerCase()}::${category.toLowerCase()}`;
    groups.set(key, [...(groups.get(key) ?? []), report]);
  }
  const recurring = [...groups.values()].filter((group) => group.length > 1);

  return <div className="space-y-8">
    <section>
      <h2 className="mb-4 text-lg font-semibold text-white">Recurring problems</h2>
      {recurring.length ? <div className="grid gap-4 md:grid-cols-2">
        {recurring.map((group) => <article key={`${group[0].area}-${group[0].category}`} className="rounded-2xl border border-white/[0.08] bg-[#101a2c] p-5">
          <div className="flex items-start justify-between gap-3">
            <div><p className="font-semibold text-white">{group[0].category || "Other"}</p><p className="mt-1 text-sm text-slate-400">{group[0].area || "Area not provided"}</p></div>
            <span className="rounded-full bg-lime-300/10 px-2.5 py-1 text-xs font-medium text-lime-100">{group.length} reports</span>
          </div>
          <ul className="mt-4 space-y-2 border-t border-white/[0.07] pt-4">
            {group.slice(0, 4).map((report) => <li key={String(report.id)} className="text-sm text-slate-300">{report.title || "Untitled report"}</li>)}
          </ul>
        </article>)}
      </div> : <p className="rounded-xl border border-white/[0.08] bg-[#101a2c] p-5 text-sm text-slate-400">No repeated area and category combinations found yet.</p>}
    </section>

    <section>
      <h2 className="mb-4 text-lg font-semibold text-white">Related reports</h2>
      <div className="space-y-3">
        {reports.slice(0, 30).map((report) => {
          const related = reports
            .filter((other) => other.id !== report.id)
            .map((other) => ({ other, score: matchScore(report, other) }))
            .filter((item) => item.score >= 0.3)
            .sort((a, b) => b.score - a.score)
            .slice(0, 3);
          if (!related.length) return null;
          return <article key={String(report.id)} className="rounded-xl border border-white/[0.07] bg-[#101a2c] p-4 sm:p-5">
            <p className="text-sm font-medium text-white">{report.title || "Untitled report"}</p>
            <p className="mt-1 text-xs text-slate-500">{report.area || "Area not provided"} · {report.category || "Other"}</p>
            <ul className="mt-3 flex flex-wrap gap-2" aria-label="Similar reports">
              {related.map(({ other }) => <li key={String(other.id)} className="rounded-lg border border-white/[0.06] bg-white/[0.025] px-3 py-2 text-xs text-slate-300">{other.title || "Untitled report"}</li>)}
            </ul>
          </article>;
        })}
      </div>
    </section>
  </div>;
}
