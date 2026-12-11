"use client";

import Link from "next/link";
import type { CivicReport } from "@/components/report-explorer";
import { Reveal } from "@/components/reveal";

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
  if (!reports.length) return <div className="rounded-lg border border-[#dce4e5] bg-white px-6 py-12 text-center">
    <h2 className="font-semibold text-[#17394b]">No civic patterns yet</h2>
    <p className="mt-2 text-sm text-[#617986]">As reports are submitted, related concerns will appear here.</p>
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
      <h2 className="mb-4 text-lg font-semibold text-[#17394b]">Recurring problems</h2>
      {recurring.length ? <div className="grid gap-4 md:grid-cols-2">
        {recurring.map((group, index) => <Reveal key={`${group[0].area}-${group[0].category}`} delay={Math.min(index, 4) * 55}><article className="report-surface app-surface p-5">
          <div className="flex items-start justify-between gap-3">
            <div><p className="font-semibold text-[#17394b]">{group[0].category || "Other"}</p><p className="mt-1 text-sm text-[#617986]">{group[0].area || "Area not provided"}</p></div>
            <span className="rounded-full bg-[#00668c]/10 px-2.5 py-1 text-xs font-medium text-[#186783]">{group.length} reports</span>
          </div>
          <ul className="mt-4 space-y-2 border-t border-[#dce4e5] pt-4">
            {group.slice(0, 4).map((report) => <li key={String(report.id)} className="text-sm"><Link href={`/reports/${encodeURIComponent(String(report.id))}`} className="text-[#147b9a] hover:text-[#00668c]">{report.title || "Untitled report"} ↗</Link></li>)}
          </ul>
        </article></Reveal>)}
      </div> : <p className="rounded-xl border border-[#dce4e5] bg-white p-5 text-sm text-[#617986]">No repeated area and category combinations found yet.</p>}
    </section>

    <section>
      <h2 className="mb-4 text-lg font-semibold text-[#17394b]">Related reports</h2>
      <div className="space-y-3">
        {reports.slice(0, 30).map((report, index) => {
          const related = reports
            .filter((other) => other.id !== report.id)
            .map((other) => ({ other, score: matchScore(report, other) }))
            .filter((item) => item.score >= 0.3)
            .sort((a, b) => b.score - a.score)
            .slice(0, 3);
          if (!related.length) return null;
          return <Reveal key={String(report.id)} delay={Math.min(index, 4) * 45}><article className="report-surface app-surface p-4 sm:p-5">
            <Link href={`/reports/${encodeURIComponent(String(report.id))}`} className="text-sm font-medium text-[#147b9a] hover:text-[#00668c]">{report.title || "Untitled report"} ↗</Link>
            <p className="mt-1 text-xs text-[#718993]">{report.area || "Area not provided"} · {report.category || "Other"}</p>
            <ul className="mt-3 flex flex-wrap gap-2" aria-label="Similar reports">
              {related.map(({ other }) => <li key={String(other.id)} className="rounded-lg border border-[#dce4e5] bg-[#f1f4f4] px-3 py-2 text-xs"><Link href={`/reports/${encodeURIComponent(String(other.id))}`} className="text-[#147b9a] hover:text-[#00668c]">{other.title || "Untitled report"} ↗</Link></li>)}
            </ul>
          </article></Reveal>;
        })}
      </div>
    </section>
  </div>;
}
