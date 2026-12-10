"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { AuthFrame } from "@/components/auth-frame";

export default function SignupPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verificationMessage, setVerificationMessage] = useState<string | null>(
    null
  );

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setVerificationMessage(null);
    setLoading(true);

    const supabase = createClient();
    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName.trim() } },
    });

    if (signUpError) {
      setError(signUpError.message);
      setLoading(false);
      return;
    }

    if (data.session) {
      router.push("/dashboard");
      router.refresh();
      return;
    }

    setVerificationMessage(
      `We sent a verification link to ${email}. Check your inbox to confirm your account.`
    );
    setLoading(false);
  }

  return (
    <AuthFrame eyebrow="Join the network" title="Create your account" description="Start sharing local knowledge and building a clearer picture together.">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="display_name" className="text-sm font-medium">
              Display name <span className="font-normal text-[#718993]">(optional)</span>
            </label>
            <input
              id="display_name"
              type="text"
              autoComplete="nickname"
              maxLength={60}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder="How your neighbors will know you"
              className="h-10 rounded-lg border border-[#dce4e5] bg-white px-3 text-sm text-[#17394b] placeholder:text-[#91a0a6] focus:border-[#00668c] focus:outline-none focus:ring-2 focus:ring-[#43b7c5]/30"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className="text-sm font-medium">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              className="h-10 rounded-lg border border-[#dce4e5] bg-white px-3 text-sm text-[#17394b] placeholder:text-[#91a0a6] focus:border-[#00668c] focus:outline-none focus:ring-2 focus:ring-[#43b7c5]/30"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="password" className="text-sm font-medium">
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 6 characters"
              className="h-10 rounded-lg border border-[#dce4e5] bg-white px-3 text-sm text-[#17394b] placeholder:text-[#91a0a6] focus:border-[#00668c] focus:outline-none focus:ring-2 focus:ring-[#43b7c5]/30"
            />
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300"
            >
              {error}
            </p>
          ) : null}

          {verificationMessage ? (
            <p
              role="status"
              className="rounded-lg border border-[#00668c]/30 bg-[#00668c]/10 px-3 py-2 text-sm text-[#00668c]"
            >
              {verificationMessage}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="mt-2 h-10 rounded-lg bg-[#00668c] text-sm font-semibold text-white transition-colors hover:bg-[#0c7795] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Creating account…" : "Sign up"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#17394b]/60">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-[#00668c] hover:underline"
          >
            Sign in
          </Link>
        </p>
    </AuthFrame>
  );
}
