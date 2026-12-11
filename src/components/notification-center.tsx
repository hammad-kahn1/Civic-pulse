"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Bell, Check, CheckCheck, LoaderCircle, Trash2, Wifi, WifiOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export type UrbixNotification = {
  id: string;
  user_id: string;
  report_id: string | number | null;
  event_type: string;
  title: string;
  message: string;
  read_at: string | null;
  created_at: string;
  announcement_id: string | null;
};

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export function NotificationNavLink({ userId, initialUnreadCount, active }: { userId: string; initialUnreadCount: number; active: boolean }) {
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`urbix-notification-badge-${userId}`)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "urbix_notifications", filter: `user_id=eq.${userId}`,
      }, (payload) => {
        const next = payload.new as Partial<UrbixNotification>;
        const previous = payload.old as Partial<UrbixNotification>;
        if (payload.eventType === "INSERT" && next.read_at == null) setUnreadCount((count) => count + 1);
        if (payload.eventType === "UPDATE" && previous.read_at == null && next.read_at != null) setUnreadCount((count) => Math.max(0, count - 1));
        if (payload.eventType === "UPDATE" && previous.read_at != null && next.read_at == null) setUnreadCount((count) => count + 1);
        if (payload.eventType === "DELETE" && previous.read_at == null) setUnreadCount((count) => Math.max(0, count - 1));
      })
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") return;
        void supabase
          .from("urbix_notifications")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId)
          .is("read_at", null)
          .then(({ count, error }) => {
            if (!error) setUnreadCount(count ?? 0);
          });
      });

    return () => { void supabase.removeChannel(channel); };
  }, [userId]);

  return <Link href="/notifications" aria-current={active ? "page" : undefined}
    aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
    className={`relative flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${active ? "bg-[#e8f1f3] font-semibold text-[#00668c]" : "text-white/80 hover:bg-white/10 hover:text-white"}`}>
    <Bell className="h-4 w-4" aria-hidden="true" />Notifications
    {unreadCount > 0 ? <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[#43b7c5] px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#12394b]">{unreadCount > 99 ? "99+" : unreadCount}</span> : null}
  </Link>;
}

export function NotificationCenter({
  userId,
  initialNotifications,
  loadError = false,
}: {
  userId: string;
  initialNotifications: UrbixNotification[];
  loadError?: boolean;
}) {
  const router = useRouter();
  const [notifications, setNotifications] = useState(initialNotifications);
  const [connection, setConnection] = useState<"connecting" | "connected" | "offline">("connecting");
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState(false);
  const unreadCount = useMemo(() => notifications.filter((notification) => !notification.read_at).length, [notifications]);

  const syncNotifications = useCallback(async () => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("urbix_notifications")
      .select("id,user_id,report_id,event_type,title,message,read_at,created_at,announcement_id")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (!error && data) setNotifications(data as UrbixNotification[]);
  }, [userId]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`urbix-notifications-inbox-${userId}`)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "urbix_notifications", filter: `user_id=eq.${userId}`,
      }, (payload) => {
        const next = payload.new as UrbixNotification;
        const previous = payload.old as UrbixNotification;
        if (payload.eventType === "INSERT") {
          setNotifications((current) => current.some((item) => item.id === next.id) ? current : [next, ...current].slice(0, 100));
        } else if (payload.eventType === "UPDATE") {
          setNotifications((current) => current.map((item) => item.id === next.id ? next : item));
        } else if (payload.eventType === "DELETE") {
          setNotifications((current) => current.filter((item) => item.id !== previous.id));
        }
      })
      .subscribe((status) => {
        setConnection(status === "SUBSCRIBED" ? "connected" : status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED" ? "offline" : "connecting");
        if (status === "SUBSCRIBED") void syncNotifications();
      });

    return () => { void supabase.removeChannel(channel); };
  }, [syncNotifications, userId]);

  async function markRead(notification: UrbixNotification) {
    if (notification.read_at || busy) return;
    setBusy(notification.id);
    setMessage("");
    setActionError(false);
    const readAt = new Date().toISOString();
    const { error } = await createClient().from("urbix_notifications").update({ read_at: readAt }).eq("id", notification.id).eq("user_id", userId);
    if (error) {
      setActionError(true);
      setMessage("Could not update this notification. Try again.");
    } else {
      setNotifications((current) => current.map((item) => item.id === notification.id ? { ...item, read_at: readAt } : item));
      setMessage("Notification marked as read.");
      router.refresh();
    }
    setBusy(null);
  }

  async function markAllRead() {
    if (!unreadCount || busy) return;
    setBusy("all");
    setMessage("");
    setActionError(false);
    const readAt = new Date().toISOString();
    const { error } = await createClient().from("urbix_notifications").update({ read_at: readAt }).eq("user_id", userId).is("read_at", null);
    if (error) {
      setActionError(true);
      setMessage("Could not mark notifications as read. Try again.");
    } else {
      setNotifications((current) => current.map((item) => item.read_at ? item : { ...item, read_at: readAt }));
      setMessage("All notifications marked as read.");
      router.refresh();
    }
    setBusy(null);
  }

  async function dismiss(notification: UrbixNotification) {
    if (busy) return;
    setBusy(notification.id);
    setMessage("");
    setActionError(false);
    const { error } = await createClient().from("urbix_notifications").delete().eq("id", notification.id).eq("user_id", userId);
    if (error) {
      setActionError(true);
      setMessage("Could not dismiss this notification. Try again.");
    } else {
      setNotifications((current) => current.filter((item) => item.id !== notification.id));
      setMessage("Notification dismissed.");
      router.refresh();
    }
    setBusy(null);
  }

  return <section className="overflow-hidden rounded-2xl border border-[#dce4e5] bg-white shadow-[0_16px_50px_rgba(23,57,75,0.05)]">
    <header className="flex flex-col gap-4 border-b border-[#e7ecec] px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
      <div><p className="eyebrow"><span className="eyebrow-dot" />Notification inbox</p><h2 className="mt-2 text-xl font-semibold tracking-tight text-[#17394b]">{unreadCount ? `${unreadCount} unread` : "You’re all caught up"}</h2></div>
      <div className="flex flex-wrap items-center gap-3">
        <span className={`inline-flex items-center gap-1.5 text-xs ${connection === "connected" ? "text-[#24796f]" : connection === "offline" ? "text-[#963c34]" : "text-[#718993]"}`} role="status">
          {connection === "connected" ? <Wifi className="h-3.5 w-3.5" aria-hidden="true" /> : connection === "offline" ? <WifiOff className="h-3.5 w-3.5" aria-hidden="true" /> : <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
          {connection === "connected" ? "Live updates on" : connection === "offline" ? "Live updates unavailable" : "Connecting…"}
        </span>
        <button type="button" onClick={() => void markAllRead()} disabled={!unreadCount || busy !== null} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-[#dce4e5] px-3 text-xs font-semibold text-[#48606e] transition hover:border-[#00668c]/40 hover:text-[#00668c] disabled:cursor-not-allowed disabled:opacity-50">
          {busy === "all" ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />}Mark all read
        </button>
      </div>
    </header>
    {loadError ? <p role="alert" className="px-5 py-8 text-sm text-[#963c34]">Notifications could not be loaded. Refresh and try again.</p> : notifications.length === 0 ? <div className="px-6 py-16 text-center"><span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#edf4f4] text-[#00668c]"><Bell className="h-5 w-5" aria-hidden="true" /></span><h3 className="mt-4 font-semibold text-[#17394b]">No notifications yet</h3><p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[#718993]">Follow a report to hear about progress, or check back when URBIX posts a community announcement.</p></div> : <ul className="divide-y divide-[#e7ecec]">
      {notifications.map((notification) => <li key={notification.id} className={`group flex gap-3 px-5 py-5 transition-colors sm:gap-4 sm:px-7 ${notification.read_at ? "bg-white" : "bg-[#f3f8f8]"}`}>
        <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${notification.read_at ? "bg-[#dce4e5]" : "bg-[#10a2b6] ring-4 ring-[#d9eff1]"}`} aria-label={notification.read_at ? "Read" : "Unread"} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between"><h3 className="font-semibold text-[#17394b]">{notification.title}</h3><time className="shrink-0 text-xs text-[#718993]" dateTime={notification.created_at}>{formatDate(notification.created_at)}</time></div>
          <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[#617986]">{notification.message}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {notification.report_id !== null ? <Link href={`/reports/${encodeURIComponent(String(notification.report_id))}`} className="inline-flex min-h-8 items-center rounded-lg bg-[#e8f1f3] px-3 text-xs font-semibold text-[#00668c] transition hover:bg-[#dcebed]">View report</Link> : <span className="rounded-lg bg-[#e8f1f3] px-3 py-1.5 text-xs font-semibold text-[#00668c]">URBIX announcement</span>}
            {!notification.read_at ? <button type="button" onClick={() => void markRead(notification)} disabled={busy !== null} className="inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-[#617986] transition hover:bg-white hover:text-[#00668c] disabled:opacity-50">{busy === notification.id ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Check className="h-3.5 w-3.5" aria-hidden="true" />}Mark read</button> : null}
            <button type="button" onClick={() => void dismiss(notification)} disabled={busy !== null} aria-label={`Dismiss: ${notification.title}`} className="inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-[#718993] transition hover:bg-white hover:text-[#963c34] disabled:opacity-50"><Trash2 className="h-3.5 w-3.5" aria-hidden="true" />Dismiss</button>
          </div>
        </div>
      </li>)}
    </ul>}
    {message ? <p className={`border-t border-[#e7ecec] px-5 py-3 text-sm ${actionError ? "text-[#963c34]" : "text-[#24796f]"}`} role={actionError ? "alert" : "status"}>{message}</p> : null}
    {connection === "offline" ? <p className="border-t border-[#e7ecec] bg-[#fff9ef] px-5 py-3 text-xs text-[#806332]">Your inbox remains available. Reconnect to receive new items automatically.</p> : null}
  </section>;
}
