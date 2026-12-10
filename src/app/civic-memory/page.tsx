import { redirect } from "next/navigation";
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
    <main className="min-h-screen bg-[#080f1e] text-slate-100 lg:flex">
      <AppSidebar activePath="/civic-memory" />
      <RealtimeRefresh />
      <section className="mx-auto w-full max-w-5xl px-4 py-7 sm:px-7 lg:px-10 lg:py-10">
        <header className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-lime-300">Patterns over time</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">Civic Memory</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">Recurring concerns and related reports, matched by area, category and shared words.</p>
        </header>
        {error ? <p role="alert" className="rounded-xl border border-rose-300/20 bg-rose-300/[0.06] p-5 text-sm text-rose-100">Civic Memory could not load reports. Please refresh and try again.</p> :
          <CivicMemoryView reports={(data ?? []) as CivicReport[]} />}
      </section>
    </main>
  );
}
