"use client";

import Image from "next/image";
import { useState } from "react";
import { LoaderCircle, LockKeyhole, Save, ShieldCheck, Trash2, Upload, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";

export function ProfileEditor({
  initialDisplayName,
  initialBio,
  initialPublic,
  initialAvatarUrl,
}: {
  initialDisplayName: string;
  initialBio: string;
  initialPublic: boolean;
  initialAvatarUrl: string | null;
}) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [bio, setBio] = useState(initialBio);
  const [isPublic, setIsPublic] = useState(initialPublic);
  const [avatarUrl, setAvatarUrl] = useState(initialAvatarUrl);
  const [busy, setBusy] = useState<"save" | "upload" | "remove" | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(false);

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy("save");
    setNotice("");
    setError(false);
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ display_name: displayName, bio, is_public: isPublic }),
      });
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const detail = typeof result === "object" && result !== null && "error" in result && typeof result.error === "string" ? result.error : "Your profile could not be saved.";
        throw new Error(detail);
      }
      setNotice("Profile saved.");
      router.refresh();
    } catch (cause) {
      setError(true);
      setNotice(cause instanceof Error ? cause.message : "Your profile could not be saved.");
    } finally {
      setBusy(null);
    }
  }

  async function uploadAvatar(file: File) {
    if (busy) return;
    setNotice("");
    setError(false);
    if (file.size > 3 * 1024 * 1024) {
      setError(true);
      setNotice("Profile images must be 3 MB or smaller.");
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError(true);
      setNotice("Use a JPEG, PNG, or WebP image.");
      return;
    }
    setBusy("upload");
    try {
      const formData = new FormData();
      formData.set("avatar", file);
      const response = await fetch("/api/profile/avatar", { method: "POST", body: formData });
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const detail = typeof result === "object" && result !== null && "error" in result && typeof result.error === "string" ? result.error : "The profile image could not be uploaded.";
        throw new Error(detail);
      }
      if (typeof result === "object" && result !== null && "avatarUrl" in result && typeof result.avatarUrl === "string") setAvatarUrl(result.avatarUrl);
      setNotice("Profile image updated.");
      router.refresh();
    } catch (cause) {
      setError(true);
      setNotice(cause instanceof Error ? cause.message : "The profile image could not be uploaded.");
    } finally {
      setBusy(null);
    }
  }

  async function removeAvatar() {
    if (busy) return;
    setBusy("remove");
    setNotice("");
    setError(false);
    try {
      const response = await fetch("/api/profile/avatar", { method: "DELETE" });
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const detail = typeof result === "object" && result !== null && "error" in result && typeof result.error === "string" ? result.error : "The profile image could not be removed.";
        throw new Error(detail);
      }
      setAvatarUrl(null);
      setNotice("Default avatar restored.");
      router.refresh();
    } catch (cause) {
      setError(true);
      setNotice(cause instanceof Error ? cause.message : "The profile image could not be removed.");
    } finally {
      setBusy(null);
    }
  }

  return <section className="rounded-2xl border border-[#dce4e5] bg-white p-5 shadow-[0_16px_50px_rgba(23,57,75,0.04)] sm:p-7">
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
      <div className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-full bg-[#e8f1f3] ring-4 ring-[#f4f7f7]">
        {avatarUrl ? <Image src={avatarUrl} alt="Your profile avatar" width={96} height={96} unoptimized className="h-full w-full object-cover" /> : <UserRound className="h-10 w-10 text-[#00668c]" aria-hidden="true" />}
      </div>
      <div className="flex flex-wrap gap-2">
        <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg bg-[#00668c] px-4 text-sm font-semibold text-white transition hover:bg-[#0c7795] focus-within:ring-2 focus-within:ring-[#43b7c5]/40">
          {busy === "upload" ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />}
          {busy === "upload" ? "Uploading…" : "Upload avatar"}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy !== null} aria-label="Upload profile avatar" onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadAvatar(file); event.currentTarget.value = ""; }} />
        </label>
        {avatarUrl ? <button type="button" onClick={() => void removeAvatar()} disabled={busy !== null} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#dce4e5] px-3.5 text-sm font-medium text-[#617986] transition hover:border-[#d99890] hover:text-[#963c34] disabled:opacity-60">{busy === "remove" ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}Remove</button> : null}
        <p className="basis-full text-xs text-[#718993]">JPEG, PNG, or WebP · up to 3 MB. Your image is stored privately.</p>
      </div>
    </div>

    <form onSubmit={saveProfile} className="mt-7 space-y-5 border-t border-[#e7ecec] pt-6">
      <div><label htmlFor="profile-display-name" className="mb-1.5 block text-sm font-semibold text-[#17394b]">Display name</label><input id="profile-display-name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} required minLength={2} maxLength={60} autoComplete="nickname" className="min-h-11 w-full rounded-lg border border-[#dce4e5] px-3.5 py-2.5 text-sm text-[#17394b] outline-none focus:border-[#00668c] focus:ring-2 focus:ring-[#43b7c5]/20 sm:max-w-xl" /></div>
      <div><div className="mb-1.5 flex items-center justify-between"><label htmlFor="profile-bio" className="text-sm font-semibold text-[#17394b]">Short bio</label><span className="text-xs text-[#91a0a6]">{bio.length}/280</span></div><textarea id="profile-bio" value={bio} onChange={(event) => setBio(event.target.value)} maxLength={280} rows={4} placeholder="Share what you care about in your community…" className="w-full resize-y rounded-lg border border-[#dce4e5] px-3.5 py-3 text-sm leading-6 text-[#17394b] outline-none focus:border-[#00668c] focus:ring-2 focus:ring-[#43b7c5]/20 sm:max-w-2xl" /></div>
      <fieldset className="rounded-xl border border-[#e7ecec] bg-[#f8faf9] p-4 sm:max-w-2xl">
        <legend className="px-1 text-sm font-semibold text-[#17394b]">Profile visibility</legend>
        <div className="mt-1 grid gap-3 sm:grid-cols-2">
          <button type="button" aria-pressed={isPublic} onClick={() => setIsPublic(true)} className={`rounded-lg border p-3 text-left transition ${isPublic ? "border-[#00668c]/40 bg-[#e8f1f3]" : "border-[#dce4e5] bg-white hover:border-[#00668c]/25"}`}><span className="flex items-center gap-2 text-sm font-semibold text-[#17394b]"><ShieldCheck className="h-4 w-4 text-[#00668c]" aria-hidden="true" />Public profile</span><span className="mt-1 block text-xs leading-5 text-[#718993]">Members can see your bio, avatar, reports, vote activity, and badges.</span></button>
          <button type="button" aria-pressed={!isPublic} onClick={() => setIsPublic(false)} className={`rounded-lg border p-3 text-left transition ${!isPublic ? "border-[#00668c]/40 bg-[#e8f1f3]" : "border-[#dce4e5] bg-white hover:border-[#00668c]/25"}`}><span className="flex items-center gap-2 text-sm font-semibold text-[#17394b]"><LockKeyhole className="h-4 w-4 text-[#00668c]" aria-hidden="true" />Private profile</span><span className="mt-1 block text-xs leading-5 text-[#718993]">Only you can see your profile and contributions.</span></button>
        </div>
      </fieldset>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center"><button type="submit" disabled={busy !== null || displayName.trim().length < 2} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#00668c] px-4 text-sm font-semibold text-white transition hover:bg-[#0c7795] disabled:cursor-not-allowed disabled:opacity-60">{busy === "save" ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}Save profile</button>{notice ? <p role={error ? "alert" : "status"} className={`text-sm ${error ? "text-[#963c34]" : "text-[#24796f]"}`}>{notice}</p> : null}</div>
    </form>
  </section>;
}
