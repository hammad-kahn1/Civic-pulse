"use client";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0b1220] px-4 text-[#f5f3ea]">
      <div className="w-full max-w-md rounded-2xl border border-red-400/20 bg-[#111a2e] p-8 text-center">
        <p className="text-sm font-semibold uppercase tracking-widest text-[#c8ff3d]">
          CivicPulse AI
        </p>
        <h1 className="mt-3 text-2xl font-semibold">Could not load dashboard</h1>
        <p className="mt-2 text-sm leading-6 text-[#f5f3ea]/65">
          Something went wrong while loading your dashboard. Please try again.
        </p>
        <button
          onClick={reset}
          className="mt-6 inline-flex h-10 items-center rounded-lg bg-[#c8ff3d] px-4 text-sm font-semibold text-[#0b1220] hover:bg-[#d6ff66]"
        >
          Try again
        </button>
      </div>
    </main>
  );
}
