"use client";
// Error state for Next Best Move (spec 3.3): the shared SectionError, so no stack trace or database text reaches the student (spec 7.5).
import { SectionError } from "@/components/ui/section-error";
import { nm } from "@/content/next-move";

export default function NextMoveError({ retry }: { error: unknown; retry: () => void }) {
  return <SectionError title={nm.errorTitle} text={nm.errorBody} retryLabel={nm.retry} onRetry={retry} />;
}
