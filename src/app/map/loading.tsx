export default function MapLoading() {
  return (
    <main className="min-h-screen bg-[#f6f4f2] px-4 py-10 text-[#17394b] sm:px-7 lg:px-10">
      <div className="mx-auto max-w-[1600px] animate-pulse">
        <div className="h-3 w-32 rounded bg-[#dce4e5]" />
        <div className="mt-4 h-10 w-64 rounded bg-[#dce4e5]" />
        <div className="mt-8 h-[65vh] min-h-[420px] rounded-xl border border-[#dce4e5] bg-white" />
      </div>
      <p className="sr-only" role="status">Loading city reports map…</p>
    </main>
  );
}
