"use client";
// Error state for the Studio (spec 3.3): the shared SectionError, so no stack trace or database text reaches the student (spec 7.5).
import { SectionError } from "@/components/ui/section-error";
import { studioUi } from "@/content/studio";

export default function StudioError({ retry }: { error: unknown; retry: () => void }) {
  return <SectionError title={studioUi.error.title} text={studioUi.error.text} retryLabel={studioUi.error.retry} onRetry={retry} />;
}
