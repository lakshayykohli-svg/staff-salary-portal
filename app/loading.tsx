export default function DirectoryLoading() {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="h-16 border-b border-slate-200 bg-white" />
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-6 sm:px-6">
        <div className="h-8 w-44 animate-pulse rounded-lg bg-slate-200" />
        <div className="flex gap-2">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-11 w-24 animate-pulse rounded-full bg-slate-200"
            />
          ))}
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
