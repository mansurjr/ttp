"use client";
// Loading state of the Application Check (spec 3.3): still shapes in the form of the header, the counts and the
// panels, so nothing moves when the page arrives (no moving shine, user rule).
import { PageHeaderSkeleton, Skeleton, SkeletonTheme } from "@/components/ui/skeleton";
import { PANEL } from "@/components/ui/surface";
import { applicationCheckText as a } from "@/content/application-check";

export function ApplicationCheckSkeleton() {
  return (
    <SkeletonTheme>
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6" aria-busy="true">
        <span className="sr-only">{a.loading}</span>
        <Skeleton height={20} width={130} />
        <PageHeaderSkeleton>
          <Skeleton count={2} height={16} />
        </PageHeaderSkeleton>
        <div aria-hidden="true" className="grid grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-2xl bg-card p-4 ring-1 ring-line/60">
              <Skeleton height={30} width={40} />
              <Skeleton height={14} width="70%" className="mt-2" />
            </div>
          ))}
        </div>
        {[4, 3, 2].map((rows, i) => (
          <div key={i} aria-hidden="true" className={`${PANEL} flex flex-col gap-4`}>
            <Skeleton height={24} width={200} />
            {Array.from({ length: rows }, (_, r) => (
              <div key={r} className="flex flex-col gap-2 sm:flex-row sm:gap-4">
                <Skeleton height={28} width={120} borderRadius={9999} />
                <Skeleton height={18} containerClassName="flex-1" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </SkeletonTheme>
  );
}
