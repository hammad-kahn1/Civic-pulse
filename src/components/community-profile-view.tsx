import Image from "next/image";
import Link from "next/link";
import { Award, Bookmark, CalendarDays, CheckCircle2, FileText, HeartHandshake, MapPin, ShieldCheck, Star, UserRound, UsersRound } from "lucide-react";
import { Reveal } from "@/components/reveal";
import { ProfileEditor } from "@/components/profile-editor";

export type CommunityProfileData = {
  id: string;
  display_name: string;
  bio: string;
  avatar_path: string | null;
  is_public: boolean;
  joined_at: string;
};

export type ContributionStats = {
  reports_submitted: number;
  community_votes: number;
  followed_reports: number | null;
  saved_reports: number | null;
  resolved_reports: number;
  badges: string[];
};

export type ContributionItem = {
  event_id: string;
  event_type: string;
  report_id: string;
  title: string;
  created_at: string;
};

export type ResolvedReport = {
  id: string | number;
  title: string | null;
  area: string | null;
  created_at: string | null;
};

const badgeDetails: Record<string, { title: string; description: string; icon: typeof Award }> = {
  first_report: { title: "First Report", description: "A submitted report received community support or was resolved.", icon: FileText },
  active_contributor: { title: "Active Contributor", description: "Three reports were supported by neighbors or resolved.", icon: Star },
  community_supporter: { title: "Community Supporter", description: "Voted on five different community reports.", icon: HeartHandshake },
  civic_champion: { title: "Civic Champion", description: "Three reports resolved and ten distinct community votes cast.", icon: Award },
};

const activityLabels: Record<string, string> = {
  report_submitted: "Submitted a report",
  community_vote: "Supported a report",
  report_followed: "Followed a report",
  report_saved: "Saved a report",
};

function dateLabel(value: string | null | undefined, style: "medium" | "long" = "medium") {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : new Intl.DateTimeFormat(undefined, { dateStyle: style }).format(date);
}

function Avatar({ url, name, size = "large" }: { url: string | null; name: string; size?: "large" | "small" }) {
  const className = size === "large" ? "h-24 w-24 sm:h-28 sm:w-28" : "h-9 w-9";
  return <span className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-[#e8f1f3] ring-4 ring-white ${className}`}>
    {url ? <Image src={url} alt={`${name} profile avatar`} width={size === "large" ? 112 : 36} height={size === "large" ? 112 : 36} unoptimized className="h-full w-full object-cover" /> : <UserRound className={`${size === "large" ? "h-10 w-10" : "h-4 w-4"} text-[#00668c]`} aria-hidden="true" />}
  </span>;
}

export function CommunityProfileView({
  profile,
  avatarUrl,
  stats,
  contributions,
  resolvedReports,
  isOwner,
}: {
  profile: CommunityProfileData;
  avatarUrl: string | null;
  stats: ContributionStats;
  contributions: ContributionItem[];
  resolvedReports: ResolvedReport[];
  isOwner: boolean;
}) {
  const statsItems = [
    { label: "Reports submitted", value: stats.reports_submitted, icon: FileText },
    { label: "Community votes", value: stats.community_votes, icon: HeartHandshake },
    { label: "Resolved reports", value: stats.resolved_reports, icon: CheckCircle2 },
    ...(stats.followed_reports !== null ? [
      { label: "Followed", value: stats.followed_reports, icon: UsersRound },
      { label: "Saved", value: stats.saved_reports ?? 0, icon: Bookmark },
    ] : []),
  ];

  return <main className="page-transition min-h-screen bg-[#f6f4f2] text-[#17394b] lg:flex">
    <section className="mx-auto min-w-0 w-full max-w-5xl px-4 py-7 sm:px-7 lg:flex-1 lg:px-10 lg:py-10">
      <header className="app-page-heading mb-7 border-b border-[#dce4e5] pb-7">
        <p className="eyebrow"><span className="eyebrow-dot" />Community member</p>
        <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-7">
          <Avatar url={avatarUrl} name={profile.display_name} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3"><h1 className="text-4xl font-medium tracking-[-0.06em] text-[#17394b] sm:text-5xl">{profile.display_name}<span className="text-[#00668c]">.</span></h1>{isOwner ? <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${profile.is_public ? "bg-[#e8f1f3] text-[#00668c]" : "bg-[#fff3df] text-[#8d6931]"}`}>{profile.is_public ? <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> : <MapPin className="h-3.5 w-3.5" aria-hidden="true" />}{profile.is_public ? "Public profile" : "Private profile"}</span> : null}</div>
            <p className="mt-3 max-w-2xl whitespace-pre-wrap text-sm leading-6 text-[#617986]">{profile.bio || (isOwner ? "Add a short introduction about your community interests." : "A URBIX community member.")}</p>
            <p className="mt-3 inline-flex items-center gap-2 text-xs text-[#718993]"><CalendarDays className="h-3.5 w-3.5 text-[#00668c]" aria-hidden="true" />Member since {dateLabel(profile.joined_at, "long")}</p>
          </div>
          {isOwner ? <a href="#edit-profile" className="inline-flex min-h-10 w-fit shrink-0 items-center justify-center rounded-lg border border-[#dce4e5] bg-white px-4 text-sm font-semibold text-[#48606e] transition hover:border-[#00668c]/40 hover:text-[#00668c]">Edit profile</a> : null}
        </div>
      </header>

      <section aria-label="Contribution statistics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {statsItems.map(({ label, value, icon: Icon }, index) => <Reveal key={label} delay={index * 45}><article className="rounded-xl border border-[#dce4e5] bg-white p-4 sm:p-5"><div className="flex items-center justify-between gap-2 text-xs font-medium text-[#718993]">{label}<Icon className="h-4 w-4 shrink-0 text-[#00668c]" aria-hidden="true" /></div><p className="mt-3 text-3xl font-semibold tracking-tight text-[#17394b]">{value.toLocaleString()}</p></article></Reveal>)}
      </section>

      <div className="mt-8 grid gap-7 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section className="min-w-0">
          <div className="flex items-end justify-between border-b border-[#dce4e5] pb-3"><div><p className="eyebrow eyebrow-muted">A record of participation</p><h2 className="mt-2 text-xl font-semibold tracking-tight text-[#17394b]">Recent contributions</h2></div>{contributions.length ? <span className="text-xs text-[#91a0a6]">Latest {contributions.length}</span> : null}</div>
          {contributions.length ? <ol className="mt-5 space-y-0">{contributions.map((item, index) => <Reveal key={item.event_id} delay={Math.min(index, 5) * 35}><li className="relative grid grid-cols-[40px_minmax(0,1fr)] gap-3 pb-5 last:pb-0"><span className="relative flex justify-center"><span className="z-10 grid h-8 w-8 place-items-center rounded-full bg-white text-[#00668c] ring-1 ring-[#dce4e5]">{item.event_type === "community_vote" ? <HeartHandshake className="h-4 w-4" aria-hidden="true" /> : item.event_type === "report_followed" ? <UsersRound className="h-4 w-4" aria-hidden="true" /> : item.event_type === "report_saved" ? <Bookmark className="h-4 w-4" aria-hidden="true" /> : <FileText className="h-4 w-4" aria-hidden="true" />}</span>{index < contributions.length - 1 ? <span className="absolute top-8 h-full w-px bg-[#dce4e5]" aria-hidden="true" /> : null}</span><div className="min-w-0 pt-1"><div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between"><p className="text-sm font-medium text-[#48606e]">{activityLabels[item.event_type] || "Contributed to URBIX"}</p><time dateTime={item.created_at} className="text-xs text-[#91a0a6]">{dateLabel(item.created_at)}</time></div><Link href={`/reports/${encodeURIComponent(item.report_id)}`} className="mt-1 block truncate text-sm font-semibold text-[#17394b] hover:text-[#00668c]">{item.title}</Link></div></li></Reveal>)}</ol> : <div className="mt-4 rounded-xl border border-dashed border-[#cbd8da] bg-white/70 px-5 py-9 text-center"><p className="font-semibold text-[#17394b]">No contributions yet</p><p className="mt-2 text-sm text-[#718993]">Reports and community activity will appear here.</p>{isOwner ? <Link href="/reports/new" className="mt-4 inline-flex min-h-9 items-center rounded-lg bg-[#00668c] px-3.5 text-sm font-semibold text-white hover:bg-[#0c7795]">Submit your first report</Link> : null}</div>}
        </section>

        <aside className="space-y-7">
          <section><div className="border-b border-[#dce4e5] pb-3"><p className="eyebrow eyebrow-muted">Earned through action</p><h2 className="mt-2 text-xl font-semibold tracking-tight text-[#17394b]">Contribution badges</h2></div>{stats.badges.length ? <ul className="mt-4 space-y-3">{stats.badges.map((code) => { const badge = badgeDetails[code]; if (!badge) return null; const Icon = badge.icon; return <li key={code} className="flex gap-3 rounded-xl border border-[#dce4e5] bg-white p-4"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#e8f1f3] text-[#00668c]"><Icon className="h-5 w-5" aria-hidden="true" /></span><span><span className="block text-sm font-semibold text-[#17394b]">{badge.title}</span><span className="mt-1 block text-xs leading-5 text-[#718993]">{badge.description}</span></span></li>; })}</ul> : <div className="mt-4 rounded-xl border border-dashed border-[#cbd8da] px-4 py-5 text-sm leading-6 text-[#718993]">Badges are earned when reports receive neighbor support or are resolved, and through distinct community votes.</div>}</section>

          <section><div className="border-b border-[#dce4e5] pb-3"><p className="eyebrow eyebrow-muted">Follow-through</p><h2 className="mt-2 text-xl font-semibold tracking-tight text-[#17394b]">Resolved reports</h2></div>{resolvedReports.length ? <ul className="mt-3 divide-y divide-[#e7ecec] rounded-xl border border-[#dce4e5] bg-white px-4">{resolvedReports.map((report) => <li key={String(report.id)} className="py-3"><Link href={`/reports/${encodeURIComponent(String(report.id))}`} className="block truncate text-sm font-semibold text-[#17394b] hover:text-[#00668c]">{report.title || "Untitled report"}</Link><span className="mt-1 block truncate text-xs text-[#718993]">{report.area || "Area not provided"} · {dateLabel(report.created_at)}</span></li>)}</ul> : <p className="mt-3 rounded-xl border border-dashed border-[#cbd8da] px-4 py-5 text-sm text-[#718993]">Resolved reports will appear here.</p>}</section>
        </aside>
      </div>

      {isOwner ? <div id="edit-profile" className="mt-9 scroll-mt-8"><div className="mb-4"><p className="eyebrow eyebrow-muted">Your profile settings</p><h2 className="mt-2 text-xl font-semibold tracking-tight text-[#17394b]">Edit your profile</h2></div><ProfileEditor initialDisplayName={profile.display_name} initialBio={profile.bio} initialPublic={profile.is_public} initialAvatarUrl={avatarUrl} /></div> : null}
      <footer className="mt-8 border-t border-[#dce4e5] pt-4 text-xs leading-5 text-[#91a0a6]">URBIX badges are calculated from verified reports, report outcomes, and unique community votes. Followed and saved report counts are visible only to the account owner.</footer>
    </section>
  </main>;
}
