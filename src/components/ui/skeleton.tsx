"use client";
// Loading placeholders (spec 3.3) from react-loading-skeleton, in the TopTierPrep colors.
// Wrap a skeleton screen in <SkeletonTheme> once; use <Skeleton> for each shape inside it.
// The shapes are still: no moving shine (user rule: no moving animations).
import ReactSkeleton, { SkeletonTheme as ReactSkeletonTheme, type SkeletonProps } from "react-loading-skeleton";
import "react-loading-skeleton/dist/skeleton.css";
import type { ReactNode } from "react";
import { HEADER_BAND } from "@/components/ui/surface";

export function SkeletonTheme({ children }: { children: ReactNode }) {
  return (
    <ReactSkeletonTheme baseColor="var(--skeleton)" highlightColor="var(--page)" borderRadius="0.5rem" enableAnimation={false}>
      {children}
    </ReactSkeletonTheme>
  );
}

export function Skeleton(props: SkeletonProps) {
  return <ReactSkeleton {...props} />;
}

/**
 * The PageHeader band while a page loads: same box, same title row height and the art box reserved, so nothing
 * moves when the page arrives. Page controls (a search bar) go in as children. Use inside <SkeletonTheme>.
 */
export function PageHeaderSkeleton({ children }: { children?: ReactNode }) {
  return (
    <div aria-hidden="true" className={HEADER_BAND}>
      <div className="flex items-center justify-between gap-4">
        <Skeleton height={34} width={220} containerClassName="min-w-0 max-w-[60%] flex-1" />
        <span className="-my-3 -mr-1 block size-20 shrink-0 rounded-full bg-card/60 sm:size-28 lg:size-32" />
      </div>
      {children ? <div className="mt-4">{children}</div> : null}
    </div>
  );
}
