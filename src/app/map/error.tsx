"use client";

export default function MapError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="min-h-[60vh] bg-[#f6f4f2] px-4 py-16 text-[#17394b] sm:px-7">
      <section role="alert" className="mx-auto max-w-lg rounded-xl border border-[#f1c4bd] bg-white p-6">
        <h1 className="text-lg font-semibold">The map is temporarily unavailable.</h1>
        <p className="mt-2 text-sm leading-6 text-[#617986]">Your reports are safe. Try loading this page again.</p>
        <button type="button" onClick={reset} className="button button-primary mt-5">Try again</button>
      </section>
    </main>
  );
}
