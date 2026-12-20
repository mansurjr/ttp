"use client";
// Error state for My Profile (spec 3.3): the shared SectionError, so no stack trace or database text reaches the student (spec 7.5).
import { SectionError } from "@/components/ui/section-error";
import { profileText as p } from "@/content/profile";

export default function ProfileError({ retry }: { error: unknown; retry: () => void }) {
  return <SectionError title={p.error.title} text={p.error.text} retryLabel={p.error.retry} onRetry={retry} />;
}
