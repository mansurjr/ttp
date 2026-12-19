// Loading state for Home (spec 3.3): a skeleton in the same shape as the page.
export default function DashboardLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <div className="space-y-2">
        <div className="h-7 w-56 animate-pulse rounded bg-line" />
        <div className="h-4 w-72 max-w-full animate-pulse rounded bg-line" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <div className="h-80 animate-pulse rounded-xl border border-line bg-card" />
        <div className="space-y-6">
          <div className="h-36 animate-pulse rounded-xl border border-line bg-card" />
          <div className="h-32 animate-pulse rounded-xl border border-line bg-card" />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => <div key={i} className="h-56 animate-pulse rounded-xl border border-line bg-card" />)}
      </div>
    </div>
  );
}
