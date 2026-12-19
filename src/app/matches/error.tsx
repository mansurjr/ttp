"use client";
// Error state for Matches (spec 3.3). No stack traces or database text reach the student (spec 7.5).
import { Card } from "@/components/ui/ui";
import { matchesText as m } from "@/content/matches";

export default function MatchesError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <Card className="mx-auto max-w-lg text-center">
      <h1 className="text-lg font-semibold text-navy">{m.error.title}</h1>
      <p className="mt-2 text-sm text-muted" role="alert">{m.error.text}</p>
      <button
        type="button"
        onClick={() => retry()}
        className="mt-4 inline-flex items-center justify-center rounded-lg bg-blue px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
      >
        {m.error.retry}
      </button>
    </Card>
  );
}
