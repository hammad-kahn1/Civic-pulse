import { createClient } from "@/lib/supabase/server";

const maxAvatarBytes = 3 * 1024 * 1024;
const avatarTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

function matchesImageSignature(bytes: Uint8Array, mimeType: string) {
  if (mimeType === "image/jpeg") return bytes.length >= 12 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mimeType === "image/png") return bytes.length >= 24 && bytes.slice(0, 8).join(",") === "137,80,78,71,13,10,26,10" && String.fromCharCode(...bytes.slice(12, 16)) === "IHDR";
  if (mimeType === "image/webp") {
    return bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  }
  return false;
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Sign in to upload a profile image." }, { status: 401 });

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: "Choose a valid image file." }, { status: 400 });
  }
  const file = formData.get("avatar");
  if (!(file instanceof File)) return Response.json({ error: "Choose an image file." }, { status: 400 });
  if (file.size < 1 || file.size > maxAvatarBytes) return Response.json({ error: "Profile images must be 3 MB or smaller." }, { status: 400 });
  if (!avatarTypes.has(file.type)) return Response.json({ error: "Use a JPEG, PNG, or WebP image." }, { status: 400 });

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!matchesImageSignature(bytes, file.type)) return Response.json({ error: "The selected file is not a valid image of that type." }, { status: 400 });

  const path = `${user.id}/avatar`;
  const { error: uploadError } = await supabase.storage.from("profile-avatars").upload(path, file, {
    cacheControl: "300",
    contentType: file.type,
    upsert: true,
  });
  if (uploadError) return Response.json({ error: "The profile image could not be uploaded." }, { status: 400 });

  const { data: profile, error: profileError } = await supabase.from("profiles").update({ avatar_path: path }).eq("id", user.id).select("id").maybeSingle();
  if (profileError || !profile) {
    await supabase.storage.from("profile-avatars").remove([path]);
    return Response.json({ error: "The profile image could not be attached to your account." }, { status: 400 });
  }

  const { data: signedImage, error: signingError } = await supabase.storage.from("profile-avatars").createSignedUrl(path, 300);
  return Response.json({ avatarUrl: signingError ? null : signedImage.signedUrl });
}

export async function DELETE() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Sign in to update your profile." }, { status: 401 });

  const { data: profile, error: readError } = await supabase.from("profiles").select("avatar_path").eq("id", user.id).maybeSingle();
  if (readError || !profile) return Response.json({ error: "Your profile could not be loaded." }, { status: 400 });
  const { data: updatedProfile, error: profileError } = await supabase.from("profiles").update({ avatar_path: null }).eq("id", user.id).select("id").maybeSingle();
  if (profileError || !updatedProfile) return Response.json({ error: "The profile image could not be removed." }, { status: 400 });
  if (profile.avatar_path) {
    const { error: removeError } = await supabase.storage.from("profile-avatars").remove([profile.avatar_path]);
    if (removeError) return Response.json({ error: "Your default avatar is active, but the old image could not be removed." }, { status: 200 });
  }
  return Response.json({ avatarUrl: null });
}
