"use client";
// Error state for the advisor (spec 3.3). No stack traces or database text reach the student (spec 7.5).
import { BUTTON, Panel } from "@/components/ui/surface";
import { advisorText as a } from "@/content/advisor";

export default function AdvisorError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <Panel className="mx-auto max-w-lg px-8 py-10 text-center">
      <h1 className="font-display text-xl font-semibold text-navy">{a.title}</h1>
      <p className="mt-2 text-sm text-muted" role="alert">{a.errors.busy}</p>
      <button type="button" onClick={() => retry()} className={`${BUTTON.primary} mt-6`}>
        {a.errors.retry}
      </button>
    </Panel>
  );
}
