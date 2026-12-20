"use client";
// Error state of the Studio pages (spec 3.3). No stack traces or database text reach the student (spec 7.5).
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/surface";
import { studioUi } from "@/content/studio";

export default function StudioError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <Panel className="mx-auto max-w-lg px-8 py-10 text-center">
      <h1 className="font-display text-xl font-semibold text-navy">{studioUi.error.title}</h1>
      <p className="mt-2 text-sm text-ink" role="alert">{studioUi.error.text}</p>
      <Button variant="primary" onClick={() => retry()} className="mt-6">
        {studioUi.error.retry}
      </Button>
    </Panel>
  );
}
