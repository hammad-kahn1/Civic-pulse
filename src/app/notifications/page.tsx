import { redirect } from "next/navigation";
import { AppSidebar } from "@/components/app-sidebar";
import { AdminAnnouncementForm } from "@/components/admin-announcement-form";
import { NotificationCenter, type UrbixNotification } from "@/components/notification-center";
import { createClient } from "@/lib/supabase/server";

export default async function NotificationsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data, error } = await supabase
    .from("urbix_notifications")
    .select("id,user_id,report_id,event_type,title,message,read_at,created_at,announcement_id")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);

  return <main className="page-transition min-h-screen bg-[#f6f4f2] text-[#17394b] lg:flex">
    <AppSidebar activePath="/notifications" />
    <section className="mx-auto min-w-0 w-full max-w-5xl px-4 py-7 sm:px-7 lg:flex-1 lg:px-10 lg:py-10">
      <header className="app-page-heading mb-7 border-b border-[#dce4e5] pb-6">
        <p className="eyebrow"><span className="eyebrow-dot" />Your URBIX inbox</p>
        <h1 className="mt-3 text-4xl font-medium tracking-[-0.06em] text-[#17394b] sm:text-5xl">Notifications<span className="text-[#00668c]">.</span></h1>
        <p className="mt-2 text-sm text-[#617986]">Report progress and civic announcements, delivered as they happen.</p>
      </header>
      {user.app_metadata?.role === "admin" ? <AdminAnnouncementForm /> : null}
      <NotificationCenter userId={user.id} initialNotifications={(data ?? []) as UrbixNotification[]} loadError={Boolean(error)} />
    </section>
  </main>;
}
