import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const pageSize = 25;
const maxUsers = 20_000;

export async function GET(request: Request) {
  const authClient = await createClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  if (user.app_metadata?.role !== "admin") return Response.json({ error: "Administrator access required." }, { status: 403 });

  const url = new URL(request.url);
  const query = (url.searchParams.get("q") ?? "").trim().toLowerCase().slice(0, 100);
  const page = Math.max(1, Math.min(1000, Number(url.searchParams.get("page")) || 1));

  try {
    const admin = createAdminClient();
    const authUsers = [];
    for (let authPage = 1; authPage <= Math.ceil(maxUsers / 1000); authPage += 1) {
      const { data, error } = await admin.auth.admin.listUsers({ page: authPage, perPage: 1000 });
      if (error) return Response.json({ error: "The user directory could not be loaded." }, { status: 502 });
      authUsers.push(...data.users);
      if (data.users.length < 1000) break;
    }

    const ids = authUsers.map((account) => account.id);
    const { data: profiles, error: profilesError } = ids.length
      ? await admin.from("profiles").select("id,display_name,is_public").in("id", ids)
      : { data: [], error: null };
    if (profilesError) return Response.json({ error: "The user directory could not be loaded." }, { status: 502 });
    const profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
    const filtered = authUsers.flatMap((account) => {
      const profile = profileById.get(account.id);
      const displayName = profile?.is_public ? profile.display_name : "Private member";
      if (query && !account.id.toLowerCase().includes(query) && !displayName.toLowerCase().includes(query)) return [];
      return [{
        id: account.id,
        displayName,
        publicProfile: Boolean(profile?.is_public),
        joinedAt: account.created_at,
        isAdmin: account.app_metadata?.role === "admin",
        suspended: Boolean(account.banned_until && new Date(account.banned_until).getTime() > Date.now()),
      }];
    });
    const start = (page - 1) * pageSize;
    return Response.json({ users: filtered.slice(start, start + pageSize), total: filtered.length, page, pageSize, truncated: authUsers.length >= maxUsers });
  } catch {
    return Response.json({ error: "The user directory could not be loaded." }, { status: 503 });
  }
}
