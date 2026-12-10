export default function ReportsLoading() {
  return (
    <main aria-label="Loading reports" aria-busy="true" className="page-transition min-h-screen animate-pulse bg-[#f6f4f2] p-5 sm:p-8">
      <div className="mx-auto max-w-5xl">
        <p className="font-semibold tracking-wide text-[#17394b]">URBIX</p>
        <div className="mt-4 h-7 w-48 rounded bg-[#e5edef]" />
        <div className="mt-4 h-4 w-72 max-w-full rounded bg-[#e5edef]" />
        <div className="mt-8 space-y-4">
          {[0, 1, 2].map((item) => <div key={item} className="h-40 rounded-xl border border-[#dce4e5] bg-white shadow-sm" />)}
        </div>
      </div>
    </main>
  );
}
