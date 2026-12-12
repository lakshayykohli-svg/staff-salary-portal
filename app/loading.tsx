export default function DirectoryLoading() {
  return (
    <div className="min-h-screen bg-[#eef2f6]">
      <div className="h-16 border-b-2 border-[#E10600] bg-[#0d0f12]" />
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-6 sm:px-6">
        <div className="h-8 w-52 animate-pulse rounded-lg bg-slate-200" />
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-12 animate-pulse rounded-xl bg-red-100"
              />
            ))}
          </div>
        </div>
        <div className="h-12 w-full animate-pulse rounded-xl bg-white ring-1 ring-slate-200" />
        <div className="space-y-2.5">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-20 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
