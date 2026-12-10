import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertCircle,
  BarChart3,
  BookMarked,
  CircleCheckBig,
  FileText,
  LayoutDashboard,
  PlusCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";

type ReportRow = {
  id?: string | number;
  title?: string | null;
  area?: string | null;
  category?: string | null;
  priority?: string | null;
  status?: string | null;
  created_at?: string | null;
  [key: string]: unknown;
};

const navItems = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Reports", href: "/reports", icon: FileText },
  { label: "Submit Issue", href: "/submit-issue", icon: PlusCircle },
  { label: "Civic Memory", href: "/civic-memory", icon: BookMarked },
];

function normalize(value: string | null | undefined) {
  return (value ?? "").trim().toLowerCase();
}

function statusStyles(status: string) {
  const s = normalize(status);
  if (["resolved", "closed", "done"].includes(s)) {
    return "bg-[#c8ff3d]/15 text-[#c8ff3d] border-[#c8ff3d]/30";
  }
  if (["open", "new", "pending", "in progress", "in_progress"].includes(s)) {
    return "bg-amber-400/10 text-amber-300 border-amber-300/30";
  }
  return "bg-white/5 text-[#f5f3ea]/75 border-white/10";
}

function priorityStyles(priority: string) {
  const p = normalize(priority);
  if (["high", "urgent", "critical"].includes(p)) return "text-red-300";
  if (["medium", "moderate"].includes(p)) return "text-amber-300";
  if (["low"].includes(p)) return "text-[#c8ff3d]";
  return "text-[#f5f3ea]/75";
}

function display(value: string | null | undefined) {
  const v = (value ?? "").trim();
  return v || "—";
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data, error } = await supabase
    .from("reports")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(10);

  const reports = (data ?? []) as ReportRow[];
  const totalReports = reports.length;
  const openIssues = reports.filter((r) => {
    const s = normalize(r.status);
    return !["resolved", "closed", "done"].includes(s);
  }).length;
  const resolvedIssues = reports.filter((r) =>
    ["resolved", "closed", "done"].includes(normalize(r.status))
  ).length;

  return (
    <main className="min-h-screen bg-[#0b1220] text-[#f5f3ea]">
      <div className="mx-auto flex max-w-7xl flex-col lg:flex-row">
        <aside className="border-b border-white/10 bg-[#0f1830] p-5 lg:min-h-screen lg:w-64 lg:border-r lg:border-b-0">
          <div className="mb-8">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c8ff3d]">
              CivicPulse AI
            </p>
            <p className="mt-2 text-sm text-[#f5f3ea]/55">
              Community signal dashboard
            </p>
          </div>
          <nav className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.href === "/dashboard";
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-[#c8ff3d] text-[#0b1220]"
                      : "text-[#f5f3ea]/72 hover:bg-white/5 hover:text-[#f5f3ea]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-8 hidden rounded-xl border border-white/10 bg-white/[0.03] p-4 lg:block">
            <p className="text-xs uppercase tracking-wide text-[#f5f3ea]/45">
              Signed in as
            </p>
            <p className="mt-2 truncate text-sm text-[#f5f3ea]/80">{user.email}</p>
          </div>
        </aside>

        <section className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <header className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-medium text-[#c8ff3d]">Overview</p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight">
                Dashboard
              </h1>
              <p className="mt-2 text-sm text-[#f5f3ea]/60">
                Track community reports and issue resolution at a glance.
              </p>
            </div>
            <div className="text-sm text-[#f5f3ea]/50">
              {user.email ? `Signed in as ${user.email}` : "Signed in"}
            </div>
          </header>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-[#111a2e] p-6">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-[#f5f3ea]/65">Total Reports</p>
                <BarChart3 className="h-5 w-5 text-[#c8ff3d]" />
              </div>
              <p className="mt-4 text-3xl font-semibold">{totalReports}</p>
              <p className="mt-2 text-xs text-[#f5f3ea]/45">Latest fetched reports</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#111a2e] p-6">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-[#f5f3ea]/65">Open Issues</p>
                <AlertCircle className="h-5 w-5 text-amber-300" />
              </div>
              <p className="mt-4 text-3xl font-semibold">{openIssues}</p>
              <p className="mt-2 text-xs text-[#f5f3ea]/45">Needs attention</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#111a2e] p-6">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-[#f5f3ea]/65">Resolved Issues</p>
                <CircleCheckBig className="h-5 w-5 text-[#c8ff3d]" />
              </div>
              <p className="mt-4 text-3xl font-semibold">{resolvedIssues}</p>
              <p className="mt-2 text-xs text-[#f5f3ea]/45">Marked resolved/closed</p>
            </div>
          </div>

          <div className="mt-8 rounded-2xl border border-white/10 bg-[#111a2e]">
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
              <div>
                <h2 className="text-lg font-semibold">Recent reports</h2>
                <p className="mt-1 text-sm text-[#f5f3ea]/55">
                  Latest community issues submitted across areas.
                </p>
              </div>
            </div>

            {error ? (
              <div className="px-6 py-10">
                <div className="rounded-xl border border-red-400/25 bg-red-500/10 px-4 py-4 text-sm text-red-200">
                  <p className="font-medium">Unable to load reports</p>
                  <p className="mt-1 text-red-200/80">{error.message}</p>
                </div>
              </div>
            ) : reports.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#c8ff3d]/10 text-[#c8ff3d]">
                  <FileText className="h-5 w-5" />
                </div>
                <h3 className="text-base font-medium">No reports yet</h3>
                <p className="mt-2 text-sm text-[#f5f3ea]/55">
                  New reports will appear here when they are submitted.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead className="bg-white/[0.02] text-xs uppercase tracking-wide text-[#f5f3ea]/45">
                    <tr>
                      <th className="px-6 py-3 font-medium">Title</th>
                      <th className="px-6 py-3 font-medium">Area</th>
                      <th className="px-6 py-3 font-medium">Category</th>
                      <th className="px-6 py-3 font-medium">Priority</th>
                      <th className="px-6 py-3 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/8">
                    {reports.map((report, index) => {
                      const status = display(report.status as string | null);
                      const priority = display(report.priority as string | null);
                      return (
                        <tr key={String(report.id ?? index)} className="hover:bg-white/[0.02]">
                          <td className="px-6 py-4 font-medium text-[#f5f3ea]">
                            {display(report.title as string | null)}
                          </td>
                          <td className="px-6 py-4 text-[#f5f3ea]/72">
                            {display(report.area as string | null)}
                          </td>
                          <td className="px-6 py-4 text-[#f5f3ea]/72">
                            {display(report.category as string | null)}
                          </td>
                          <td className={`px-6 py-4 font-medium ${priorityStyles(priority)}`}>
                            {priority}
                          </td>
                          <td className="px-6 py-4">
                            <span
                              className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${statusStyles(status)}`}
                            >
                              {status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
