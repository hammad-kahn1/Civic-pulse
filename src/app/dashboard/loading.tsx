export default function DashboardLoading() {
  return (
    <main
      aria-label="Loading dashboard"
      className="min-h-screen animate-pulse bg-[#080f1e] text-slate-100"
    >
      <div className="mx-auto flex min-h-screen max-w-[1600px] flex-col lg:flex-row">
        <aside className="border-b border-white/[0.08] bg-[#0c1526] p-4 lg:min-h-screen lg:w-64 lg:shrink-0 lg:border-r lg:border-b-0 lg:p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime-300/20 text-xs font-bold text-lime-100">U</div>
            <div>
              <p className="text-sm font-semibold tracking-wide text-white">URBIX</p>
              <p className="mt-1 text-[11px] text-slate-500">Better Cities. Built Together.</p>
            </div>
          </div>
          <div className="mt-6 flex gap-2 lg:flex-col">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="h-10 w-32 shrink-0 rounded-xl bg-white/[0.06] lg:w-full" />
            ))}
          </div>
        </aside>

        <section className="flex-1 px-4 py-7 sm:px-7 sm:py-9 lg:px-10 lg:py-10">
          <div className="mb-8">
            <div className="h-3 w-36 rounded bg-lime-300/20" />
            <div className="mt-3 h-9 w-48 rounded bg-white/10" />
            <div className="mt-3 h-4 w-72 max-w-full rounded bg-white/[0.06]" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((item) => (
              <div key={item} className="rounded-2xl border border-white/[0.08] bg-[#111b2e] p-6">
                <div className="h-4 w-28 rounded bg-white/[0.08]" />
                <div className="mt-5 h-9 w-20 rounded bg-white/10" />
                <div className="mt-3 h-3 w-36 rounded bg-white/[0.05]" />
              </div>
            ))}
          </div>
          <div className="mt-8 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101a2c]">
            <div className="border-b border-white/[0.07] px-6 py-5">
              <div className="h-4 w-32 rounded bg-white/[0.08]" />
              <div className="mt-2 h-3 w-48 rounded bg-white/[0.05]" />
            </div>
            <div className="space-y-4 p-6">
              {[0, 1, 2, 3].map((item) => (
                <div key={item} className="h-11 rounded-lg bg-white/[0.04]" />
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
