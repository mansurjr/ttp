"use client";
// Error state for Home (spec 3.3): the shared SectionError, so no stack trace or database text reaches the student (spec 7.5).
import { SectionError } from "@/components/ui/section-error";
import { t } from "@/content/en";
import { homeText } from "@/content/home";

export default function DashboardError({ retry }: { error: unknown; retry: () => void }) {
  return <SectionError title={homeText.error.title} text={t.errors.generic} retryLabel={homeText.error.retry} onRetry={retry} />;
}
