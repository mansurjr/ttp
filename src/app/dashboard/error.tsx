"use client";
// Error state for Home (spec 3.3). No stack traces or database text reach the student (spec 7.5).
import { Card } from "@/components/ui/ui";
import { t } from "@/content/en";
import { homeText } from "@/content/home";

export default function DashboardError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <Card className="mx-auto max-w-lg text-center">
      <h1 className="text-lg font-semibold text-navy">{homeText.error.title}</h1>
      <p className="mt-2 text-sm text-muted" role="alert">{t.errors.generic}</p>
      <button
        type="button"
        onClick={() => retry()}
        className="mt-4 inline-flex items-center justify-center rounded-lg bg-blue px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
      >
        {homeText.error.retry}
      </button>
    </Card>
  );
}
