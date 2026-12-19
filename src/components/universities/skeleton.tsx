// Loading skeletons in the same shape as the content (spec 3.3).
import { ut } from "@/content/universities";

function Bar({ className }: { className: string }) {
  return <div className={`animate-pulse rounded bg-line ${className}`} />;
}

export function ExplorerSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label={ut.states.loading}>
      <Bar className="h-8 w-64" />
      <Bar className="h-11 w-full" />
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="rounded-xl border border-line bg-card p-4 shadow-sm">
          <Bar className="h-5 w-1/2" />
          <Bar className="mt-3 h-4 w-3/4" />
        </div>
      ))}
    </div>
  );
}

export function UniversitySkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label={ut.states.loading}>
      <Bar className="h-4 w-32" />
      <Bar className="h-9 w-2/3" />
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => <div key={i} className="h-28 animate-pulse rounded-xl border border-line bg-card" />)}
      </div>
      {Array.from({ length: 4 }, (_, i) => <div key={i} className="h-40 animate-pulse rounded-xl border border-line bg-card" />)}
    </div>
  );
}
