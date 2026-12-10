import { createClient } from "@/lib/supabase/server";

const allowedStatuses = new Set(["open", "new", "pending", "in progress", "in_progress", "reviewed", "resolved", "closed", "done"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: Request, { params }: RouteContext<"/api/reports/[id]/updates">) {
  const { id } = await params;
  if (!id.trim() || id.length > 128) return Response.json({ error: "Invalid report." }, { status: 400 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  if (user.app_metadata?.role !== "admin") return Response.json({ error: "Administrator access required." }, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Enter a valid update." }, { status: 400 });
  }
  if (!isRecord(body) || Object.keys(body).some((key) => key !== "description" && key !== "status")) {
    return Response.json({ error: "Enter a valid update." }, { status: 400 });
  }
  const description = typeof body.description === "string" ? body.description.trim() : "";
  if (description.length < 10 || description.length > 2000) {
    return Response.json({ error: "Update descriptions must be between 10 and 2,000 characters." }, { status: 400 });
  }
  let status: string | null = null;
  if (body.status !== undefined && body.status !== "") {
    if (typeof body.status !== "string" || !allowedStatuses.has(body.status.trim().toLowerCase())) {
      return Response.json({ error: "Choose a supported report status." }, { status: 400 });
    }
    status = body.status.trim();
  }

  const { error } = await supabase.rpc("publish_report_update", {
    p_report_id: id,
    p_description: description,
    p_status: status,
  });
  if (error) return Response.json({ error: "The update could not be published. Check the report and database migration." }, { status: 400 });
  return Response.json({ ok: true }, { status: 201 });
}
