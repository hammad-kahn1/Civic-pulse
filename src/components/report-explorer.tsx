"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUp, LoaderCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export type CivicReport = {
  id: string | number;
  title: string | null;
  description: string | null;
  area: string | null;
  category: string | null;
  priority: string | null;
  status: string | null;
  ai_summary?: string | null;
  ai_suggested_action?: string | null;
  ai_analysis_source?: string | null;
  created_at?: string | null;
};

export type VoteStat = { report_id: string; vote_count: number; voted_by_me: boolean };

export function ReportExplorer({
  initialReports,
  initialVoteStats,
  errorMessage,
}: {
  initialReports: CivicReport[];
  initialVoteStats: VoteStat[];
  errorMessage?: string;
}) {
  const router = useRouter();
  const [voteStats, setVoteStats] = useState(initialVoteStats);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState(errorMessage ?? "");

  const reports = initialReports;

  async function toggleVote(report: CivicReport) {
    const reportId = String(report.id);
    if (pendingId) return;
    setPendingId(reportId);
    setError("");
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.replace("/login");
      return;
    }

    const current = voteStats.find((item) => item.report_id === reportId);
    const result = current?.voted_by_me
      ? await supabase.from("report_votes").delete().eq("report_id", report.id).eq("user_id", user.id)
      : await supabase.from("report_votes").insert({ report_id: report.id, user_id: user.id });
    if (result.error) {
      setError("Your vote could not be saved. Please try again.");
      setPendingId(null);
      return;
    }

    const { data, error: statsError } = await supabase.rpc("get_report_vote_stats", {
      p_report_ids: reports.map((item) => String(item.id)),
    });
    if (statsError) setError("Vote saved, but counts could not refresh. Reload to see the latest totals.");
    else setVoteStats((data ?? []) as VoteStat[]);
    setPendingId(null);
  }

  if (errorMessage) {
    return <p role="alert" className="rounded-xl border border-rose-300/20 bg-rose-300/[0.06] p-5 text-sm text-rose-100">{errorMessage}</p>;
  }

  if (reports.length === 0) {
    return <div className="rounded-2xl border border-white/[0.08] bg-[#101a2c] px-6 py-12 text-center">
      <h2 className="font-semibold text-white">No reports yet</h2>
      <p className="mt-2 text-sm text-slate-400">Be the first to share a civic issue in your community.</p>
    </div>;
  }

  return <div className="space-y-4">
    {error ? <p role="alert" className="rounded-xl border border-rose-300/20 bg-rose-300/[0.06] p-4 text-sm text-rose-100">{error}</p> : null}
    {reports.map((report) => {
      const stats = voteStats.find((item) => item.report_id === String(report.id));
      const pending = pendingId === String(report.id);
      return <article key={String(report.id)} className="rounded-2xl border border-white/[0.08] bg-[#101a2c] p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-white">{report.title || "Untitled report"}</h2>
              <span className="rounded-full border border-lime-300/15 bg-lime-300/[0.07] px-2.5 py-1 text-xs text-lime-100">{report.category || "Other"}</span>
            </div>
            <p className="mt-2 text-sm text-slate-400">{report.area || "Area not provided"} <span aria-hidden="true">·</span> {report.priority || "Priority pending"} <span aria-hidden="true">·</span> {report.status || "Status pending"}</p>
            <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-300">{report.description}</p>
            {report.ai_summary ? <div className="mt-4 rounded-xl border border-white/[0.07] bg-white/[0.025] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-lime-200">AI summary <span className="normal-case text-slate-500">· {report.ai_analysis_source === "demo" ? "Demo analysis" : "AI suggestion"}</span></p>
              <p className="mt-2 text-sm leading-6 text-slate-300">{report.ai_summary}</p>
              {report.ai_suggested_action ? <p className="mt-2 text-xs leading-5 text-slate-500"><span className="font-medium text-slate-400">Suggested action:</span> {report.ai_suggested_action} This is a suggestion, not an official decision.</p> : null}
            </div> : null}
          </div>
          <button type="button" onClick={() => void toggleVote(report)} disabled={pending}
            aria-pressed={stats?.voted_by_me ?? false}
            className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition disabled:opacity-50 ${stats?.voted_by_me ? "border-lime-300/30 bg-lime-300/10 text-lime-100" : "border-white/10 text-slate-300 hover:border-lime-300/30 hover:text-lime-100"}`}>
            {pending ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ArrowUp className="h-4 w-4" aria-hidden="true" />}
            {stats?.voted_by_me ? "Voted" : "Upvote"} · {stats?.vote_count ?? 0}
          </button>
        </div>
      </article>;
    })}
  </div>;
}
