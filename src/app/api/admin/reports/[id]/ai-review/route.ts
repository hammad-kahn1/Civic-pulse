import { createClient } from "@/lib/supabase/server";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: Request, { params }: RouteContext<"/api/admin/reports/[id]/ai-review">) {
  const { id } = await params;
  if (!id.trim() || id.length > 128) return Response.json({ error: "Invalid report." }, { status: 400 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  if (user.app_metadata?.role !== "admin") return Response.json({ error: "Administrator access required." }, { status: 403 });

  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Enter a valid AI suggestion review." }, { status: 400 }); }
  if (!isRecord(body) || Object.keys(body).some((key) => !["suggestionType", "decision", "note"].includes(key))) {
    return Response.json({ error: "Enter a valid AI suggestion review." }, { status: 400 });
  }
  const { suggestionType, decision } = body;
  const note = typeof body.note === "string" ? body.note.trim() : "";
  if ((suggestionType !== "report_analysis" && suggestionType !== "possible_duplicate") ||
      (decision !== "reviewed" && decision !== "dismissed") || note.length < 3 || note.length > 1000) {
    return Response.json({ error: "Choose a review decision and provide a note between 3 and 1,000 characters." }, { status: 400 });
  }
  const { error } = await supabase.rpc("review_urbix_ai_suggestion", {
    p_report_id: id,
    p_suggestion_type: suggestionType,
    p_decision: decision,
    p_note: note,
  });
  if (error) return Response.json({ error: "The review could not be recorded. Check the civic intelligence migration." }, { status: 400 });
  return Response.json({ ok: true }, { status: 201 });
}
