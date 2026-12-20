"use client";
// Error state for Account (spec 3.3): the shared SectionError, so no stack trace or database text reaches the student (spec 7.5).
import { SectionError } from "@/components/ui/section-error";
import { accountText } from "@/content/account";

export default function AccountError({ retry }: { error: unknown; retry: () => void }) {
  return <SectionError title={accountText.error.title} text={accountText.errors.generic} retryLabel={accountText.error.retry} onRetry={retry} />;
}
