import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CalendarDays, MapPin, MessageSquareText } from "lucide-react";
import { AdminReportUpdateForm } from "@/components/admin-report-update-form";
import { AdminReportModerationForm } from "@/components/admin-report-moderation-form";
import { AdminAiSuggestionReviewForm, type AiSuggestionReview } from "@/components/admin-ai-suggestion-review-form";
import { AppSidebar } from "@/components/app-sidebar";
import { ReportTrackingActions } from "@/components/report-tracking-actions";
import { Reveal } from "@/components/reveal";
import { createClient } from "@/lib/supabase/server";

type Report = {
  id: string | number;
  user_id: string | null;
  title: string | null;
  description: string | null;
  area: string | null;
  category: string | null;
  priority: string | null;
  status: string | null;
  ai_summary: string | null;
  ai_suggested_category: string | null;
  ai_suggested_priority: string | null;
  ai_key_issue: string | null;
  ai_suggested_action: string | null;
  ai_explanation: string | null;
  ai_analysis_source: string | null;
  ai_analysis_note: string | null;
  created_at: string | null;
  latitude: number | null;
  longitude: number | null;
};

type Activity = {
  id: string;
  event_type: string;
  description: string;
  actor_id: string | null;
  created_at: string;
};

type ModerationEvent = {
  id: string;
  category: string;
  decision: string;
  reason: string;
  actor_id: string | null;
  related_report_id: string | number | null;
  created_at: string;
};

const eventTitles: Record<string, string> = {
  report_submitted: "Report submitted",
  report_reviewed: "Report reviewed",
  status_changed: "Status changed",
  update_posted: "Progress update",
  report_resolved: "Report resolved",
};

function dateLabel(value: string | null | undefined) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function activityActor(event: Activity) {
  if (!event.actor_id) return "URBIX system";
  if (event.event_type === "update_posted" || event.event_type === "report_reviewed" || event.event_type === "status_changed" || event.event_type === "report_resolved") return "URBIX administrator";
  return "Community member";
}

export default async function ReportDetailPage({ params }: PageProps<"/reports/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: reportData, error: reportError } = await supabase
    .from("reports")
    .select("id,user_id,title,description,area,category,priority,status,ai_summary,ai_suggested_category,ai_suggested_priority,ai_key_issue,ai_suggested_action,ai_explanation,ai_analysis_source,ai_analysis_note,created_at,latitude,longitude")
    .eq("id", id)
    .maybeSingle();
  if (!reportData && !reportError) notFound();

  if (reportError) {
    return <main className="min-h-screen bg-[#f6f4f2] text-[#17394b] lg:flex"><AppSidebar activePath="/reports" /><section className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-7 lg:px-10"><p role="alert" className="rounded-xl border border-[#f1c4bd] bg-white p-5 text-sm text-[#963c34]">This report could not be loaded. Refresh and try again.</p></section></main>;
  }

  const report = reportData as Report;
  const [{ data: activity, error: activityError }, { data: tracking, error: trackingError }, { data: voteStats, error: voteError }] = await Promise.all([
    supabase.from("report_activity").select("id,event_type,description,actor_id,created_at").eq("report_id", report.id).order("created_at", { ascending: true }).order("id", { ascending: true }),
    supabase.from("report_tracking").select("kind").eq("report_id", report.id).eq("user_id", user.id),
    supabase.rpc("get_report_vote_stats", { p_report_ids: [String(report.id)] }),
  ]);
  const kinds = new Set((tracking ?? []).map((row) => row.kind));
  const voteCount = voteStats?.[0]?.vote_count ?? null;
  const isAdmin = user.app_metadata?.role === "admin";
  const { data: moderationHistory, error: moderationHistoryError } = isAdmin
    ? await supabase.from("report_moderation_events").select("id,category,decision,reason,actor_id,related_report_id,created_at").eq("report_id", report.id).order("created_at", { ascending: false })
    : { data: null, error: null };
  const { data: aiReviewHistory, error: aiReviewHistoryError } = isAdmin
    ? await supabase.from("urbix_ai_suggestion_reviews").select("id,suggestion_type,decision,note,admin_id,created_at").eq("report_id", report.id).order("created_at", { ascending: false }).limit(20)
    : { data: null, error: null };

  return (
    <main className="page-transition min-h-screen bg-[#f6f4f2] text-[#17394b] lg:flex">
      <AppSidebar activePath="/reports" />
      <section className="mx-auto min-w-0 w-full max-w-5xl px-4 py-7 sm:px-7 lg:flex-1 lg:px-10 lg:py-10">
        <Link href="/reports" className="inline-flex items-center gap-2 text-sm text-[#617986] transition hover:text-[#147b9a]"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> All reports</Link>
        <header className="app-page-heading mt-7 border-b border-[#dce4e5] pb-7">
          <p className="eyebrow"><span className="eyebrow-dot" />Community report</p>
          <h1 className="mt-3 max-w-4xl text-4xl font-medium tracking-[-0.06em] text-[#17394b] sm:text-5xl">{report.title || "Untitled report"}<span className="text-[#00668c]">.</span></h1>
          <div className="mt-4 flex flex-wrap items-center gap-2"><span className="rounded-full border border-[#00668c]/15 bg-[#00668c]/[0.07] px-3 py-1 text-xs font-medium text-[#186783]">Reported category · {report.category || "Other"}</span><span className="rounded-full bg-white px-3 py-1 text-xs text-[#48606e]">Reported urgency · {report.priority || "Not provided"}</span><span className="rounded-full border border-[#dce4e5] bg-white px-3 py-1 text-xs text-[#48606e]">{report.status || "Status pending"}</span></div>
          <p className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#617986]"><span className="inline-flex items-center gap-2"><MapPin className="h-4 w-4 text-[#00668c]" aria-hidden="true" />{report.area || "Location not provided"}{typeof report.latitude === "number" && typeof report.longitude === "number" ? <span className="text-xs text-[#91a0a6]">({report.latitude.toFixed(5)}, {report.longitude.toFixed(5)})</span> : null}</span><span className="inline-flex items-center gap-2"><CalendarDays className="h-4 w-4 text-[#00668c]" aria-hidden="true" />Submitted {dateLabel(report.created_at)}</span>{report.user_id ? <Link href={`/profile/${encodeURIComponent(report.user_id)}`} className="text-[#147b9a] transition hover:text-[#00668c]">View contributor profile</Link> : null}</p>
        </header>

        <div className="grid gap-8 pt-7 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-7">
            <section><h2 className="text-lg font-semibold text-[#17394b]">Issue description</h2><p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-[#48606e]">{report.description || "No description provided."}</p></section>
            {report.ai_summary || report.ai_suggested_action || report.ai_key_issue ? <section className="rounded-xl border border-[#dce4e5] bg-white p-5 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><p className="eyebrow"><span className="eyebrow-dot" />AI-generated suggestions</p><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide ${report.ai_analysis_source === "openai" ? "bg-[#e8f2f5] text-[#186783]" : "bg-[#f7f2e5] text-[#765e2a]"}`}>{report.ai_analysis_source === "openai" ? "AI model" : "Rule-based demo fallback"}</span></div>{report.ai_analysis_note ? <p className="mt-3 rounded-lg bg-[#f7f9f8] p-3 text-xs leading-5 text-[#617986]">{report.ai_analysis_note}</p> : null}{report.ai_suggested_category || report.ai_suggested_priority ? <div className="mt-4 flex flex-wrap gap-2">{report.ai_suggested_category ? <span className="rounded-full bg-[#edf2f2] px-3 py-1 text-xs text-[#48606e]">Suggested category · {report.ai_suggested_category}</span> : null}{report.ai_suggested_priority ? <span className="rounded-full bg-[#edf2f2] px-3 py-1 text-xs text-[#48606e]">Suggested priority · {report.ai_suggested_priority}</span> : null}</div> : null}{report.ai_key_issue ? <p className="mt-4 text-sm font-semibold text-[#17394b]">Key issue: {report.ai_key_issue}</p> : null}{report.ai_summary ? <p className="mt-2 text-sm leading-6 text-[#48606e]">{report.ai_summary}</p> : null}{report.ai_explanation ? <p className="mt-3 border-t border-[#e7ecec] pt-3 text-sm leading-6 text-[#617986]"><strong className="font-medium text-[#17394b]">Why this was suggested:</strong> {report.ai_explanation}</p> : null}{report.ai_suggested_action ? <p className="mt-3 text-sm leading-6 text-[#617986]"><strong className="font-medium text-[#17394b]">Suggested administrative action:</strong> {report.ai_suggested_action}</p> : null}<p className="mt-3 text-xs text-[#718993]">For community context only. Suggestions are not official classifications, priorities, or decisions.</p>{isAdmin ? aiReviewHistoryError ? <p role="alert" className="mt-3 text-xs text-[#963c34]">AI review history is unavailable. Apply the civic intelligence migration.</p> : <AdminAiSuggestionReviewForm reportId={String(report.id)} suggestionType="report_analysis" history={(aiReviewHistory ?? []).filter((event) => event.suggestion_type === "report_analysis") as AiSuggestionReview[]} /> : null}</section> : null}
            <section className="border-t border-[#dce4e5] pt-6">
              <div className="flex items-center gap-2"><MessageSquareText className="h-4 w-4 text-[#00668c]" aria-hidden="true" /><h2 className="text-lg font-semibold text-[#17394b]">Report activity</h2></div>
              {activityError ? <p role="alert" className="mt-4 rounded-lg border border-[#f1c4bd] bg-white p-4 text-sm text-[#963c34]">Activity history could not be loaded. Apply the report tracking migration and refresh.</p> : activity?.length ? <ol className="mt-5 space-y-0">{(activity as Activity[]).map((event, index) => <Reveal key={event.id} delay={Math.min(index, 5) * 45}><li className="relative grid grid-cols-[20px_minmax(0,1fr)] gap-3 pb-6 last:pb-0"><span aria-hidden="true" className="relative mt-1.5 flex justify-center"><span className="z-10 h-2.5 w-2.5 rounded-full bg-[#00668c] ring-4 ring-[#eaf2f3]" />{index < (activity?.length ?? 0) - 1 ? <span className="absolute top-3 h-full w-px bg-[#dce4e5]" /> : null}</span><div><div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between"><h3 className="text-sm font-semibold text-[#17394b]">{eventTitles[event.event_type] || "Report activity"}</h3><time className="text-xs text-[#718993]">{dateLabel(event.created_at)}</time></div><p className="mt-1 text-sm leading-6 text-[#48606e]">{event.description}</p><p className="mt-1 text-xs text-[#91a0a6]">{activityActor(event)}</p></div></li></Reveal>)}</ol> : <p className="mt-4 rounded-lg border border-[#dce4e5] bg-white p-4 text-sm text-[#617986]">No report activity has been recorded yet.</p>}
            </section>
            {isAdmin ? <>
              <section className="rounded-xl border border-[#dce4e5] bg-white p-5 sm:p-6"><p className="eyebrow"><span className="eyebrow-dot" />Administrator tools</p><h2 className="mt-2 text-lg font-semibold text-[#17394b]">Publish progress</h2><p className="mb-4 mt-1 text-sm leading-6 text-[#617986]">This update will be permanently added to the activity history.</p><AdminReportUpdateForm reportId={String(report.id)} currentStatus={report.status} /></section>
              <section className="rounded-xl border border-[#dce4e5] bg-white p-5 sm:p-6"><p className="eyebrow"><span className="eyebrow-dot" />Content moderation</p><h2 className="mt-2 text-lg font-semibold text-[#17394b]">Record a review decision</h2><p className="mb-4 mt-1 text-sm leading-6 text-[#617986]">Moderation records are permanent and identify the administrator and related report.</p><AdminReportModerationForm reportId={String(report.id)} /></section>
              <section className="rounded-xl border border-[#dce4e5] bg-white p-5 sm:p-6"><h2 className="text-lg font-semibold text-[#17394b]">Moderation history</h2>{moderationHistoryError ? <p role="alert" className="mt-3 text-sm text-[#963c34]">History is unavailable. Apply the admin control center migration.</p> : moderationHistory?.length ? <ol className="mt-4 space-y-4">{(moderationHistory as ModerationEvent[]).map((event) => <li key={event.id} className="border-l-2 border-[#43b7c5] pl-4"><div className="flex flex-wrap justify-between gap-2"><p className="text-sm font-semibold capitalize text-[#17394b]">{event.category} · {event.decision.replaceAll("_", " ")}</p><time className="text-xs text-[#718993]">{dateLabel(event.created_at)}</time></div><p className="mt-1 text-sm leading-6 text-[#617986]">{event.reason}</p><p className="mt-1 text-xs text-[#91a0a6]">Administrator {event.actor_id ? `· ${event.actor_id.slice(0, 8)}` : "· account unavailable"}{event.related_report_id ? <> · <Link href={`/reports/${encodeURIComponent(String(event.related_report_id))}`} className="text-[#147b9a] hover:text-[#00668c]">Related report</Link></> : null}</p></li>)}</ol> : <p className="mt-3 text-sm text-[#718993]">No moderation decisions have been recorded.</p>}</section>
            </> : null}
          </div>
          <aside className="space-y-4 lg:sticky lg:top-8 lg:self-start">
            <section className="rounded-xl border border-[#dce4e5] bg-white p-5"><p className="text-xs font-semibold uppercase tracking-[.14em] text-[#718993]">Community support</p><p className="mt-3 text-3xl font-semibold tracking-tight text-[#17394b]">{voteError || voteCount === null ? "—" : voteCount.toLocaleString()}</p><p className="mt-1 text-sm text-[#617986]">{voteCount === 1 ? "vote" : "votes"}</p>{voteError ? <p role="status" className="mt-2 text-xs text-[#963c34]">Vote count unavailable.</p> : null}</section>
            {trackingError ? <p role="alert" className="rounded-lg border border-[#f1c4bd] bg-white p-4 text-sm text-[#963c34]">Follow and save controls are unavailable until the report tracking migration is applied.</p> : <section className="rounded-xl border border-[#dce4e5] bg-white p-5"><p className="mb-3 text-xs font-semibold uppercase tracking-[.14em] text-[#718993]">Keep track</p><ReportTrackingActions reportId={report.id} initialFollowing={kinds.has("follow")} initialSaved={kinds.has("bookmark")} /></section>}
            <section className="rounded-xl border border-[#dce4e5] bg-[#edf2f2] p-5"><p className="text-sm font-medium text-[#17394b]">Attachments</p><p className="mt-1 text-xs leading-5 text-[#617986]">This project’s checked-in report schema has no image attachment fields or storage integration.</p></section>
          </aside>
        </div>
      </section>
    </main>
  );
}
