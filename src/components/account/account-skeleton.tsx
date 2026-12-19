"use client";
// Loading state for the Account page (spec 3.3): the same four panels, without content. The title shows at once.
import { Skeleton, SkeletonTheme } from "@/components/ui/skeleton";
import { PANEL } from "@/components/ui/surface";

export function AccountSkeleton() {
  return (
    <SkeletonTheme>
      <div className="flex flex-col gap-6">
        {[88, 120, 200, 96].map((height, index) => (
          <div key={index} className={`${PANEL} flex flex-col gap-4`}>
            <Skeleton width={160} height={24} />
            <Skeleton height={height} />
          </div>
        ))}
      </div>
    </SkeletonTheme>
  );
}
