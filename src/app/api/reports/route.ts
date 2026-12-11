import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { analyzeCivicReport, demoReportAnalysis, reportCategories, reportPriorities, type ReportSubmission } from "@/lib/urbix-ai";
import { createClient } from "@/lib/supabase/server";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validSubmission(value: unknown): ReportSubmission | null {
  if (!isRecord(value)) return null;
  const allowed = ["title", "description", "area", "category", "priority", "latitude", "longitude"];
  if (Object.keys(value).some((key) => !allowed.includes(key))) return null;
  const { title, description, area, category, priority, latitude, longitude } = value;
  const hasLatitude = Object.hasOwn(value, "latitude");
  const hasLongitude = Object.hasOwn(value, "longitude");
  if (typeof title !== "string" || title.trim().length < 4 || title.trim().length > 160 ||
      typeof description !== "string" || description.trim().length < 10 || description.trim().length > 3000 ||
      typeof area !== "string" || area.trim().length < 2 || area.trim().length > 160 ||
      typeof category !== "string" || !reportCategories.includes(category as ReportSubmission["category"]) ||
      typeof priority !== "string" || !reportPriorities.includes(priority as ReportSubmission["priority"]) ||
      hasLatitude !== hasLongitude) return null;
  if (hasLatitude && (typeof latitude !== "number" || !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
      typeof longitude !== "number" || !Number.isFinite(longitude) || longitude < -180 || longitude > 180)) return null;

  return {
    title: title.trim(), description: description.trim(), area: area.trim(),
    category: category as ReportSubmission["category"], priority: priority as ReportSubmission["priority"],
    ...(hasLatitude ? { latitude: latitude as number, longitude: longitude as number } : {}),
  };
}

export async function POST(request: Request) {
  const authClient = await createClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user) return Response.json({ error: "Sign in to submit an issue." }, { status: 401 });

  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Enter a valid issue report." }, { status: 400 }); }
  const submission = validSubmission(body);
  if (!submission) return Response.json({ error: "Check the title, description, area, category and reported urgency." }, { status: 400 });

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) return Response.json({ error: "Report submission is not configured on the server." }, { status: 503 });

  let analysis;
  if (!process.env.OPENAI_API_KEY) {
    analysis = await analyzeCivicReport(submission);
  } else {
    const { data: allowed, error: quotaError } = await authClient.rpc("consume_urbix_ai_quota", { p_action: "report_analysis" });
    if (quotaError) analysis = demoReportAnalysis(submission, "AI rate limiting is unavailable; a rule-based demo suggestion is shown.");
    else if (!allowed) analysis = demoReportAnalysis(submission, "AI analysis limit reached; a rule-based demo suggestion is shown.");
    else analysis = await analyzeCivicReport(submission);
  }

  const database = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    serviceRoleKey,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  const { data, error } = await database
    .from("reports")
    .insert({
      title: submission.title,
      description: submission.description,
      area: submission.area,
      category: submission.category,
      priority: submission.priority,
      ai_suggested_category: analysis.category,
      ai_suggested_priority: analysis.priority,
      ai_key_issue: analysis.keyIssue,
      ai_analysis_note: analysis.note,
      ai_summary: analysis.summary,
      ai_suggested_action: analysis.suggestedAction,
      ai_explanation: analysis.explanation,
      ai_analysis_source: analysis.source,
      user_id: user.id,
      ...(submission.latitude !== undefined && submission.longitude !== undefined
        ? { latitude: submission.latitude, longitude: submission.longitude }
        : {}),
    })
    .select("id")
    .single();

  if (error) return Response.json({ error: "Could not save the report. Apply the current URBIX report migrations and try again." }, { status: 500 });
  return Response.json({ id: data.id, analysisSource: analysis.source, analysisNote: analysis.note }, { status: 201 });
}
