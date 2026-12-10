import { redirect } from "next/navigation";
import { AppSidebar } from "@/components/app-sidebar";
import { RealtimeRefresh } from "@/components/realtime-refresh";
import { ReportExplorer, type CivicReport, type VoteStat } from "@/components/report-explorer";
import { createClient } from "@/lib/supabase/server";

export default async function ReportsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data, error } = await supabase
    .from("reports")
    .select("id,title,description,area,category,priority,status,ai_summary,ai_suggested_action,ai_analysis_source,created_at")
    .order("created_at", { ascending: false });
  const reports = (data ?? []) as CivicReport[];
  const { data: stats, error: statsError } = reports.length
    ? await supabase.rpc("get_report_vote_stats", { p_report_ids: reports.map((report) => String(report.id)) })
    : { data: [], error: null };

  return (
    <main className="min-h-screen bg-[#080f1e] text-slate-100 lg:flex">
      <AppSidebar activePath="/reports" />
      <RealtimeRefresh />
      <section className="mx-auto w-full max-w-5xl px-4 py-7 sm:px-7 lg:px-10 lg:py-10">
        <header className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-lime-300">Community signal</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">Reports</h1>
          <p className="mt-2 text-sm text-slate-400">Review civic issues and support the reports that matter to you.</p>
        </header>
        {error ? <p role="alert" className="rounded-xl border border-rose-300/20 bg-rose-300/[0.06] p-5 text-sm text-rose-100">Reports could not be loaded. Please refresh and try again.</p> :
          statsError ? <p role="alert" className="mb-4 rounded-xl border border-rose-300/20 bg-rose-300/[0.06] p-4 text-sm text-rose-100">Vote totals are unavailable. Check that the URBIX database migration has been applied.</p> : null}
        {!error ? <ReportExplorer key={JSON.stringify([reports, stats ?? []])} initialReports={reports} initialVoteStats={(stats ?? []) as VoteStat[]} /> : null}
      </section>
    </main>
  );
}
