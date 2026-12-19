"use client";
// Loading state for Next Best Move (spec 3.3): react-loading-skeleton in the same shape as the page.
import { PageHeaderSkeleton, Skeleton, SkeletonTheme } from "@/components/ui/skeleton";
import { PANEL, TILE } from "@/components/ui/surface";
import { nm } from "@/content/next-move";

function PathSkeleton({ tall = false }: { tall?: boolean }) {
  return (
    <div className={`${PANEL} flex flex-col gap-5`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {tall ? <Skeleton height={24} width={170} borderRadius={9999} className="mb-2" /> : null}
          <Skeleton height={22} width="65%" />
        </div>
        {tall ? <span aria-hidden="true" className="-my-2 block size-18 shrink-0 rounded-full bg-page" /> : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Skeleton height={76} borderRadius="0.75rem" />
        <Skeleton height={76} borderRadius="0.75rem" />
      </div>
      {tall ? (
        <div className={TILE}>
          <Skeleton height={16} width="55%" />
          <Skeleton count={4} height={14} className="mt-3" />
        </div>
      ) : (
        <Skeleton height={14} width="80%" />
      )}
      {tall ? <Skeleton height={42} width={180} borderRadius={9999} /> : null}
    </div>
  );
}

export function NextMoveSkeleton() {
  return (
    <SkeletonTheme>
      <div className="space-y-10" aria-busy="true">
        <span className="sr-only">{nm.loading}</span>
        <PageHeaderSkeleton />
        <div className={PANEL}>
          <Skeleton height={22} width={200} />
          <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 lg:grid-cols-5">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i}>
                <Skeleton height={30} width="60%" />
                <Skeleton height={12} width="45%" className="mt-2" />
              </div>
            ))}
          </div>
          <Skeleton height={14} width={220} className="mt-8" />
          <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} height={84} borderRadius="0.75rem" />)}
          </div>
        </div>
        <PathSkeleton tall />
        <div className="space-y-4">
          <Skeleton height={26} width={120} />
          <div className="grid gap-6 lg:grid-cols-2">
            <PathSkeleton />
            <PathSkeleton />
          </div>
        </div>
      </div>
    </SkeletonTheme>
  );
}
