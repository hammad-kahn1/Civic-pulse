import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

const categories = ["Roads", "Water", "Electricity", "Sanitation", "Streetlights", "Other"] as const;
const priorities = ["Low", "Medium", "High"] as const;

type Category = (typeof categories)[number];
type Priority = (typeof priorities)[number];
type Analysis = {
  category: Category;
  priority: Priority;
  summary: string;
  suggestedAction: string;
  source: "openai" | "demo";
};

type Submission = {
  title: string;
  description: string;
  area: string;
  category: Category;
  latitude?: number;
  longitude?: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validSubmission(value: unknown): Submission | null {
  if (!isRecord(value)) return null;
  const allowed = ["title", "description", "area", "category", "latitude", "longitude"];
  if (Object.keys(value).some((key) => !allowed.includes(key))) return null;

  const { title, description, area, category, latitude, longitude } = value;
  const hasLatitude = Object.hasOwn(value, "latitude");
  const hasLongitude = Object.hasOwn(value, "longitude");
  if (
    typeof title !== "string" || title.trim().length < 4 || title.trim().length > 160 ||
    typeof description !== "string" || description.trim().length < 10 || description.trim().length > 3000 ||
    typeof area !== "string" || area.trim().length < 2 || area.trim().length > 160 ||
    typeof category !== "string" || !categories.includes(category as Category)
  ) return null;

  if (hasLatitude !== hasLongitude) return null;
  if (hasLatitude && (
    typeof latitude !== "number" || !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
    typeof longitude !== "number" || !Number.isFinite(longitude) || longitude < -180 || longitude > 180
  )) return null;

  return {
    title: title.trim(), description: description.trim(), area: area.trim(), category: category as Category,
    ...(hasLatitude ? { latitude: latitude as number, longitude: longitude as number } : {}),
  };
}

function validatedAnalysis(value: unknown, source: Analysis["source"]): Analysis | null {
  if (!isRecord(value)) return null;
  if (
    typeof value.category !== "string" || !categories.includes(value.category as Category) ||
    typeof value.priority !== "string" || !priorities.includes(value.priority as Priority) ||
    typeof value.summary !== "string" || value.summary.trim().length < 10 || value.summary.length > 600 ||
    typeof value.suggestedAction !== "string" || value.suggestedAction.trim().length < 10 || value.suggestedAction.length > 600
  ) return null;

  return {
    category: value.category as Category,
    priority: value.priority as Priority,
    summary: value.summary.trim(),
    suggestedAction: value.suggestedAction.trim(),
    source,
  };
}

function demoAnalysis(submission: Submission): Analysis {
  const text = `${submission.title} ${submission.description}`.toLowerCase();
  const category: Category =
    /pothole|road|street|sidewalk|traffic|pavement/.test(text) ? "Roads" :
    /water|leak|pipe|drain/.test(text) ? "Water" :
    /electric|power|wire|outage/.test(text) ? "Electricity" :
    /trash|garbage|waste|sewer|sanitation/.test(text) ? "Sanitation" :
    /light|lamp|dark/.test(text) ? "Streetlights" : submission.category;
  const priority: Priority = /danger|injury|exposed wire|flood|blocked road|urgent/.test(text) ? "High" :
    /broken|overflow|outage|unsafe|leak/.test(text) ? "Medium" : "Low";
  const firstSentence = submission.description.split(/[.!?]/)[0]?.trim() ?? "";

  return {
    category,
    priority,
    summary: (firstSentence || submission.description).slice(0, 550),
    suggestedAction: "Review this report and verify the location before deciding on a response.",
    source: "demo",
  };
}

async function analyze(submission: Submission): Promise<Analysis | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return demoAnalysis(submission);

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `Analyze civic issue reports. Return JSON with category (one of ${categories.join(", ")}), priority (Low, Medium, High), summary (plain description), and suggestedAction (a recommendation for review). Suggestions are not official government decisions. Do not claim an agency has acted.`,
        },
        {
          role: "user",
          content: JSON.stringify({
            title: submission.title,
            description: submission.description,
            area: submission.area,
            category: submission.category,
          }),
        },
      ],
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("AI provider request failed");

  const payload: unknown = await response.json();
  if (!isRecord(payload) || !Array.isArray(payload.choices)) return null;
  const firstChoice = payload.choices[0];
  if (!isRecord(firstChoice) || !isRecord(firstChoice.message) || typeof firstChoice.message.content !== "string") return null;
  try {
    return validatedAnalysis(JSON.parse(firstChoice.message.content), "openai");
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const authClient = await createClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user) return Response.json({ error: "Sign in to submit an issue." }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Enter a valid issue report." }, { status: 400 });
  }
  const submission = validSubmission(body);
  if (!submission) return Response.json({ error: "Check the title, description, area and category." }, { status: 400 });

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    return Response.json({ error: "Report submission is not configured on the server." }, { status: 503 });
  }

  let analysis: Analysis | null;
  try {
    analysis = await analyze(submission);
  } catch {
    return Response.json({ error: "Issue analysis is temporarily unavailable. Please try again." }, { status: 502 });
  }
  if (!analysis) return Response.json({ error: "Issue analysis returned an invalid result. Please try again." }, { status: 502 });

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
      category: analysis.category,
      priority: analysis.priority,
      ai_summary: analysis.summary,
      ai_suggested_action: analysis.suggestedAction,
      ai_analysis_source: analysis.source,
      user_id: user.id,
      ...(submission.latitude !== undefined && submission.longitude !== undefined
        ? { latitude: submission.latitude, longitude: submission.longitude }
        : {}),
    })
    .select("id")
    .single();

  if (error) return Response.json({ error: "Could not save the report. Please try again." }, { status: 500 });
  return Response.json({ id: data.id, analysisSource: analysis.source }, { status: 201 });
}
