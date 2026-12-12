export default function EmployeeDetailLoading() {
  return (
    <div className="min-h-screen bg-[#eef2f6]">
      <div className="h-16 border-b-2 border-[#E10600] bg-[#0d0f12]" />
      <div className="mx-auto max-w-4xl space-y-5 px-4 py-6 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 animate-pulse rounded-xl bg-slate-200" />
            <div className="space-y-2">
              <div className="h-6 w-44 animate-pulse rounded bg-slate-200" />
              <div className="h-4 w-32 animate-pulse rounded bg-slate-100" />
            </div>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="h-14 animate-pulse rounded-xl bg-emerald-100" />
            <div className="h-14 animate-pulse rounded-xl bg-amber-100" />
          </div>
        </div>
        <div className="space-y-2.5">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
