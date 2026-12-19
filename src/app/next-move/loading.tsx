// Loading state for Next Best Move (spec 3.3): a skeleton in the same shape as the page.
import { nm } from "@/content/next-move";

export default function NextMoveLoading() {
  return (
    <div className="space-y-8" aria-busy="true" aria-live="polite">
      <div className="space-y-2">
        <div className="h-7 w-48 animate-pulse rounded bg-line" />
        <p className="text-sm text-muted">{nm.loading}</p>
      </div>
      <div className="space-y-4 rounded-xl border border-line bg-card p-5">
        <div className="h-5 w-44 animate-pulse rounded bg-line" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-12 animate-pulse rounded bg-line" />)}
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-20 animate-pulse rounded-lg bg-page" />)}
        </div>
      </div>
      <div className="h-64 animate-pulse rounded-xl border border-line bg-card" />
      <div className="grid gap-4 lg:grid-cols-2">
        {[0, 1].map((i) => <div key={i} className="h-40 animate-pulse rounded-xl border border-line bg-card" />)}
      </div>
    </div>
  );
}
