"use client";
// Loading state for Matches (spec 3.3): react-loading-skeleton in the same shape as the page.
import { PageHeaderSkeleton, Skeleton, SkeletonTheme } from "@/components/ui/skeleton";
import { PANEL, TILE } from "@/components/ui/surface";
import { matchesText as m } from "@/content/matches";

function CardSkeleton() {
  return (
    <div className={`${PANEL} flex flex-col gap-6`}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <Skeleton height={22} width="75%" />
          <Skeleton height={14} width="40%" className="mt-2" />
          <Skeleton height={14} width="55%" className="mt-3" />
        </div>
        <div className="w-16 shrink-0">
          <Skeleton height={36} />
          <Skeleton height={12} className="mt-2" />
        </div>
      </div>
      <Skeleton height={14} width="30%" />
      <Skeleton count={3} height={14} className="mt-2" />
      <div className="space-y-3">
        <Skeleton height={14} width="35%" />
        <Skeleton count={3} height={10} width="60%" className="mt-2" />
      </div>
      <div className={TILE}>
        <Skeleton height={14} width="40%" />
        <div className="mt-4 grid grid-cols-2 gap-4">
          <Skeleton height={44} />
          <Skeleton height={44} />
        </div>
      </div>
      <Skeleton height={40} width={200} borderRadius={9999} />
    </div>
  );
}

export function MatchesSkeleton() {
  return (
    <SkeletonTheme>
      <div className="space-y-10" aria-busy="true">
        <span className="sr-only">{m.title}</span>
        <PageHeaderSkeleton />
        <div className={PANEL}>
          <Skeleton height={22} width={200} />
          <div className="mt-5 grid grid-cols-3 gap-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} height={84} borderRadius="0.75rem" />)}
          </div>
        </div>
        <div className="space-y-4">
          <Skeleton height={26} width={160} />
          <div className="grid gap-6 lg:grid-cols-2">
            {[0, 1, 2, 3].map((i) => <CardSkeleton key={i} />)}
          </div>
        </div>
      </div>
    </SkeletonTheme>
  );
}
