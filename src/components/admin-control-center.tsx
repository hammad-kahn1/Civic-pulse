"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, CheckCircle2, Clock3, FileText, LoaderCircle, Search, ShieldAlert, Users } from "lucide-react";

export type AdminCounts = {
  total_users: number;
  total_reports: number;
  pending_reports: number;
  under_review_reports: number;
  resolved_reports: number;
  recent_activity: AdminActivity[];
};
export type AdminActivity = {
  event_id: string;
  event_type: string;
  description: string;
  created_at: string;
  report_id: string | null;
  actor_name: string;
  report_title: string | null;
};
export type AdminReport = {
  id: string | number;
  title: string | null;
  description: string | null;
  area: string | null;
  category: string | null;
  priority: string | null;
  status: string | null;
  created_at: string | null;
};
type DirectoryUser = { id: string; displayName: string; publicProfile: boolean; joinedAt: string; isAdmin: boolean; suspended: boolean };
type UserPayload = { users: DirectoryUser[]; total: number; page: number; pageSize: number; truncated: boolean };

const statusKey = (value: string | null) => value?.trim().toLowerCase().replaceAll("_", " ") ?? "";
const date = (value: string | null) => value ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "—";
const normalized = (value: string | null) => value?.trim().toLowerCase().replace(/\s+/g, " ") ?? "";

function reportStatusClass(status: string | null) {
  const key = statusKey(status);
  return ["resolved", "closed", "done"].includes(key) ? "border-[#b7dfd2] bg-[#e7f5ef] text-[#216f56]" : ["in progress", "in_progress", "reviewed", "under review", "under_review"].includes(key) ? "border-[#c5dce4] bg-[#e8f2f5] text-[#186783]" : "border-[#eadbb5] bg-[#fbf4e4] text-[#83621a]";
}

export function AdminControlCenter({ counts, reports }: { counts: AdminCounts; reports: AdminReport[] }) {
  const router = useRouter();
  const [section, setSection] = useState<"reports" | "users">("reports");
  const [reportSearch, setReportSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [userSearch, setUserSearch] = useState("");
  const [userPage, setUserPage] = useState(1);
  const [userRefresh, setUserRefresh] = useState(0);
  const [users, setUsers] = useState<UserPayload | null>(null);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState("");
  const [moderationTarget, setModerationTarget] = useState<{ id: string; action: "suspended" | "restored" } | null>(null);
  const [moderationReason, setModerationReason] = useState("");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [failed, setFailed] = useState(false);

  const duplicateIds = useMemo(() => {
    const groups = new Map<string, string[]>();
    for (const report of reports) {
      const key = `${normalized(report.title)}\u0000${normalized(report.area)}`;
      if (!normalized(report.title) || !normalized(report.area)) continue;
      groups.set(key, [...(groups.get(key) ?? []), String(report.id)]);
    }
    return new Set([...groups.values()].filter((ids) => ids.length > 1).flat());
  }, [reports]);

  const visibleReports = useMemo(() => reports.filter((report) => {
    const haystack = [report.title, report.description, report.area, report.category, String(report.id)].join(" ").toLowerCase();
    return (!reportSearch.trim() || haystack.includes(reportSearch.trim().toLowerCase())) && (statusFilter === "all" || statusKey(report.status) === statusFilter);
  }), [reports, reportSearch, statusFilter]);

  useEffect(() => {
    if (section !== "users") return;
    const controller = new AbortController();
    const search = new URLSearchParams({ q: userSearch, page: String(userPage) });
    fetch(`/api/admin/users?${search}`, { signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(typeof payload?.error === "string" ? payload.error : "The user directory could not be loaded.");
        setUsers(payload as UserPayload);
      })
      .catch((error: unknown) => { if (!controller.signal.aborted) setUsersError(error instanceof Error ? error.message : "The user directory could not be loaded."); })
      .finally(() => { if (!controller.signal.aborted) setUsersLoading(false); });
    return () => controller.abort();
  }, [section, userSearch, userPage, userRefresh]);

  async function moderateUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!moderationTarget || pending) return;
    setPending(true); setNotice("");
    try {
      const response = await fetch(`/api/admin/users/${encodeURIComponent(moderationTarget.id)}/moderation`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: moderationTarget.action, reason: moderationReason }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(typeof payload?.error === "string" ? payload.error : "The account action could not be completed.");
      setFailed(false); setNotice("Account action and moderation history saved."); setModerationTarget(null); setModerationReason("");
      setUserRefresh((value) => value + 1);
      router.refresh();
    } catch (error) { setFailed(true); setNotice(error instanceof Error ? error.message : "The account action could not be completed."); }
    finally { setPending(false); }
  }

  const cards = [
    { label: "Total users", value: counts.total_users, icon: Users, tone: "text-[#00668c]" },
    { label: "Total reports", value: counts.total_reports, icon: FileText, tone: "text-[#00668c]" },
    { label: "Pending", value: counts.pending_reports, icon: Clock3, tone: "text-[#98751e]" },
    { label: "Under review", value: counts.under_review_reports, icon: AlertTriangle, tone: "text-[#147b9a]" },
    { label: "Resolved", value: counts.resolved_reports, icon: CheckCircle2, tone: "text-[#268265]" },
  ];

  return <>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{cards.map(({ label, value, icon: Icon, tone }, index) => <article key={label} className="app-surface p-5" style={{ animationDelay: `${index * 45}ms` }}><div className="flex items-center justify-between text-sm text-[#617986]">{label}<Icon className={`h-5 w-5 ${tone}`} aria-hidden="true" /></div><p className="mt-4 text-3xl font-semibold tracking-tight text-[#17394b]">{value.toLocaleString()}</p></article>)}</div>

    <section className="app-surface mt-7 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dce4e5] px-5 py-4 sm:px-6"><div><p className="eyebrow eyebrow-muted">Operations queue</p><h2 className="mt-1 text-lg font-semibold text-[#17394b]">Manage platform records</h2></div><div role="tablist" aria-label="Admin directory" className="flex rounded-lg bg-[#edf2f2] p-1"><button role="tab" aria-selected={section === "reports"} onClick={() => setSection("reports")} className={`rounded-md px-3 py-2 text-sm ${section === "reports" ? "bg-white font-semibold text-[#00668c] shadow-sm" : "text-[#617986]"}`}>Reports</button><button role="tab" aria-selected={section === "users"} onClick={() => { setSection("users"); setUsersLoading(true); setUsersError(""); }} className={`rounded-md px-3 py-2 text-sm ${section === "users" ? "bg-white font-semibold text-[#00668c] shadow-sm" : "text-[#617986]"}`}>Users</button></div></div>

      {section === "reports" ? <>
        <div className="flex flex-col gap-3 border-b border-[#dce4e5] p-4 sm:flex-row sm:px-6"><label className="relative flex-1"><span className="sr-only">Search reports</span><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#718993]" aria-hidden="true" /><input value={reportSearch} onChange={(event) => setReportSearch(event.target.value)} placeholder="Search title, description, area or ID" className="min-h-10 w-full rounded-lg border border-[#dce4e5] bg-white pl-9 pr-3 text-sm outline-none focus:border-[#00668c]" /></label><label className="sm:w-52"><span className="sr-only">Filter reports by status</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="min-h-10 w-full rounded-lg border border-[#dce4e5] bg-white px-3 text-sm"><option value="all">All statuses</option><option value="open">Open</option><option value="pending">Pending</option><option value="in progress">In progress</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select></label></div>
        <p className="px-5 pt-4 text-xs text-[#718993] sm:px-6">{visibleReports.length} report{visibleReports.length === 1 ? "" : "s"} · Duplicate candidates match normalized title and area.</p>
        {visibleReports.length ? <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="text-xs uppercase tracking-wide text-[#718993]"><tr><th className="px-5 py-3 sm:px-6">Report</th><th className="px-4 py-3">Location</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Submitted</th><th className="px-4 py-3">Status</th><th className="px-5 py-3 sm:px-6">Review</th></tr></thead><tbody className="divide-y divide-[#e7ecec]">{visibleReports.map((report) => <tr key={String(report.id)} className="align-top hover:bg-[#f4f7f7]"><td className="max-w-[440px] px-5 py-4 sm:px-6"><Link href={`/reports/${encodeURIComponent(String(report.id))}`} className="font-medium text-[#17394b] hover:text-[#00668c]">{report.title || "Untitled report"}</Link><p className="mt-1 line-clamp-1 text-xs text-[#718993]">{report.description}</p><p className="mt-1 font-mono text-[10px] text-[#91a0a6]">ID {report.id}</p></td><td className="px-4 py-4 text-[#617986]">{report.area || "—"}</td><td className="px-4 py-4 text-[#617986]">{report.category || "—"}</td><td className="px-4 py-4 whitespace-nowrap text-xs text-[#718993]">{date(report.created_at)}</td><td className="px-4 py-4"><span className={`whitespace-nowrap rounded-full border px-2.5 py-1 text-xs ${reportStatusClass(report.status)}`}>{report.status || "Unknown"}</span></td><td className="px-5 py-4 sm:px-6">{duplicateIds.has(String(report.id)) ? <span className="inline-flex items-center gap-1 rounded-full bg-[#fff1ee] px-2.5 py-1 text-xs font-medium text-[#963c34]"><AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />Possible duplicate</span> : <span className="text-xs text-[#91a0a6]">No match</span>}<Link href={`/reports/${encodeURIComponent(String(report.id))}`} className="mt-2 block text-xs font-medium text-[#147b9a] hover:text-[#00668c]">Review report ↗</Link></td></tr>)}</tbody></table></div> : <div className="px-6 py-12 text-center text-sm text-[#617986]">No reports match these filters.</div>}
      </> : <div className="p-4 sm:p-6">
        <label className="relative mb-4 block"><span className="sr-only">Search community members by public name or account ID</span><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#718993]" aria-hidden="true" /><input value={userSearch} onChange={(event) => { setUserPage(1); setUserSearch(event.target.value); setUsersLoading(true); setUsersError(""); }} placeholder="Search public names or account ID" className="min-h-10 w-full rounded-lg border border-[#dce4e5] bg-white pl-9 pr-3 text-sm outline-none focus:border-[#00668c]" /></label>
        {usersLoading ? <div className="flex min-h-40 items-center justify-center gap-2 text-sm text-[#617986]"><LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />Loading community directory…</div> : usersError ? <p role="alert" className="rounded-lg border border-[#f1c4bd] bg-[#fff1ee] p-4 text-sm text-[#963c34]">{usersError}</p> : users ? <>
          <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="text-xs uppercase tracking-wide text-[#718993]"><tr><th className="px-4 py-3">Member</th><th className="px-4 py-3">Joined</th><th className="px-4 py-3">Account</th><th className="px-4 py-3">Access</th><th className="px-4 py-3">Moderation</th></tr></thead><tbody className="divide-y divide-[#e7ecec]">{users.users.map((member) => <tr key={member.id}><td className="px-4 py-4"><p className="font-medium text-[#17394b]">{member.displayName}</p><p className="mt-1 font-mono text-[10px] text-[#91a0a6]">{member.id}</p>{member.publicProfile ? <Link href={`/profile/${encodeURIComponent(member.id)}`} className="mt-1 inline-block text-xs text-[#147b9a] hover:text-[#00668c]">View public profile ↗</Link> : null}</td><td className="px-4 py-4 text-xs text-[#718993]">{date(member.joinedAt)}</td><td className="px-4 py-4">{member.isAdmin ? <span className="rounded-full bg-[#edf2f2] px-2.5 py-1 text-xs text-[#48606e]">Administrator</span> : <span className="text-xs text-[#617986]">Community member</span>}</td><td className="px-4 py-4">{member.suspended ? <span className="rounded-full bg-[#fff1ee] px-2.5 py-1 text-xs text-[#963c34]">Suspended</span> : <span className="rounded-full bg-[#e7f5ef] px-2.5 py-1 text-xs text-[#216f56]">Active</span>}</td><td className="px-4 py-4">{member.isAdmin ? <span className="text-xs text-[#91a0a6]">Protected</span> : <button type="button" onClick={() => { setModerationTarget({ id: member.id, action: member.suspended ? "restored" : "suspended" }); setModerationReason(""); }} className="inline-flex items-center gap-1 text-xs font-medium text-[#147b9a] hover:text-[#00668c]">{member.suspended ? <><ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />Restore account</> : <><ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />Suspend account</>}</button>}</td></tr>)}</tbody></table></div>
          {moderationTarget ? <form onSubmit={moderateUser} className="mt-5 rounded-xl border border-[#dce4e5] bg-[#f7f9f8] p-4"><div className="flex items-center gap-2 text-sm font-semibold text-[#17394b]"><ShieldAlert className="h-4 w-4 text-[#00668c]" aria-hidden="true" />{moderationTarget.action === "suspended" ? "Suspend this account" : "Restore this account"}</div><p className="mt-1 text-xs text-[#617986]">Record the reason. Admin accounts and your own account cannot be moderated here.</p><textarea required minLength={3} maxLength={1000} rows={2} value={moderationReason} onChange={(event) => setModerationReason(event.target.value)} placeholder="Reason for this account action" className="mt-3 w-full rounded-lg border border-[#dce4e5] bg-white px-3 py-2.5 text-sm"/><div className="mt-3 flex flex-wrap gap-2"><button disabled={pending || moderationReason.trim().length < 3} className="rounded-lg bg-[#17394b] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{pending ? "Saving…" : "Confirm and record"}</button><button type="button" onClick={() => setModerationTarget(null)} className="rounded-lg border border-[#dce4e5] bg-white px-4 py-2 text-sm text-[#48606e]">Cancel</button></div></form> : null}
          {notice ? <p role={failed ? "alert" : "status"} className={`mt-3 text-sm ${failed ? "text-[#963c34]" : "text-[#186783]"}`}>{notice}</p> : null}
          <div className="mt-4 flex items-center justify-between border-t border-[#e7ecec] pt-4 text-xs text-[#718993]"><span>{users.total.toLocaleString()} matching account{users.total === 1 ? "" : "s"}{users.truncated ? " · first 20,000 accounts searched" : ""}</span><div className="flex gap-2"><button disabled={userPage <= 1} onClick={() => setUserPage((page) => page - 1)} className="rounded-md border border-[#dce4e5] px-3 py-1.5 disabled:opacity-40">Previous</button><span className="px-2 py-1.5">Page {userPage}</span><button disabled={userPage * users.pageSize >= users.total} onClick={() => setUserPage((page) => page + 1)} className="rounded-md border border-[#dce4e5] px-3 py-1.5 disabled:opacity-40">Next</button></div></div>
        </> : <div className="py-12 text-center text-sm text-[#617986]">The user directory is empty.</div>}
      </div>}
    </section>

    <section className="mt-7 grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <article className="app-surface overflow-hidden"><header className="border-b border-[#dce4e5] px-5 py-4 sm:px-6"><p className="eyebrow eyebrow-muted">Audit trail</p><h2 className="mt-1 text-lg font-semibold text-[#17394b]">Recent platform activity</h2></header>{counts.recent_activity.length ? <ol className="divide-y divide-[#e7ecec]">{counts.recent_activity.map((event) => <li key={event.event_id} className="flex gap-3 px-5 py-4 sm:px-6"><span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#43b7c5] ring-4 ring-[#eaf2f3]" aria-hidden="true"/><div className="min-w-0 flex-1"><div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"><p className="text-sm font-medium text-[#17394b]">{event.event_type.replaceAll("_", " ")}</p><time className="text-xs text-[#91a0a6]">{date(event.created_at)}</time></div><p className="mt-1 text-sm text-[#617986]">{event.description}</p><p className="mt-1 text-xs text-[#91a0a6]">{event.actor_name}{event.report_id ? <> · <Link href={`/reports/${encodeURIComponent(event.report_id)}`} className="text-[#147b9a] hover:text-[#00668c]">{event.report_title || `Report ${event.report_id}`}</Link></> : ""}</p></div></li>)}</ol> : <p className="px-6 py-10 text-center text-sm text-[#617986]">No platform activity has been recorded yet.</p>}</article>
      <aside className="app-surface p-5 sm:p-6"><div className="flex items-center gap-2"><ShieldAlert className="h-4 w-4 text-[#00668c]" aria-hidden="true"/><h2 className="text-base font-semibold text-[#17394b]">Access model</h2></div><p className="mt-3 text-sm leading-6 text-[#617986]">Admin access is verified on every server request using the trusted Supabase app metadata role. Role assignment remains outside this interface.</p><p className="mt-3 border-t border-[#e7ecec] pt-3 text-xs leading-5 text-[#718993]">Directory responses omit email addresses and private profile names. Account moderation actions are written to an administrator-only history.</p></aside>
    </section>
  </>;
}
