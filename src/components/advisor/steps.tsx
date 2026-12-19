// Live status indicator adapted from dsat_front TutorThinking: shows the TopTierPrep mark alongside the active step.
// Keeps the app's no-motion rule (no spinning or pulsing animations); previous steps settle cleanly below.
import { Icon, icons } from "@/components/ui/icons";
import { advisorText as a } from "@/content/advisor";

export function StepList({ steps, working }: { steps: string[]; working: boolean }) {
  if (!steps.length) return null;
  const active = working ? steps[steps.length - 1] : null;
  const done = working ? steps.slice(0, -1) : steps;

  return (
    <div className="space-y-2" aria-label={a.steps.title} aria-live="polite">
      {active ? (
        <div role="status" className="flex h-6 w-fit items-center gap-2.5 animate-fade-in">
          {/* eslint-disable-next-line @next/next/no-img-element -- official TopTierPrep mark */}
          <img src="/brand/toptier-mark.svg" alt="" aria-hidden="true" width={18} height={18} className="rounded-[5px]" />
          <span className="text-[13px] font-medium text-navy">{active}</span>
        </div>
      ) : null}
      {done.length ? (
        <ol className="flex flex-wrap gap-x-3 gap-y-1">
          {done.map((step, n) => (
            <li key={`${n}-${step}`} className="inline-flex items-center gap-1.5 text-xs text-muted">
              <span aria-hidden="true" className="flex size-4 shrink-0 items-center justify-center rounded-full bg-ok-soft text-ok">
                <Icon icon={icons.done} size={10} />
              </span>
              {step}
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}
