import Link from "next/link";
import { redirect } from "next/navigation";
import { AppSidebar } from "@/components/app-sidebar";
import { InteractiveReportMap, type MapReport } from "@/components/interactive-report-map";
import { createClient } from "@/lib/supabase/server";

export default async function MapPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data, error } = await supabase
    .from("reports")
    .select("id,title,description,area,category,priority,status,created_at,latitude,longitude")
    .order("created_at", { ascending: false });

  return (
    <main className="page-transition min-h-screen bg-[#f6f4f2] text-[#17394b] lg:flex">
      <AppSidebar activePath="/map" />
      <section className="mx-auto min-w-0 w-full max-w-[1600px] px-4 py-7 sm:px-7 lg:flex-1 lg:px-10 lg:py-10">
        <header className="app-page-heading mb-7 flex flex-col gap-4 border-b border-[#dce4e5] pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow"><span className="eyebrow-dot" />Explore your city</p>
            <h1 className="mt-3 text-4xl font-medium tracking-[-0.06em] text-[#17394b]">Issue map<span className="text-[#00668c]">.</span></h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-[#617986]">See reported civic issues by location, and find the patterns affecting nearby areas.</p>
          </div>
          <Link href="/reports/new" className="button button-primary w-fit">Submit an issue</Link>
        </header>
        {error ? (
          <div role="alert" className="rounded-xl border border-[#f1c4bd] bg-[#fff1ee] p-5 text-sm leading-6 text-[#963c34]">
            <p className="font-semibold">Map reports could not be loaded.</p>
            <p className="mt-1">Refresh and try again. If this installation has not applied the URBIX map migration, apply `20261210000200_urbix_report_coordinates.sql` first.</p>
          </div>
        ) : (
          <InteractiveReportMap reports={(data ?? []) as MapReport[]} />
        )}
      </section>
    </main>
  );
}
