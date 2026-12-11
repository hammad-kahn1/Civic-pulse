import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppSidebar } from "@/components/app-sidebar";
import { AnalyticsDashboard, type AnalyticsData } from "@/components/analytics-dashboard";
import { createClient } from "@/lib/supabase/server";

export default function AnalyticsPage() {
  return <Suspense fallback={<main className="min-h-screen bg-[#f6f4f2] p-6 text-[#17394b]"><div className="mx-auto max-w-5xl animate-pulse rounded-2xl border border-[#dce4e5] bg-white p-8"><p className="text-sm text-[#617986]">Loading community analytics…</p><div className="mt-6 h-32 rounded-xl bg-[#edf2f2]" /></div></main>}><AnalyticsWorkspace /></Suspense>;
}

async function AnalyticsWorkspace() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data, error } = await supabase.rpc("get_urbix_report_analytics", {
    p_from: null,
    p_to: null,
    p_category: null,
    p_area: null,
    p_priority: null,
    p_status: null,
  });

  return <main className="page-transition min-h-screen bg-[#f6f4f2] text-[#17394b] lg:flex">
    <AppSidebar activePath="/analytics" />
    <section className="mx-auto min-w-0 w-full max-w-[1500px] px-4 py-7 sm:px-7 lg:flex-1 lg:px-10 lg:py-10">
      <header className="app-page-heading mb-8 border-b border-[#dce4e5] pb-6">
        <p className="eyebrow"><span className="eyebrow-dot" />City signals</p>
        <h1 className="mt-3 text-4xl font-medium tracking-[-0.06em] text-[#17394b] sm:text-5xl">Smart city analytics<span className="text-[#00668c]">.</span></h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#617986]">A view of community reports, response patterns, and the places residents have marked.</p>
      </header>
      <AnalyticsDashboard initialData={(data ?? null) as AnalyticsData | null} initialError={Boolean(error)} />
    </section>
  </main>;
}
