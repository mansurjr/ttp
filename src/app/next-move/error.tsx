"use client";
// Error state for Next Best Move (spec 3.3). No stack traces or database text reach the student (spec 7.5).
import { Card } from "@/components/ui/ui";
import { nm } from "@/content/next-move";

export default function NextMoveError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <Card className="mx-auto max-w-lg text-center">
      <h1 className="text-lg font-semibold text-navy">{nm.errorTitle}</h1>
      <p className="mt-2 text-sm text-muted" role="alert">{nm.errorBody}</p>
      <button
        type="button"
        onClick={() => retry()}
        className="mt-4 inline-flex items-center justify-center rounded-lg bg-blue px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
      >
        {nm.retry}
      </button>
    </Card>
  );
}
