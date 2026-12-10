import { createClient } from "@/lib/supabase/server";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Sign in to update your profile." }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Enter valid profile details." }, { status: 400 });
  }
  if (!isRecord(body) || Object.keys(body).some((key) => !["display_name", "bio", "is_public"].includes(key))) {
    return Response.json({ error: "Enter valid profile details." }, { status: 400 });
  }

  const displayName = typeof body.display_name === "string" ? body.display_name.trim() : "";
  const bio = typeof body.bio === "string" ? body.bio.trim() : "";
  if (displayName.length < 2 || displayName.length > 60 || bio.length > 280 || typeof body.is_public !== "boolean") {
    return Response.json({ error: "Use a 2–60 character display name, a bio up to 280 characters, and a visibility choice." }, { status: 400 });
  }

  const { data, error } = await supabase.from("profiles").update({
    display_name: displayName,
    bio,
    is_public: body.is_public,
  }).eq("id", user.id).select("id").maybeSingle();
  if (error || !data) return Response.json({ error: "Your profile could not be saved." }, { status: 400 });
  return Response.json({ ok: true });
}
