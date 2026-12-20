"use client";
// Loading and error states for the Explorer and the university page (spec 3.3).
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { t } from "@/content/en";
import { ut } from "@/content/universities";

export function ErrorState({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="mx-auto flex max-w-lg flex-col items-center gap-4 rounded-xl border border-line bg-card p-8 text-center shadow-sm">
      <p className="text-sm text-ink">{t.errors.generic}</p>
      <div className="flex gap-2">
        <Button variant="primary" onClick={() => retry()} className="rounded-lg">
          {ut.states.retry}
        </Button>
        <Link href="/universities" className="rounded-lg border border-line bg-card px-4 py-2.5 text-sm text-ink hover:text-blue">
          {ut.page.back}
        </Link>
      </div>
    </div>
  );
}
