import { createClient } from "@/lib/supabase/server";
import type { CommunityProfileData, ContributionItem, ContributionStats, ResolvedReport } from "@/components/community-profile-view";

export async function loadCommunityProfile(profileId: string) {
  const supabase = await createClient();
  const profileResult = await supabase.from("profiles").select("id,display_name,bio,avatar_path,is_public,joined_at").eq("id", profileId).maybeSingle();
  if (!profileResult.data) {
    return { profile: null, error: Boolean(profileResult.error), stats: null, contributions: [], resolvedReports: [], avatarUrl: null };
  }

  const [statsResult, contributionsResult, reportsResult] = await Promise.all([
    supabase.rpc("get_profile_contribution_stats", { p_user_id: profileId }),
    supabase.rpc("get_profile_recent_contributions", { p_user_id: profileId, p_limit: 12 }),
    supabase.rpc("get_profile_resolved_reports", { p_user_id: profileId, p_limit: 6 }),
  ]);

  const profile = profileResult.data as CommunityProfileData;
  const avatarResult = profile.avatar_path
    ? await supabase.storage.from("profile-avatars").createSignedUrl(profile.avatar_path, 300)
    : null;
  const resolvedReports = (Array.isArray(reportsResult.data) ? reportsResult.data : []) as ResolvedReport[];

  return {
    profile,
    error: Boolean(profileResult.error || statsResult.error || contributionsResult.error || reportsResult.error),
    stats: statsResult.data as ContributionStats | null,
    contributions: (Array.isArray(contributionsResult.data) ? contributionsResult.data : []) as ContributionItem[],
    resolvedReports,
    avatarUrl: avatarResult?.data?.signedUrl ?? null,
  };
}
