export default function CivicMemoryLoading() {
  return (
    <main aria-label="Loading Civic Memory" aria-busy="true" className="page-transition min-h-screen animate-pulse bg-[#f6f4f2] p-5 sm:p-8">
      <div className="mx-auto max-w-5xl">
        <p className="font-semibold tracking-wide text-[#17394b]">URBIX</p>
        <div className="mt-4 h-7 w-52 rounded bg-[#e5edef]" />
        <div className="mt-4 h-4 w-80 max-w-full rounded bg-[#e5edef]" />
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((item) => <div key={item} className="h-36 rounded-xl border border-[#dce4e5] bg-white shadow-sm" />)}
        </div>
      </div>
    </main>
  );
}
