"use client";
// Loading placeholders (spec 3.3) from react-loading-skeleton, in the TopTierPrep colors.
// Wrap a skeleton screen in <SkeletonTheme> once; use <Skeleton> for each shape inside it.
import ReactSkeleton, { SkeletonTheme as ReactSkeletonTheme, type SkeletonProps } from "react-loading-skeleton";
import "react-loading-skeleton/dist/skeleton.css";
import type { ReactNode } from "react";

export function SkeletonTheme({ children }: { children: ReactNode }) {
  return (
    <ReactSkeletonTheme baseColor="var(--skeleton)" highlightColor="var(--page)" borderRadius="0.5rem" duration={1.4}>
      {children}
    </ReactSkeletonTheme>
  );
}

export function Skeleton(props: SkeletonProps) {
  return <ReactSkeleton {...props} />;
}
