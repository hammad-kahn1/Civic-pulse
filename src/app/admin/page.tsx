import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { AdminControlCenter, type AdminActivity, type AdminCounts, type AdminReport } from "@/components/admin-control-center";
import { createClient } from "@/lib/supabase/server";

type Overview = AdminCounts & { recent_activity: AdminActivity[] };

export default function AdminPage() {
  return <Suspense fallback={<main className="min-h-screen bg-[#f6f4f2] p-6 text-[#17394b]"><div className="mx-auto max-w-4xl animate-pulse rounded-2xl border border-[#dce4e5] bg-white p-8"><p className="text-sm text-[#617986]">Loading secure admin workspace…</p><div className="mt-6 h-24 rounded-xl bg-[#edf2f2]" /></div></main>}><AdminWorkspace /></Suspense>;
}

async function AdminWorkspace() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (user.app_metadata?.role !== "admin") redirect("/dashboard");

  const [{ data: overviewData, error: overviewError }, reportLoad] = await Promise.all([
    supabase.rpc("get_admin_control_overview"),
    (async () => {
      const rows: AdminReport[] = [];
      for (let offset = 0; offset < 100_000; offset += 1000) {
        const { data, error } = await supabase.from("reports")
          .select("id,title,description,area,category,priority,status,created_at")
          .order("created_at", { ascending: false })
          .range(offset, offset + 999);
        if (error) return { rows, error: true };
        rows.push(...(data ?? []) as AdminReport[]);
        if ((data?.length ?? 0) < 1000) return { rows, error: false };
      }
      return { rows, error: false };
    })(),
  ]);
  const overview = (overviewData ?? null) as Overview | null;

  return <main className="page-transition min-h-screen bg-[#f6f4f2] text-[#17394b] lg:flex">
    <AppSidebar activePath="/admin" />
    <section className="mx-auto min-w-0 w-full max-w-[1500px] px-4 py-7 sm:px-7 lg:flex-1 lg:px-10 lg:py-10">
      <header className="app-page-heading mb-8 border-b border-[#dce4e5] pb-6">
        <p className="eyebrow"><span className="eyebrow-dot" />Platform operations</p>
        <h1 className="mt-3 text-4xl font-medium tracking-[-0.06em] text-[#17394b] sm:text-5xl">Admin control center<span className="text-[#00668c]">.</span></h1>
        <p className="mt-2 text-sm text-[#617986]">Review civic reports, platform activity, and account moderation.</p>
      </header>
      {overviewError || reportLoad.error || !overview ? <div role="alert" className="rounded-xl border border-[#f1c4bd] bg-white p-5 text-sm text-[#963c34]">The admin workspace could not load. Confirm that the admin control migration is applied and try again.</div> : <AdminControlCenter counts={overview} reports={reportLoad.rows} />}
    </section>
  </main>;
}
