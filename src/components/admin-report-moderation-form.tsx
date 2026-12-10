"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, ShieldCheck } from "lucide-react";

export function AdminReportModerationForm({ reportId }: { reportId: string }) {
  const router = useRouter();
  const [category, setCategory] = useState("inappropriate");
  const [decision, setDecision] = useState("no_action");
  const [reason, setReason] = useState("");
  const [relatedReportId, setRelatedReportId] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setMessage("");
    try {
      const response = await fetch(`/api/admin/reports/${encodeURIComponent(reportId)}/moderation`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, decision, reason, ...(relatedReportId.trim() ? { relatedReportId: relatedReportId.trim() } : {}) }),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(typeof payload === "object" && payload !== null && "error" in payload && typeof payload.error === "string" ? payload.error : "The moderation record could not be saved.");
      setReason("");
      setMessage("Moderation decision recorded in the permanent history.");
      setFailed(false);
      router.refresh();
    } catch (error) {
      setFailed(true);
      setMessage(error instanceof Error ? error.message : "The moderation record could not be saved.");
    } finally { setPending(false); }
  }

  return <form onSubmit={submit} className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-2">
      <div><label htmlFor="moderation-category" className="mb-2 block text-sm font-medium text-[#17394b]">Review category</label><select id="moderation-category" value={category} onChange={(event) => setCategory(event.target.value)} className="min-h-10 w-full rounded-lg border border-[#dce4e5] bg-white px-3 text-sm"><option value="inappropriate">Inappropriate</option><option value="misleading">Misleading</option><option value="duplicate">Duplicate</option><option value="abusive">Abusive</option><option value="other">Other</option></select></div>
      <div><label htmlFor="moderation-decision" className="mb-2 block text-sm font-medium text-[#17394b]">Decision</label><select id="moderation-decision" value={decision} onChange={(event) => setDecision(event.target.value)} className="min-h-10 w-full rounded-lg border border-[#dce4e5] bg-white px-3 text-sm"><option value="no_action">No action</option><option value="marked_duplicate">Mark as duplicate</option><option value="actioned">Action taken</option><option value="restored">Restore report</option></select></div>
    </div>
    {category === "duplicate" ? <div><label htmlFor="related-report" className="mb-2 block text-sm font-medium text-[#17394b]">Related report ID <span className="font-normal text-[#718993]">(optional)</span></label><input id="related-report" value={relatedReportId} onChange={(event) => setRelatedReportId(event.target.value)} maxLength={128} className="min-h-10 w-full rounded-lg border border-[#dce4e5] bg-white px-3 text-sm" placeholder="Paste the matching report ID" /></div> : null}
    <div><label htmlFor="moderation-reason" className="mb-2 block text-sm font-medium text-[#17394b]">Decision notes</label><textarea id="moderation-reason" required minLength={3} maxLength={2000} rows={3} value={reason} onChange={(event) => setReason(event.target.value)} className="w-full rounded-lg border border-[#dce4e5] bg-white px-3 py-2.5 text-sm" placeholder="Record the reason for this decision…" /></div>
    <button type="submit" disabled={pending || reason.trim().length < 3} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#17394b] px-4 text-sm font-semibold text-white transition hover:bg-[#234e63] disabled:opacity-60">{pending ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ShieldCheck className="h-4 w-4" aria-hidden="true" />}{pending ? "Recording…" : "Record decision"}</button>
    {message ? <p role={failed ? "alert" : "status"} className={`text-sm ${failed ? "text-[#963c34]" : "text-[#186783]"}`}>{message}</p> : null}
  </form>;
}
