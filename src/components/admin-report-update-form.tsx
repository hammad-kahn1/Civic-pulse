"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Send } from "lucide-react";

const statuses = ["Open", "In Progress", "Resolved", "Closed"];

export function AdminReportUpdateForm({ reportId, currentStatus }: { reportId: string; currentStatus: string | null }) {
  const router = useRouter();
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setMessage("");
    setError(false);
    try {
      const response = await fetch(`/api/reports/${encodeURIComponent(reportId)}/updates`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description, ...(status ? { status } : {}) }),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const detail = typeof payload === "object" && payload !== null && "error" in payload && typeof payload.error === "string" ? payload.error : "The update could not be published.";
        throw new Error(detail);
      }
      setDescription("");
      setStatus("");
      setMessage("Progress update published.");
      router.refresh();
    } catch (cause) {
      setError(true);
      setMessage(cause instanceof Error ? cause.message : "The update could not be published.");
    } finally {
      setPending(false);
    }
  }

  return <form onSubmit={submit} className="space-y-4">
    <div>
      <label htmlFor="progress-update" className="mb-2 block text-sm font-medium text-[#17394b]">Progress update</label>
      <textarea id="progress-update" required minLength={10} maxLength={2000} rows={4} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe the work or review completed…" className="w-full resize-y rounded-lg border border-[#dce4e5] bg-white px-3.5 py-3 text-sm text-[#17394b] outline-none transition placeholder:text-[#91a0a6] focus:border-[#00668c] focus:ring-2 focus:ring-[#43b7c5]/20" />
      <p className="mt-1 text-xs text-[#718993]">10–2,000 characters. Updates are permanent activity records.</p>
    </div>
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex-1">
        <label htmlFor="report-status" className="mb-2 block text-sm font-medium text-[#17394b]">Change status <span className="font-normal text-[#718993]">(optional)</span></label>
        <select id="report-status" value={status} onChange={(event) => setStatus(event.target.value)} className="min-h-10 w-full rounded-lg border border-[#dce4e5] bg-white px-3 text-sm text-[#17394b] outline-none focus:border-[#00668c] focus:ring-2 focus:ring-[#43b7c5]/20">
          <option value="">Keep current status{currentStatus ? ` (${currentStatus})` : ""}</option>
          {statuses.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </div>
      <button type="submit" disabled={pending || description.trim().length < 10} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#00668c] px-4 text-sm font-semibold text-white transition hover:bg-[#0c7795] disabled:cursor-not-allowed disabled:opacity-60">
        {pending ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
        {pending ? "Publishing…" : "Publish update"}
      </button>
    </div>
    {message ? <p role={error ? "alert" : "status"} className={`text-sm ${error ? "text-[#963c34]" : "text-[#186783]"}`}>{message}</p> : null}
  </form>;
}
