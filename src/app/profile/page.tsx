import { redirect } from "next/navigation";
import { AppSidebar } from "@/components/app-sidebar";
import { CommunityProfileView } from "@/components/community-profile-view";
import { createClient } from "@/lib/supabase/server";
import { loadCommunityProfile } from "@/lib/community-profile-data";

export default async function ProfilePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const data = await loadCommunityProfile(user.id);
  if (data.error || !data.profile || !data.stats) {
    return <main className="min-h-screen bg-[#f6f4f2] text-[#17394b] lg:flex"><AppSidebar activePath="/profile" /><section className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-7 lg:flex-1 lg:px-10"><p role="alert" className="rounded-xl border border-[#f1c4bd] bg-white p-5 text-sm text-[#963c34]">Your profile could not be loaded. Apply the community profile migration, then refresh.</p></section></main>;
  }

  return <><AppSidebar activePath="/profile" /><CommunityProfileView profile={data.profile} avatarUrl={data.avatarUrl} stats={data.stats} contributions={data.contributions} resolvedReports={data.resolvedReports} isOwner /></>;
}
