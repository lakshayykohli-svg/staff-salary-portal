export default function UsersLoading() {
  return (
    <div className="min-h-screen bg-[#eef2f6]">
      <div className="h-16 border-b-2 border-[#E10600] bg-[#0d0f12]" />
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-6 sm:px-6">
        <div className="h-8 w-52 animate-pulse rounded-lg bg-slate-200" />
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
