"use client";

export default function DashboardError({
  reset,
}: {
  reset: () => void;
}) {
  return (
    <main className="page-transition flex min-h-screen items-center justify-center bg-[#f6f4f2] px-4 text-[#17394b]">
      <div className="app-surface w-full max-w-md p-8 text-center">
        <p className="eyebrow justify-center">
          <span className="eyebrow-dot" />
          URBIX
        </p>
        <h1 className="mt-3 text-2xl font-semibold">Could not load dashboard</h1>
        <p className="mt-2 text-sm leading-6 text-[#617986]">
          Something went wrong while loading your dashboard. Please try again.
        </p>
        <button
          onClick={reset}
          className="button button-primary mt-6"
        >
          Try again
        </button>
      </div>
    </main>
  );
}
