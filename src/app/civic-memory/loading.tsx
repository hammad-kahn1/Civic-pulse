export default function CivicMemoryLoading() {
  return (
    <main aria-label="Loading Civic Memory" className="min-h-screen animate-pulse bg-[#080f1e] p-5 sm:p-8">
      <div className="mx-auto max-w-5xl">
        <p className="font-semibold tracking-wide text-white">URBIX</p>
        <div className="mt-4 h-7 w-52 rounded bg-white/10" />
        <div className="mt-4 h-4 w-80 max-w-full rounded bg-white/[0.06]" />
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((item) => <div key={item} className="h-36 rounded-2xl border border-white/[0.08] bg-[#101a2c]" />)}
        </div>
      </div>
    </main>
  );
}
