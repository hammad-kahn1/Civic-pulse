import { notFound, redirect } from "next/navigation";
import { AppSidebar } from "@/components/app-sidebar";
import { CommunityProfileView } from "@/components/community-profile-view";
import { createClient } from "@/lib/supabase/server";
import { loadCommunityProfile } from "@/lib/community-profile-data";

export default async function PublicProfilePage({ params }: PageProps<"/profile/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const data = await loadCommunityProfile(id);
  if (!data.profile) notFound();
  if (data.error || !data.stats) {
    return <main className="min-h-screen bg-[#f6f4f2] text-[#17394b] lg:flex"><AppSidebar activePath="/profile" /><section className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-7 lg:flex-1 lg:px-10"><p role="alert" className="rounded-xl border border-[#f1c4bd] bg-white p-5 text-sm text-[#963c34]">This community profile could not be loaded. Refresh and try again.</p></section></main>;
  }

  return <><AppSidebar activePath="/profile" /><CommunityProfileView profile={data.profile} avatarUrl={data.avatarUrl} stats={data.stats} contributions={data.contributions} resolvedReports={data.resolvedReports} isOwner={user.id === id} /></>;
}
