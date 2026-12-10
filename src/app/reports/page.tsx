import { redirect } from "next/navigation";
import { AppSidebar } from "@/components/app-sidebar";
import { RealtimeRefresh } from "@/components/realtime-refresh";
import { ReportExplorer, type CivicReport, type VoteStat } from "@/components/report-explorer";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { Plus } from "lucide-react";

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
    <main className="page-transition min-h-screen bg-[#f6f4f2] text-[#17394b] lg:flex">
      <AppSidebar activePath="/reports" />
      <RealtimeRefresh />
      <section className="mx-auto w-full max-w-5xl px-4 py-7 sm:px-7 lg:px-10 lg:py-10">
        <header className="app-page-heading mb-8 flex flex-col gap-5 border-b border-[#dce4e5] pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="eyebrow"><span className="eyebrow-dot" />Community signal</p>
          <h1 className="mt-3 text-4xl font-medium tracking-[-0.06em] text-[#17394b]">Reports<span className="text-[#00668c]">.</span></h1>
          <p className="mt-2 text-sm text-[#617986]">Review local issues and support the reports that matter to you.</p></div>
          <Link href="/reports/new" className="button button-primary w-fit">Submit issue <Plus size={16} /></Link>
        </header>
        {error ? <p role="alert" className="rounded-xl border border-[#f1c4bd] bg-[#fff1ee] p-5 text-sm text-[#963c34]">Reports could not be loaded. Please refresh and try again.</p> :
          statsError ? <p role="alert" className="mb-4 rounded-xl border border-[#f1c4bd] bg-[#fff1ee] p-4 text-sm text-[#963c34]">Vote totals are unavailable. Check that the URBIX database migration has been applied.</p> : null}
        {!error ? <ReportExplorer key={JSON.stringify([reports, stats ?? []])} initialReports={reports} initialVoteStats={(stats ?? []) as VoteStat[]} /> : null}
      </section>
    </main>
  );
}
