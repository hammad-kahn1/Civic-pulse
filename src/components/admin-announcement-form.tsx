"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Send } from "lucide-react";

export function AdminAnnouncementForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setNotice("");
    setError(false);
    try {
      const response = await fetch("/api/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, message }),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const detail = typeof payload === "object" && payload !== null && "error" in payload && typeof payload.error === "string" ? payload.error : "The announcement could not be published.";
        throw new Error(detail);
      }
      setTitle("");
      setMessage("");
      setNotice("Announcement published to URBIX users.");
      router.refresh();
    } catch (cause) {
      setError(true);
      setNotice(cause instanceof Error ? cause.message : "The announcement could not be published.");
    } finally {
      setPending(false);
    }
  }

  return <section className="mb-6 rounded-2xl border border-[#dce4e5] bg-white p-5 sm:p-6">
    <p className="eyebrow"><span className="eyebrow-dot" />Administrator tools</p>
    <h2 className="mt-2 text-lg font-semibold text-[#17394b]">Publish a platform announcement</h2>
    <p className="mb-4 mt-1 text-sm text-[#617986]">Publishing sends one inbox item to each registered URBIX account.</p>
    <form onSubmit={submit} className="space-y-3">
      <div><label htmlFor="announcement-title" className="mb-1.5 block text-sm font-medium text-[#17394b]">Title</label><input id="announcement-title" value={title} onChange={(event) => setTitle(event.target.value)} required minLength={4} maxLength={160} className="min-h-10 w-full rounded-lg border border-[#dce4e5] px-3 py-2 text-sm text-[#17394b] outline-none focus:border-[#00668c] focus:ring-2 focus:ring-[#43b7c5]/20" placeholder="A clear, short announcement" /></div>
      <div><label htmlFor="announcement-message" className="mb-1.5 block text-sm font-medium text-[#17394b]">Message</label><textarea id="announcement-message" value={message} onChange={(event) => setMessage(event.target.value)} required minLength={10} maxLength={2000} rows={3} className="w-full resize-y rounded-lg border border-[#dce4e5] px-3 py-2.5 text-sm leading-6 text-[#17394b] outline-none focus:border-[#00668c] focus:ring-2 focus:ring-[#43b7c5]/20" placeholder="Share a service notice, platform update, or civic announcement…" /></div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs text-[#718993]">The announcement and recipient notifications are stored as permanent records.</p><button type="submit" disabled={pending || title.trim().length < 4 || message.trim().length < 10} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#00668c] px-4 text-sm font-semibold text-white transition hover:bg-[#0c7795] disabled:cursor-not-allowed disabled:opacity-60">{pending ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}{pending ? "Publishing…" : "Publish announcement"}</button></div>
      {notice ? <p role={error ? "alert" : "status"} className={`text-sm ${error ? "text-[#963c34]" : "text-[#24796f]"}`}>{notice}</p> : null}
    </form>
  </section>;
}
