import { createClient } from "@/lib/supabase/server";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  if (user.app_metadata?.role !== "admin") return Response.json({ error: "Administrator access required." }, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Enter a valid announcement." }, { status: 400 });
  }
  if (!isRecord(body) || Object.keys(body).some((key) => key !== "title" && key !== "message")) {
    return Response.json({ error: "Enter a valid announcement." }, { status: 400 });
  }
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (title.length < 4 || title.length > 160 || message.length < 10 || message.length > 2000) {
    return Response.json({ error: "Use a title of 4–160 characters and a message of 10–2,000 characters." }, { status: 400 });
  }

  const { data, error } = await supabase.rpc("publish_platform_announcement", {
    p_title: title,
    p_message: message,
  });
  if (error) return Response.json({ error: "The announcement could not be published." }, { status: 400 });
  return Response.json({ id: data }, { status: 201 });
}
