export default function ReportsLoading() {
  return (
    <main aria-label="Loading reports" className="min-h-screen animate-pulse bg-[#080f1e] p-5 sm:p-8">
      <div className="mx-auto max-w-5xl">
        <p className="font-semibold tracking-wide text-white">URBIX</p>
        <div className="mt-4 h-7 w-48 rounded bg-white/10" />
        <div className="mt-4 h-4 w-72 max-w-full rounded bg-white/[0.06]" />
        <div className="mt-8 space-y-4">
          {[0, 1, 2].map((item) => <div key={item} className="h-40 rounded-2xl border border-white/[0.08] bg-[#101a2c]" />)}
        </div>
      </div>
    </main>
  );
}
