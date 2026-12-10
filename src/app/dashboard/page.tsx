import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Plus,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { AppSidebar } from "@/components/app-sidebar";
import { RealtimeRefresh } from "@/components/realtime-refresh";
import { Reveal } from "@/components/reveal";
import { DashboardTrackingSections } from "@/components/report-tracking-actions";

type Report = {
  id?: string | number;
  title?: string | null;
  area?: string | null;
  category?: string | null;
  priority?: string | null;
  status?: string | null;
  created_at?: string | null;
};

const resolved = ["resolved", "closed", "done"];
const open = ["open", "new", "pending", "in progress", "in_progress"];
const value = (text?: string | null) => text?.trim() || "—";
const status = (text?: string | null) => text?.trim().toLowerCase() || "";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data, error } = await supabase
    .from("reports")
    .select("*")
    .order("created_at", { ascending: false });
  const reports = (data ?? []) as Report[];
  const { data: trackingRows, error: trackingError } = await supabase
    .from("report_tracking")
    .select("report_id,kind")
    .eq("user_id", user.id);
  const tracking = trackingRows ?? [];
  const followedIds = new Set(tracking.filter((row) => row.kind === "follow").map((row) => String(row.report_id)));
  const savedIds = new Set(tracking.filter((row) => row.kind === "bookmark").map((row) => String(row.report_id)));
  const followedReports = reports.filter((report): report is Report & { id: string | number } => report.id !== undefined && followedIds.has(String(report.id)));
  const savedReports = reports.filter((report): report is Report & { id: string | number } => report.id !== undefined && savedIds.has(String(report.id)));
  const stats = [
    { label: "Total Reports", count: reports.length, icon: FileText },
    { label: "Open Issues", count: reports.filter((r) => open.includes(status(r.status))).length, icon: AlertCircle },
    { label: "Resolved Issues", count: reports.filter((r) => resolved.includes(status(r.status))).length, icon: CheckCircle2 },
  ];

  return (
    <main className="page-transition min-h-screen bg-[#f6f4f2] text-[#17394b] lg:flex">
      <AppSidebar activePath="/dashboard" />
      <RealtimeRefresh />

      <section className="mx-auto w-full max-w-7xl px-4 py-7 sm:px-7 lg:px-10 lg:py-10">
        <header className="app-page-heading mb-8 flex flex-col gap-5 border-b border-[#dce4e5] pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow"><span className="eyebrow-dot" />Community overview</p>
            <h1 className="mt-3 text-4xl font-medium tracking-[-0.06em] text-[#17394b]">Dashboard<span className="text-[#00668c]">.</span></h1>
            <p className="mt-2 text-sm text-[#617986]">A live view of what your community is noticing.</p>
          </div>
          <Link href="/reports/new" className="button button-primary w-fit">Submit an issue <Plus size={16} /></Link>
        </header>

        {error ? (
          <div role="alert" className="rounded-xl border border-[#f1c4bd] bg-[#fff1ee] p-5 text-sm text-[#963c34]">
            Reports could not be loaded. Please refresh and try again.
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {stats.map(({ label, count, icon: Icon }, index) => (
                <Reveal key={label} delay={index * 70}>
                <article className="dashboard-stat app-surface p-5 sm:p-6">
                  <div className="flex items-center justify-between text-sm text-[#617986]">
                    {label}<Icon className="h-5 w-5 text-[#00668c]" aria-hidden="true" />
                  </div>
                  <p className="mt-4 text-3xl font-semibold text-[#17394b]">{count.toLocaleString()}</p>
                </article>
                </Reveal>
              ))}
            </div>

            <section className="app-surface mt-8 overflow-hidden">
              <header className="flex items-center justify-between border-b border-[#dce4e5] px-5 py-4 sm:px-6">
                <div><p className="eyebrow eyebrow-muted">Latest signal</p><h2 className="mt-2 text-lg font-medium tracking-tight text-[#17394b]">Recent reports</h2></div>
                <Link href="/reports" className="text-xs text-[#147b9a] transition hover:text-[#186783]">View all ↗</Link>
              </header>
              {reports.length === 0 ? (
                <div className="px-6 py-12 text-center">
                  <p className="font-medium text-[#17394b]">No reports yet</p>
                  <p className="mt-2 text-sm text-[#617986]">Submitted community issues will appear here.</p>
                  <Link href="/reports/new" className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#00668c] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0c7795]">
                    <Plus className="h-4 w-4" aria-hidden="true" /> Submit an issue
                  </Link>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead className="text-xs uppercase tracking-wide text-[#718993]">
                      <tr>
                        <th className="px-5 py-3 sm:px-6">Title</th><th className="px-4 py-3">Area</th>
                        <th className="px-4 py-3">Category</th><th className="px-4 py-3">Priority</th>
                        <th className="px-5 py-3 sm:px-6">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#dce4e5]">
                      {reports.slice(0, 10).map((report, i) => (
                        <tr key={String(report.id ?? i)} className="transition-colors hover:bg-[#edf2f2]">
                          <td className="max-w-xs truncate px-5 py-4 font-medium text-[#17394b] sm:px-6">{report.id !== undefined ? <Link href={`/reports/${encodeURIComponent(String(report.id))}`} className="hover:text-[#00668c]">{value(report.title)}</Link> : value(report.title)}</td>
                          <td className="px-4 py-4 text-[#617986]">{value(report.area)}</td>
                          <td className="px-4 py-4 text-[#617986]">{value(report.category)}</td>
                          <td className="px-4 py-4 text-[#147b9a]">{value(report.priority)}</td>
                          <td className="px-5 py-4 sm:px-6"><span className="rounded-full border border-[#dce4e5] bg-[#edf2f2] px-2.5 py-1 text-xs text-[#48606e]">{value(report.status)}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
            <DashboardTrackingSections followed={followedReports} saved={savedReports} loadError={Boolean(trackingError)} />
          </>
        )}
      </section>
    </main>
  );
}
