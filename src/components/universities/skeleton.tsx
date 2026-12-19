// Loading skeleton of the university page, in the same shape as the content (spec 3.3).
// The Explorer skeleton is in ./explorer/skeleton.tsx.
import { ut } from "@/content/universities";

function Bar({ className }: { className: string }) {
  return <div className={`animate-pulse rounded bg-line ${className}`} />;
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
