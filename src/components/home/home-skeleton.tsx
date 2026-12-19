"use client";
// Loading state for Home (spec 3.3): a skeleton in the same shape as the page.
import Skeleton, { SkeletonTheme } from "react-loading-skeleton";
import "react-loading-skeleton/dist/skeleton.css";

// Soft greys close to the page background, so the skeleton stays calm.
const BASE = "#eef2f7";
const HIGHLIGHT = "#f7f9fc";

export function HomeSkeleton() {
  return (
    <SkeletonTheme baseColor={BASE} highlightColor={HIGHLIGHT} borderRadius={12}>
      <div aria-hidden="true" className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="rounded-3xl border border-line/70 bg-card px-6 py-8 shadow-sm sm:px-10 sm:py-10 lg:col-start-1 lg:row-start-1">
          <Skeleton height={40} width="60%" containerClassName="block" />
          <div className="mt-6 flex flex-wrap gap-4">
            <Skeleton height={44} width={150} borderRadius={999} />
            <Skeleton height={44} width={140} borderRadius={999} />
          </div>
        </div>

        <div className="lg:col-start-1 lg:row-start-2">
          <Skeleton height={26} width={120} containerClassName="block" />
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} height={240} borderRadius={24} containerClassName="block" />)}
          </div>
        </div>

        <div className="rounded-3xl border border-line bg-card p-6 shadow-sm lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:self-start">
          <div className="flex items-center justify-between">
            <Skeleton height={24} width={140} />
            <Skeleton height={18} width={36} />
          </div>
          <Skeleton height={6} borderRadius={999} containerClassName="mt-3 block" />
          <div className="mt-4 space-y-5">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton circle height={24} width={24} />
                <Skeleton height={14} containerClassName="flex-1" />
                <Skeleton height={26} width={56} borderRadius={999} />
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-start-1 lg:row-start-3">
          <Skeleton height={26} width={130} containerClassName="block" />
          <div className="mt-4 divide-y divide-line rounded-3xl border border-line bg-card shadow-sm">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4 sm:px-6">
                <Skeleton height={56} width={56} borderRadius={16} />
                <div className="min-w-0 flex-1">
                  <Skeleton height={16} width="55%" containerClassName="block" />
                  <Skeleton height={14} width="40%" containerClassName="mt-2 block" />
                </div>
                <Skeleton height={16} width={80} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </SkeletonTheme>
  );
}
