import { findSimilarReports, type SimilarityCandidate, type SimilarityDraft } from "@/lib/report-similarity";
import { createClient } from "@/lib/supabase/server";

const categories = new Set(["Roads", "Water", "Electricity", "Sanitation", "Streetlights", "Other"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validDraft(value: unknown): SimilarityDraft | null {
  if (!isRecord(value) || Object.keys(value).some((key) => !["title", "description", "area", "category", "latitude", "longitude"].includes(key))) return null;
  const { title, description, area, category, latitude, longitude } = value;
  const hasLatitude = Object.hasOwn(value, "latitude");
  const hasLongitude = Object.hasOwn(value, "longitude");
  if (typeof title !== "string" || title.trim().length < 4 || title.trim().length > 160 ||
      typeof description !== "string" || description.trim().length < 10 || description.trim().length > 3000 ||
      typeof area !== "string" || area.trim().length < 2 || area.trim().length > 160 ||
      typeof category !== "string" || !categories.has(category) || hasLatitude !== hasLongitude) return null;
  if (hasLatitude && (typeof latitude !== "number" || !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
      typeof longitude !== "number" || !Number.isFinite(longitude) || longitude < -180 || longitude > 180)) return null;
  return { title: title.trim(), description: description.trim(), area: area.trim(), category, ...(hasLatitude ? { latitude: latitude as number, longitude: longitude as number } : {}) };
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Sign in to check for related reports." }, { status: 401 });

  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Enter a valid report draft." }, { status: 400 }); }
  const draft = validDraft(body);
  if (!draft) return Response.json({ error: "Check the title, description, area, category, and coordinates." }, { status: 400 });

  const { data: allowed, error: quotaError } = await supabase.rpc("consume_urbix_ai_quota", { p_action: "similarity" });
  if (quotaError) return Response.json({ error: "Related-report checking is temporarily unavailable." }, { status: 503 });
  if (!allowed) return Response.json({ error: "You have made several report checks recently. Please wait a minute, or continue with your report." }, { status: 429 });

  const fields = "id,title,description,area,category,priority,status,created_at,latitude,longitude";
  const queries = [
    supabase.from("reports").select(fields).eq("area", draft.area).order("created_at", { ascending: false }).limit(100),
    supabase.from("reports").select(fields).eq("category", draft.category).order("created_at", { ascending: false }).limit(100),
    supabase.from("reports").select(fields).order("created_at", { ascending: false }).limit(120),
  ];
  if (draft.latitude !== undefined && draft.longitude !== undefined) {
    const latDelta = 500 / 111_320;
    const lonDelta = Math.min(180, 500 / (111_320 * Math.max(0.02, Math.cos(draft.latitude * Math.PI / 180))));
    queries.push(supabase.from("reports").select(fields)
      .gte("latitude", Math.max(-90, draft.latitude - latDelta)).lte("latitude", Math.min(90, draft.latitude + latDelta))
      .gte("longitude", Math.max(-180, draft.longitude - lonDelta)).lte("longitude", Math.min(180, draft.longitude + lonDelta))
      .order("created_at", { ascending: false }).limit(80));
  }

  const results = await Promise.all(queries);
  const failedQueries = results.filter((result) => result.error).length;
  const candidates = new Map<string, SimilarityCandidate>();
  for (const result of results) for (const item of result.data ?? []) {
    candidates.set(String(item.id), {
      id: item.id,
      title: item.title ?? "",
      description: item.description ?? "",
      area: item.area ?? "",
      category: item.category ?? "",
      priority: item.priority,
      status: item.status,
      created_at: item.created_at,
      ...(typeof item.latitude === "number" && typeof item.longitude === "number" ? { latitude: item.latitude, longitude: item.longitude } : {}),
    });
  }
  if (!candidates.size && failedQueries === results.length) return Response.json({ error: "Reports could not be checked for similarity." }, { status: 503 });

  const matches = findSimilarReports(draft, [...candidates.values()]);
  return Response.json({
    matches: matches.map(({ report, reasons }) => ({
      id: String(report.id), title: report.title, area: report.area, category: report.category,
      status: report.status, created_at: report.created_at, reasons,
    })),
    incomplete: failedQueries > 0,
  }, { headers: { "Cache-Control": "private, no-store" } });
}
