"use client";
// Loading state for the university page (spec 3.3): react-loading-skeleton in the same shape as the page.
import { Skeleton, SkeletonTheme } from "@/components/ui/skeleton";
import { PANEL } from "@/components/ui/surface";
import { ut } from "@/content/universities";

function SectionSkeleton({ tiles }: { tiles: number }) {
  return (
    <div className={PANEL}>
      <Skeleton height={24} width={180} />
      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {Array.from({ length: tiles }, (_, i) => <Skeleton key={i} height={72} borderRadius="0.75rem" />)}
      </div>
    </div>
  );
}

export function UniversityPageSkeleton() {
  return (
    <SkeletonTheme>
      <div className="flex flex-col gap-8" aria-busy="true">
        <span className="sr-only">{ut.states.loading}</span>
        <Skeleton height={16} width={130} />
        <div className="flex flex-col gap-4">
          <Skeleton height={14} width={220} />
          <Skeleton height={40} width="70%" />
          <Skeleton height={16} width={200} />
          <div className="flex flex-wrap gap-2">
            {[150, 90, 90, 170, 70, 80, 90, 130, 80].map((w, i) => <Skeleton key={i} height={36} width={w} borderRadius={9999} />)}
          </div>
        </div>
        <div className={`${PANEL} grid gap-8 lg:grid-cols-[17rem_1fr]`}>
          <div>
            <Skeleton height={48} width={140} />
            <Skeleton height={14} width={100} className="mt-3" />
            <Skeleton height={14} width="90%" className="mt-5" />
          </div>
          <div>
            <Skeleton height={24} width={140} />
            <div className="mt-5 grid gap-3 md:grid-cols-3">
              {[0, 1, 2].map((i) => <Skeleton key={i} height={92} borderRadius="0.75rem" />)}
            </div>
          </div>
        </div>
        <SectionSkeleton tiles={3} />
        <SectionSkeleton tiles={4} />
      </div>
    </SkeletonTheme>
  );
}
