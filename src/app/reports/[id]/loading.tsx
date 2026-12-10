export default function ReportDetailLoading() {
  return <main className="min-h-screen animate-pulse bg-[#f6f4f2] p-5 sm:p-8"><div className="mx-auto max-w-5xl"><div className="h-4 w-24 rounded bg-[#dce4e5]" /><div className="mt-8 h-12 w-2/3 rounded bg-[#dce4e5]" /><div className="mt-8 grid gap-6 lg:grid-cols-[1fr_300px]"><div className="space-y-5"><div className="h-32 rounded-xl bg-white" /><div className="h-64 rounded-xl bg-white" /></div><div className="h-36 rounded-xl bg-white" /></div></div><p className="sr-only" role="status">Loading report details…</p></main>;
}
