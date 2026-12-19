"use client";
// Loading state for the advisor (spec 3.3): react-loading-skeleton in the shape of the empty chat.
import { PageHeaderSkeleton, Skeleton, SkeletonTheme } from "@/components/ui/skeleton";
import { PANEL } from "@/components/ui/surface";
import { advisorText as a } from "@/content/advisor";

export function AdvisorSkeleton() {
  return (
    <SkeletonTheme>
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6" aria-busy="true">
        <span className="sr-only">{a.title}</span>
        <PageHeaderSkeleton />
        <div className={`${PANEL} flex flex-col items-center gap-6 py-10`}>
          <Skeleton height={28} width={280} />
          <div className="grid w-full max-w-2xl gap-3 sm:grid-cols-2">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} height={50} borderRadius="1rem" />)}
          </div>
        </div>
        <Skeleton height={60} borderRadius={9999} />
      </div>
    </SkeletonTheme>
  );
}
