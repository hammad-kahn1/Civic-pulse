import Link from "next/link";
import { redirect } from "next/navigation";
import { BarChart3, BookMarked, FileText, LayoutDashboard, Lightbulb, Map, Plus, ShieldCheck, UserRound } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { LogoutButton } from "@/components/logout-button";
import { NotificationNavLink } from "@/components/notification-center";

const links = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Issue Map", href: "/map", icon: Map },
  { label: "Reports", href: "/reports", icon: FileText },
  { label: "Submit Issue", href: "/reports/new", icon: Plus },
  { label: "Analytics", href: "/analytics", icon: BarChart3 },
  { label: "Civic Memory", href: "/civic-memory", icon: BookMarked },
  { label: "Intelligence", href: "/intelligence", icon: Lightbulb },
  { label: "My Profile", href: "/profile", icon: UserRound },
];

export async function AppSidebar({ activePath }: { activePath: string }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { count: unreadCount } = await supabase
    .from("urbix_notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .is("read_at", null);

  return (
    <aside className="border-b border-[#dce4e5] bg-[#00668c] p-4 lg:sticky lg:top-0 lg:h-screen lg:w-60 lg:shrink-0 lg:border-r lg:border-b-0 lg:p-6">
      <Link href="/" className="font-semibold tracking-wide text-white">
        <span className="inline-flex items-center gap-2.5"><span className="brand-symbol"><span /></span><span>URBIX</span></span>
      </Link>
      <nav aria-label="Main navigation" className="mt-5 flex gap-2 overflow-x-auto lg:flex-col">
        {[...links, ...(user.app_metadata?.role === "admin" ? [{ label: "Admin Center", href: "/admin", icon: ShieldCheck }] : [])].map(({ label, href, icon: Icon }) => {
          const active = activePath === href;
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined}
              className={`flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${active ? "bg-[#e8f1f3] font-semibold text-[#00668c]" : "text-white/80 hover:bg-white/10 hover:text-white"}`}>
              <Icon className="h-4 w-4" aria-hidden="true" />{label}
            </Link>
          );
        })}
        <NotificationNavLink key={`${user.id}-${unreadCount ?? 0}`} userId={user.id} initialUnreadCount={unreadCount ?? 0} active={activePath === "/notifications"} />
      </nav>
      <p className="mt-8 hidden truncate text-xs text-white/65 lg:block">{user.email}</p>
      <div className="mt-3 border-t border-white/20 pt-3 lg:mt-5 lg:pt-4">
        <LogoutButton />
      </div>
    </aside>
  );
}
