"use client";
// Error state for the advisor (spec 3.3): the shared SectionError, so no stack trace or database text reaches the student (spec 7.5).
import { SectionError } from "@/components/ui/section-error";
import { advisorText as a } from "@/content/advisor";

export default function AdvisorError({ retry }: { error: unknown; retry: () => void }) {
  return <SectionError title={a.title} text={a.errors.busy} retryLabel={a.errors.retry} onRetry={retry} />;
}
