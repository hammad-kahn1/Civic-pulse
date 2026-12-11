import { redirect } from "next/navigation";
import Link from "next/link";
import { AppSidebar } from "@/components/app-sidebar";
import { RealtimeRefresh } from "@/components/realtime-refresh";
import { CivicMemoryView } from "@/components/civic-memory-view";
import { createClient } from "@/lib/supabase/server";
import type { CivicReport } from "@/components/report-explorer";

export default async function CivicMemoryPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data, error } = await supabase
    .from("reports")
    .select("id,title,description,area,category,priority,status,created_at")
    .order("created_at", { ascending: false });

  return (
    <main className="page-transition min-h-screen bg-[#f6f4f2] text-[#17394b] lg:flex">
      <AppSidebar activePath="/civic-memory" />
      <RealtimeRefresh />
      <section className="mx-auto w-full max-w-5xl px-4 py-7 sm:px-7 lg:px-10 lg:py-10">
        <header className="app-page-heading mb-8 border-b border-[#dce4e5] pb-6">
          <p className="eyebrow"><span className="eyebrow-dot" />Patterns over time</p>
          <h1 className="mt-3 text-4xl font-medium tracking-[-0.06em] text-[#17394b]">Civic Memory<span className="text-[#00668c]">.</span></h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#617986]">Recurring concerns and related reports, matched by area, category and shared words. Similarity is heuristic; inspect each linked record before drawing conclusions.</p>
          <Link href="/intelligence" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-[#147b9a] hover:text-[#00668c]">Open civic intelligence dashboard ↗</Link>
        </header>
        {error ? <p role="alert" className="rounded-xl border border-[#f1c4bd] bg-[#fff1ee] p-5 text-sm text-[#963c34]">Civic Memory could not load reports. Please refresh and try again.</p> :
          <CivicMemoryView reports={(data ?? []) as CivicReport[]} />}
      </section>
    </main>
  );
}
