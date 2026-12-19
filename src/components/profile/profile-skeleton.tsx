"use client";
// Loading states for My Profile (spec 3.3): react-loading-skeleton in the shape of the facts and the report.
import { PageHeaderSkeleton, Skeleton, SkeletonTheme } from "@/components/ui/skeleton";
import { PANEL, TILE } from "@/components/ui/surface";
import { profileText as p } from "@/content/profile";

function Tile({ lines = 1 }: { lines?: number }) {
  return (
    <div className={TILE}>
      <Skeleton height={20} width="60%" />
      <Skeleton count={lines} height={12} width="40%" className="mt-2" />
    </div>
  );
}

/** The AI report while it is written: five blocks and the missing information. */
export function ReportSkeleton() {
  return (
    <SkeletonTheme>
      <div className={`${PANEL} flex flex-col gap-6`} aria-busy="true">
        <span className="sr-only">{p.report.refreshing}</span>
        <div className="flex items-center justify-between gap-3">
          <Skeleton height={26} width={220} />
          <Skeleton height={40} width={120} borderRadius={9999} />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className={`${TILE} lg:col-span-2`}>
            <Skeleton height={14} width={200} />
            <Skeleton count={2} height={14} className="mt-3" />
          </div>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={TILE}>
              <Skeleton height={14} width={140} />
              <Skeleton count={3} height={14} className="mt-3" />
              <Skeleton height={20} width={130} borderRadius={9999} className="mt-2" />
            </div>
          ))}
          <div className={`${TILE} lg:col-span-2`}>
            <Skeleton height={14} width={160} />
            <Skeleton height={28} width={180} borderRadius={9999} className="mt-3" />
          </div>
        </div>
      </div>
    </SkeletonTheme>
  );
}

export function ProfileSkeleton() {
  return (
    <SkeletonTheme>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8" aria-busy="true">
        <span className="sr-only">{p.title}</span>
        <PageHeaderSkeleton />
        <div className={`${PANEL} flex flex-col gap-6`}>
          <div className="flex items-center justify-between gap-3">
            <Skeleton height={24} width={140} />
            <Skeleton height={36} width={140} borderRadius={9999} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((i) => <Tile key={i} />)}
          </div>
        </div>
      </div>
      <div className="mx-auto mt-8 w-full max-w-5xl">
        <ReportSkeleton />
      </div>
    </SkeletonTheme>
  );
}
