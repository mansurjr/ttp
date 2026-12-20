"use client";
// Error state for Next Best Move (spec 3.3). No stack traces or database text reach the student (spec 7.5).
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/surface";
import { nm } from "@/content/next-move";

export default function NextMoveError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <Panel className="mx-auto max-w-lg px-8 py-10 text-center">
      <h1 className="font-display text-xl font-semibold text-navy">{nm.errorTitle}</h1>
      <p className="mt-2 text-sm text-muted" role="alert">{nm.errorBody}</p>
      <Button variant="primary" onClick={() => retry()} className="mt-6">
        {nm.retry}
      </Button>
    </Panel>
  );
}
