"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, BookmarkCheck, LoaderCircle, UserRoundPlus, UserRoundCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function ReportTrackingActions({
  reportId,
  initialFollowing,
  initialSaved,
  compact = false,
}: {
  reportId: string | number;
  initialFollowing: boolean;
  initialSaved: boolean;
  compact?: boolean;
}) {
  const router = useRouter();
  const [following, setFollowing] = useState(initialFollowing);
  const [saved, setSaved] = useState(initialSaved);
  const [pending, setPending] = useState<"follow" | "bookmark" | null>(null);
  const [message, setMessage] = useState("");

  async function toggle(kind: "follow" | "bookmark") {
    if (pending) return;
    setPending(kind);
    setMessage("");
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      setPending(null);
      router.replace("/login");
      return;
    }

    const active = kind === "follow" ? following : saved;
    const result = active
      ? await supabase.from("report_tracking").delete().eq("report_id", reportId).eq("user_id", user.id).eq("kind", kind)
      : await supabase.from("report_tracking").insert({ report_id: reportId, user_id: user.id, kind });

    if (result.error) {
      setMessage(active
        ? `Could not remove this ${kind === "follow" ? "follow" : "saved report"}. Try again.`
        : `Could not ${kind === "follow" ? "follow" : "save"} this report. Try again.`);
      setPending(null);
      return;
    }
    if (kind === "follow") setFollowing(!active);
    else setSaved(!active);
    setMessage(kind === "follow"
      ? active ? "Report unfollowed." : "You are following this report."
      : active ? "Report removed from saved." : "Report saved privately to your account.");
    setPending(null);
    router.refresh();
  }

  const buttonClass = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[#dce4e5] bg-white px-3.5 text-sm font-medium text-[#48606e] transition hover:border-[#00668c]/40 hover:text-[#00668c] disabled:cursor-wait disabled:opacity-60";
  return (
    <div className={compact ? "space-y-1" : "space-y-2"}>
      <div className={compact ? "flex flex-wrap gap-2" : "flex flex-wrap gap-2"}>
        <button type="button" className={buttonClass} onClick={() => void toggle("follow")} disabled={pending !== null} aria-pressed={following}>
          {pending === "follow" ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : following ? <UserRoundCheck className="h-4 w-4" aria-hidden="true" /> : <UserRoundPlus className="h-4 w-4" aria-hidden="true" />}
          {following ? "Following" : "Follow"}
        </button>
        <button type="button" className={buttonClass} onClick={() => void toggle("bookmark")} disabled={pending !== null} aria-pressed={saved}>
          {pending === "bookmark" ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : saved ? <BookmarkCheck className="h-4 w-4" aria-hidden="true" /> : <Bookmark className="h-4 w-4" aria-hidden="true" />}
          {saved ? "Saved" : "Save"}
        </button>
      </div>
      {message ? <p className="text-xs text-[#617986]" role="status">{message}</p> : null}
    </div>
  );
}

export type TrackedReport = {
  id: string | number;
  title?: string | null;
  area?: string | null;
  category?: string | null;
  status?: string | null;
};

export function DashboardTrackingSections({
  followed,
  saved,
  loadError = false,
}: {
  followed: TrackedReport[];
  saved: TrackedReport[];
  loadError?: boolean;
}) {
  const section = (title: string, description: string, reports: TrackedReport[], empty: string, kind: string) => (
    <section className="app-surface mt-6 overflow-hidden">
      <header className="border-b border-[#dce4e5] px-5 py-4 sm:px-6">
        <h2 className="text-lg font-medium tracking-tight text-[#17394b]">{title}</h2>
        <p className="mt-1 text-xs text-[#718993]">{description}</p>
      </header>
      {loadError ? <p role="alert" className="px-5 py-5 text-sm text-[#963c34]">Your report tracking could not load. Apply the report tracking migration, then refresh.</p> :
        reports.length === 0 ? <p className="px-5 py-6 text-sm text-[#718993]">{empty}</p> :
        <ul className="divide-y divide-[#e7ecec]">{reports.map((report) => <li key={`${kind}-${report.id}`} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="min-w-0"><Link href={`/reports/${encodeURIComponent(String(report.id))}`} className="block truncate text-sm font-semibold text-[#17394b] hover:text-[#00668c]">{report.title || "Untitled report"}</Link><p className="mt-1 truncate text-xs text-[#718993]">{report.area || "Area not provided"} · {report.category || "Other"} · {report.status || "Status pending"}</p></div>
          <ReportTrackingActions reportId={report.id} initialFollowing={kind === "follow"} initialSaved={kind === "bookmark"} compact />
        </li>)}</ul>}
    </section>
  );

  return <>
    {section("Followed reports", "Reports you follow for future progress updates.", followed, "Reports you follow will appear here.", "follow")}
    {section("Saved reports", "Private bookmarks visible only to your account.", saved, "Reports you save will appear here.", "bookmark")}
  </>;
}
