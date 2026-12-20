"use client";
// Error state for Matches (spec 3.3): the shared SectionError, so no stack trace or database text reaches the student (spec 7.5).
import { SectionError } from "@/components/ui/section-error";
import { matchesText as m } from "@/content/matches";

export default function MatchesError({ retry }: { error: unknown; retry: () => void }) {
  return <SectionError title={m.error.title} text={m.error.text} retryLabel={m.error.retry} onRetry={retry} />;
}
