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
  const stats = [
    { label: "Total Reports", count: reports.length, icon: FileText },
    { label: "Open Issues", count: reports.filter((r) => open.includes(status(r.status))).length, icon: AlertCircle },
    { label: "Resolved Issues", count: reports.filter((r) => resolved.includes(status(r.status))).length, icon: CheckCircle2 },
  ];

  return (
    <main className="min-h-screen bg-[#080f1e] text-slate-100 lg:flex">
      <AppSidebar activePath="/dashboard" />
      <RealtimeRefresh />

      <section className="mx-auto w-full max-w-7xl px-4 py-7 sm:px-7 lg:px-10 lg:py-10">
        <header className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-lime-300">Community overview</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">Dashboard</h1>
          <p className="mt-2 text-sm text-slate-400">Track reports and the issues that need attention.</p>
        </header>

        {error ? (
          <div role="alert" className="rounded-xl border border-rose-300/20 bg-rose-300/[0.06] p-5 text-sm text-rose-100">
            Reports could not be loaded. Please refresh and try again.
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {stats.map(({ label, count, icon: Icon }) => (
                <article key={label} className="rounded-2xl border border-white/[0.08] bg-[#111b2e] p-5 sm:p-6">
                  <div className="flex items-center justify-between text-sm text-slate-400">
                    {label}<Icon className="h-5 w-5 text-lime-300" aria-hidden="true" />
                  </div>
                  <p className="mt-4 text-3xl font-semibold text-white">{count.toLocaleString()}</p>
                </article>
              ))}
            </div>

            <section className="mt-8 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101a2c]">
              <header className="border-b border-white/[0.07] px-5 py-4 sm:px-6">
                <h2 className="font-semibold text-white">Recent reports</h2>
                <p className="mt-1 text-xs text-slate-500">Latest community updates</p>
              </header>
              {reports.length === 0 ? (
                <div className="px-6 py-12 text-center">
                  <p className="font-medium text-white">No reports yet</p>
                  <p className="mt-2 text-sm text-slate-400">Submitted community issues will appear here.</p>
                  <Link href="/reports/new" className="mt-4 inline-flex items-center gap-2 rounded-lg bg-lime-300 px-4 py-2 text-sm font-semibold text-[#10180a] hover:bg-lime-200">
                    <Plus className="h-4 w-4" aria-hidden="true" /> Submit an issue
                  </Link>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead className="text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-5 py-3 sm:px-6">Title</th><th className="px-4 py-3">Area</th>
                        <th className="px-4 py-3">Category</th><th className="px-4 py-3">Priority</th>
                        <th className="px-5 py-3 sm:px-6">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {reports.slice(0, 10).map((report, i) => (
                        <tr key={String(report.id ?? i)} className="hover:bg-white/[0.025]">
                          <td className="max-w-xs truncate px-5 py-4 font-medium text-slate-100 sm:px-6">{value(report.title)}</td>
                          <td className="px-4 py-4 text-slate-400">{value(report.area)}</td>
                          <td className="px-4 py-4 text-slate-400">{value(report.category)}</td>
                          <td className="px-4 py-4 text-lime-200">{value(report.priority)}</td>
                          <td className="px-5 py-4 sm:px-6"><span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs text-slate-300">{value(report.status)}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </section>
    </main>
  );
}
