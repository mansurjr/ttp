// Loading state for the Explorer (spec 3.3): the same shapes as the real page, so nothing jumps.
import { Skeleton, SkeletonTheme } from "@/components/ui/skeleton";
import { ut } from "@/content/universities";

const ROWS = 6;

export function ResultRowSkeleton() {
  return (
    <div className="rounded-2xl border border-line bg-card p-4 shadow-sm sm:p-5">
      <div className="flex items-start gap-3 xl:items-center">
        <div className="flex min-w-0 flex-1 flex-col gap-4 xl:flex-row xl:items-center xl:gap-6">
          <div className="flex min-w-0 flex-1 items-center gap-3.5">
            <Skeleton width={48} height={48} borderRadius={12} containerClassName="shrink-0 leading-none" />
            <div className="min-w-0 flex-1">
              <Skeleton width="70%" height={16} />
              <Skeleton width="40%" height={12} className="mt-1.5" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4 xl:w-[480px] xl:shrink-0">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i}>
                <Skeleton width="75%" height={20} />
                <Skeleton width="50%" height={11} className="mt-1" />
              </div>
            ))}
          </div>
        </div>
        <Skeleton circle width={36} height={36} containerClassName="shrink-0 leading-none" />
      </div>
    </div>
  );
}

function FiltersSkeleton() {
  return (
    <div className="rounded-2xl border border-line bg-card p-5 shadow-sm">
      <Skeleton width={90} height={22} />
      <Skeleton height={34} borderRadius={9999} className="mt-4" />
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="mt-5">
          <Skeleton width={80} height={11} />
          <Skeleton height={44} borderRadius={12} className="mt-1.5" />
        </div>
      ))}
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="mt-6">
          <Skeleton width={120} height={11} />
          <Skeleton height={8} borderRadius={9999} className="mt-3" />
        </div>
      ))}
    </div>
  );
}

export function ExplorerSkeleton() {
  return (
    <SkeletonTheme>
      {/* role="status" so a screen reader says the list is loading; the shapes themselves say nothing. */}
      <div className="flex flex-col gap-6" role="status" aria-busy="true">
        <span className="sr-only">{ut.states.loading}</span>
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <Skeleton width={44} height={44} borderRadius={12} containerClassName="leading-none" />
            <div className="flex-1">
              <Skeleton width={180} height={28} />
              <Skeleton width={280} height={12} className="mt-1" />
            </div>
          </div>
          <Skeleton height={48} borderRadius={9999} />
          <div className="flex flex-wrap gap-2">
            {[112, 112, 116, 140].map((width, i) => <Skeleton key={i} width={width} height={34} borderRadius={9999} containerClassName="leading-none" />)}
          </div>
        </div>
        <Skeleton height={92} borderRadius={16} />
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <Skeleton width={200} height={24} />
            <ul className="flex flex-col gap-3">
              {Array.from({ length: ROWS }, (_, i) => <li key={i}><ResultRowSkeleton /></li>)}
            </ul>
          </div>
          <div className="hidden w-[300px] shrink-0 lg:block"><FiltersSkeleton /></div>
        </div>
      </div>
    </SkeletonTheme>
  );
}
