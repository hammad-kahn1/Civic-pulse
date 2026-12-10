"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function SignupPage() {
  const router = useRouter();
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
    <main className="flex flex-1 items-center justify-center bg-[#0b1220] px-4 py-16">
      <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#111a2e] p-8 text-[#f5f3ea] shadow-2xl">
        <div className="mb-8">
          <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-[#c8ff3d]">
            CivicPulse AI
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">
            Create your account
          </h1>
          <p className="mt-1 text-sm text-[#f5f3ea]/60">
            Get started with CivicPulse AI.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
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
              className="h-10 rounded-lg border border-white/15 bg-[#0b1220] px-3 text-sm text-[#f5f3ea] placeholder:text-[#f5f3ea]/30 focus:border-[#c8ff3d] focus:outline-none focus:ring-2 focus:ring-[#c8ff3d]/30"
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
              className="h-10 rounded-lg border border-white/15 bg-[#0b1220] px-3 text-sm text-[#f5f3ea] placeholder:text-[#f5f3ea]/30 focus:border-[#c8ff3d] focus:outline-none focus:ring-2 focus:ring-[#c8ff3d]/30"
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
              className="rounded-lg border border-[#c8ff3d]/30 bg-[#c8ff3d]/10 px-3 py-2 text-sm text-[#c8ff3d]"
            >
              {verificationMessage}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="mt-2 h-10 rounded-lg bg-[#c8ff3d] text-sm font-semibold text-[#0b1220] transition-colors hover:bg-[#d6ff66] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Creating account…" : "Sign up"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#f5f3ea]/60">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-[#c8ff3d] hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
