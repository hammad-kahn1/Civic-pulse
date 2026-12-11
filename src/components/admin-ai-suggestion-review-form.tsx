"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, ShieldCheck, XCircle } from "lucide-react";

export type AiSuggestionReview = { id: string; suggestion_type: string; decision: string; note: string; admin_id: string; created_at: string };

export function AdminAiSuggestionReviewForm({ reportId, suggestionType, history }: { reportId: string; suggestionType: "report_analysis" | "possible_duplicate"; history: AiSuggestionReview[]; }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  async function save(decision: "reviewed" | "dismissed") {
    if (pending || note.trim().length < 3) return;
    setPending(true); setMessage("");
    try {
      const response = await fetch(`/api/admin/reports/${encodeURIComponent(reportId)}/ai-review`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ suggestionType, decision, note }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(typeof payload?.error === "string" ? payload.error : "The review could not be recorded.");
      setFailed(false); setMessage(decision === "reviewed" ? "Review recorded." : "Suggestion dismissal recorded."); setNote("");
      router.refresh();
    } catch (error) { setFailed(true); setMessage(error instanceof Error ? error.message : "The review could not be recorded."); }
    finally { setPending(false); }
  }

  return <div className="mt-4 border-t border-[#e7ecec] pt-4">
    <label htmlFor={`ai-review-note-${suggestionType}`} className="mb-2 block text-xs font-medium text-[#48606e]">Administrator review note</label>
    <textarea id={`ai-review-note-${suggestionType}`} required minLength={3} maxLength={1000} rows={2} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Why is this suggestion useful or not useful?" className="w-full rounded-lg border border-[#dce4e5] bg-white px-3 py-2.5 text-sm text-[#17394b]" />
    <div className="mt-2 flex flex-wrap gap-2"><button type="button" disabled={pending || note.trim().length < 3} onClick={() => void save("reviewed")} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#00668c] px-3 text-xs font-semibold text-white disabled:opacity-50">{pending ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}Mark reviewed</button><button type="button" disabled={pending || note.trim().length < 3} onClick={() => void save("dismissed")} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#dce4e5] bg-white px-3 text-xs font-medium text-[#617986] disabled:opacity-50"><XCircle className="h-3.5 w-3.5" aria-hidden="true"/>Dismiss suggestion</button></div>
    {message ? <p role={failed ? "alert" : "status"} className={`mt-2 text-xs ${failed ? "text-[#963c34]" : "text-[#186783]"}`}>{message}</p> : null}
    {history.length ? <ol className="mt-4 space-y-2">{history.slice(0, 5).map((entry) => <li key={entry.id} className="rounded-lg bg-[#f6f8f7] p-3 text-xs"><p className="font-medium capitalize text-[#17394b]">{entry.decision} · {new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(entry.created_at))}</p><p className="mt-1 leading-5 text-[#617986]">{entry.note}</p><p className="mt-1 font-mono text-[10px] text-[#91a0a6]">Admin {entry.admin_id.slice(0, 8)}</p></li>)}</ol> : <p className="mt-3 text-xs text-[#91a0a6]">No administrator review recorded.</p>}
  </div>;
}
