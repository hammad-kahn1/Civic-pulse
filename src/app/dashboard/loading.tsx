export default function DashboardLoading() {
  return (
    <main className="min-h-screen bg-[#0b1220] px-4 py-8 text-[#f5f3ea]">
      <div className="mx-auto max-w-7xl animate-pulse">
        <div className="mb-8 h-8 w-48 rounded bg-white/10" />
        <div className="grid gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="rounded-2xl border border-white/10 bg-[#111a2e] p-6"
            >
              <div className="h-4 w-24 rounded bg-white/10" />
              <div className="mt-4 h-8 w-16 rounded bg-white/10" />
            </div>
          ))}
        </div>
        <div className="mt-8 rounded-2xl border border-white/10 bg-[#111a2e] p-6">
          <div className="h-5 w-32 rounded bg-white/10" />
          <div className="mt-6 space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-12 rounded bg-white/5" />
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
