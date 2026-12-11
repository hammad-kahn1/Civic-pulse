import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppSidebar } from "@/components/app-sidebar";
import { CivicIntelligenceDashboard, type CivicIntelligenceData } from "@/components/civic-intelligence-dashboard";
import { createClient } from "@/lib/supabase/server";

export default function IntelligencePage() {
  return <Suspense fallback={<main className="min-h-screen bg-[#f6f4f2] p-6 text-[#17394b]"><div className="mx-auto max-w-5xl animate-pulse rounded-2xl border border-[#dce4e5] bg-white p-8"><p className="text-sm text-[#617986]">Loading civic intelligence…</p><div className="mt-6 h-32 rounded-xl bg-[#edf2f2]" /></div></main>}><IntelligenceWorkspace /></Suspense>;
}

async function IntelligenceWorkspace() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data, error } = await supabase.rpc("get_urbix_civic_intelligence");

  return <main className="page-transition min-h-screen bg-[#f6f4f2] text-[#17394b] lg:flex">
    <AppSidebar activePath="/intelligence" />
    <section className="mx-auto min-w-0 w-full max-w-[1500px] px-4 py-7 sm:px-7 lg:flex-1 lg:px-10 lg:py-10">
      <header className="app-page-heading mb-8 border-b border-[#dce4e5] pb-6">
        <p className="eyebrow"><span className="eyebrow-dot" />Evidence before inference</p>
        <h1 className="mt-3 text-4xl font-medium tracking-[-0.06em] text-[#17394b] sm:text-5xl">Civic intelligence<span className="text-[#00668c]">.</span></h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#617986]">Recurring report records, exact-match clusters, transparent count changes, and clearly labeled model suggestions.</p>
      </header>
      {error || !data ? <div role="alert" className="rounded-xl border border-[#f1c4bd] bg-[#fff1ee] p-5 text-sm text-[#963c34]">Civic intelligence is unavailable. Apply the URBIX civic intelligence migration and try again.</div> : <CivicIntelligenceDashboard data={data as CivicIntelligenceData} />}
    </section>
  </main>;
}
