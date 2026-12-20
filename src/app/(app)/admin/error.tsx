"use client";
// Error state for the admin panel (spec 3.3): the shared SectionError, so no stack trace or database text reaches the student (spec 7.5).
import { SectionError } from "@/components/ui/section-error";
import { adminText } from "@/content/admin";
import { t } from "@/content/en";

export default function AdminError({ retry }: { error: unknown; retry: () => void }) {
  return <SectionError title={adminText.error.title} text={t.errors.generic} retryLabel={adminText.error.retry} onRetry={retry} />;
}
