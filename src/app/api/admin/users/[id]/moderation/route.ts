import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: Request, { params }: RouteContext<"/api/admin/users/[id]/moderation">) {
  const { id } = await params;
  const authClient = await createClient();
  const { data: { user: actor } } = await authClient.auth.getUser();
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  if (actor.app_metadata?.role !== "admin") return Response.json({ error: "Administrator access required." }, { status: 403 });
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return Response.json({ error: "Invalid account." }, { status: 400 });

  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Enter a valid moderation action." }, { status: 400 }); }
  if (!isRecord(body) || Object.keys(body).some((key) => key !== "action" && key !== "reason")) return Response.json({ error: "Enter a valid moderation action." }, { status: 400 });
  const action = body.action;
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if ((action !== "suspended" && action !== "restored") || reason.length < 3 || reason.length > 1000) {
    return Response.json({ error: "Choose a supported action and provide a reason between 3 and 1,000 characters." }, { status: 400 });
  }
  if (id === actor.id) return Response.json({ error: "Administrators cannot moderate their own account." }, { status: 400 });

  try {
    const admin = createAdminClient();
    const { data: targetResponse, error: targetError } = await admin.auth.admin.getUserById(id);
    if (targetError || !targetResponse.user) return Response.json({ error: "Account not found." }, { status: 404 });
    if (targetResponse.user.app_metadata?.role === "admin") return Response.json({ error: "Administrator accounts cannot be moderated here." }, { status: 400 });

    const { error: changeError } = await admin.auth.admin.updateUserById(id, {
      ban_duration: action === "suspended" ? "876000h" : "none",
    });
    if (changeError) return Response.json({ error: "The account action could not be completed." }, { status: 502 });

    const { error: auditError } = await admin.from("user_moderation_events").insert({
      target_user_id: id,
      actor_id: actor.id,
      action,
      reason,
    });
    if (auditError) {
      // Best-effort rollback prevents an unaudited action from silently sticking.
      await admin.auth.admin.updateUserById(id, { ban_duration: action === "suspended" ? "none" : "876000h" });
      return Response.json({ error: "The action was rolled back because its audit record could not be saved." }, { status: 500 });
    }
    return Response.json({ ok: true }, { status: 201 });
  } catch {
    return Response.json({ error: "Account moderation is not configured on the server." }, { status: 503 });
  }
}
