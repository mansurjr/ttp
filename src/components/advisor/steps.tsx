// The live step list (spec F9 "Show its work"): each tool the advisor runs appears as a line, so the student
// sees an agent at work, not a waiting spinner. The last line spins while the advisor is still working.
import { Icon, icons } from "@/components/ui/icons";
import { advisorText as a } from "@/content/advisor";

export function StepList({ steps, working }: { steps: string[]; working: boolean }) {
  if (!steps.length) return null;
  return (
    <ol aria-label={a.steps.title} aria-live="polite" className="space-y-1.5">
      {steps.map((step, n) => {
        const current = working && n === steps.length - 1;
        return (
          <li key={`${n}-${step}`} className={`flex items-center gap-2 text-sm animate-pop-in ${current ? "text-navy" : "text-muted"}`}>
            <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${current ? "bg-info-soft text-blue" : "bg-ok-soft text-ok"}`}>
              <Icon icon={current ? icons.working : icons.done} size={12} className={current ? "animate-spin" : ""} />
            </span>
            {step}
          </li>
        );
      })}
    </ol>
  );
}
