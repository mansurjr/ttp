// Loading state for Matches (spec 3.3): a skeleton in the same shape as the page.
export default function MatchesLoading() {
  return (
    <div className="space-y-8" aria-busy="true" aria-live="polite">
      <div className="space-y-2">
        <div className="h-7 w-40 animate-pulse rounded bg-line" />
        <div className="h-4 w-96 max-w-full animate-pulse rounded bg-line" />
      </div>
      <div className="h-36 animate-pulse rounded-xl border border-line bg-card" />
      <div className="space-y-3">
        <div className="h-5 w-32 animate-pulse rounded bg-line" />
        <div className="grid gap-4 lg:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="space-y-4 rounded-xl border border-line bg-card p-5">
              <div className="flex justify-between gap-4">
                <div className="space-y-2">
                  <div className="h-5 w-56 max-w-full animate-pulse rounded bg-line" />
                  <div className="h-4 w-32 animate-pulse rounded bg-line" />
                </div>
                <div className="h-10 w-16 animate-pulse rounded bg-line" />
              </div>
              <div className="h-16 animate-pulse rounded bg-line" />
              <div className="h-24 animate-pulse rounded-lg bg-page" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
