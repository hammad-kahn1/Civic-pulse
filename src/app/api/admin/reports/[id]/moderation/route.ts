import { createClient } from "@/lib/supabase/server";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: Request, { params }: RouteContext<"/api/admin/reports/[id]/moderation">) {
  const { id } = await params;
  if (!id.trim() || id.length > 128) return Response.json({ error: "Invalid report." }, { status: 400 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  if (user.app_metadata?.role !== "admin") return Response.json({ error: "Administrator access required." }, { status: 403 });

  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Enter a valid moderation decision." }, { status: 400 }); }
  if (!isRecord(body) || Object.keys(body).some((key) => !["category", "decision", "reason", "relatedReportId"].includes(key))) {
    return Response.json({ error: "Enter a valid moderation decision." }, { status: 400 });
  }
  const categories = ["inappropriate", "misleading", "duplicate", "abusive", "other"];
  const decisions = ["no_action", "marked_duplicate", "actioned", "restored"];
  const category = typeof body.category === "string" ? body.category : "";
  const decision = typeof body.decision === "string" ? body.decision : "";
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  const relatedReportId = typeof body.relatedReportId === "string" ? body.relatedReportId.trim() : "";
  if (!categories.includes(category) || !decisions.includes(decision) || reason.length < 3 || reason.length > 2000 || relatedReportId.length > 128) {
    return Response.json({ error: "Choose a category and decision, and provide a reason between 3 and 2,000 characters." }, { status: 400 });
  }
  if (relatedReportId && category !== "duplicate") return Response.json({ error: "A related report can only be set for duplicate moderation." }, { status: 400 });

  const { error } = await supabase.rpc("record_report_moderation", {
    p_report_id: id,
    p_category: category,
    p_decision: decision,
    p_reason: reason,
    p_related_report_id: relatedReportId || null,
  });
  if (error) return Response.json({ error: "The moderation record could not be saved. Check the admin migration and report." }, { status: 400 });
  return Response.json({ ok: true }, { status: 201 });
}
