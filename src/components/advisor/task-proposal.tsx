"use client";
// A task the advisor suggested (spec F9 "Ask before changing"). Nothing is saved until the student presses Add;
// "No thanks" only hides it. The date was counted back from the real deadline by code (spec F10).
import { useState, useTransition } from "react";
import { addSuggestedTask } from "@/app/(app)/advisor/actions";
import { Icon, icons } from "@/components/ui/icons";
import { BUTTON } from "@/components/ui/surface";
import { Badge } from "@/components/ui/ui";
import { advisorText as a } from "@/content/advisor";
import { date } from "@/lib/format";
import type { AdvisorTaskView } from "./types";

type State = "open" | "added" | "dismissed" | "error";

export function TaskProposal({ task }: { task: AdvisorTaskView }) {
  const [state, setState] = useState<State>("open");
  const [pending, startTransition] = useTransition();

  const add = () =>
    startTransition(async () => {
      const result = await addSuggestedTask({
        title: task.title,
        description: task.description,
        universityId: task.universityId,
        dueDate: task.dueDate,
      }).catch(() => ({ ok: false }));
      setState(result.ok ? "added" : "error");
    });

  if (state === "dismissed") {
    return (
      <li className="flex items-center gap-2 rounded-xl bg-page px-4 py-3 text-sm text-muted animate-pop-in">
        <Icon icon={icons.close} size={14} />
        <span className="line-through">{task.title}</span>
        <span className="sr-only">{a.task.dismissed}</span>
      </li>
    );
  }

  return (
    <li className="flex flex-col gap-3 rounded-xl bg-page p-4 animate-pop-in sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <p className="text-sm font-semibold text-navy">{task.title}</p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-muted">
          <span className="inline-flex items-center gap-1">
            <Icon icon={icons.calendar} size={13} />
            {task.dueDate ? `${a.task.due} ${date(task.dueDate)}` : a.task.noDate}
          </span>
          {task.urgent ? <Badge tone="bad">{a.task.urgent}</Badge> : null}
        </p>
        {task.description ? <p className="text-sm text-ink">{task.description}</p> : null}
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {state === "added" ? (
          <span role="status" className="inline-flex items-center gap-1.5 text-sm font-medium text-ok">
            <Icon icon={icons.verified} size={16} />
            {a.task.added}
          </span>
        ) : (
          <>
            <button type="button" onClick={add} disabled={pending} aria-busy={pending} className={BUTTON.primarySmall}>
              <Icon icon={icons.addTask} size={15} />
              {pending ? a.task.adding : a.task.add}
            </button>
            <button type="button" onClick={() => setState("dismissed")} disabled={pending} className={`${BUTTON.secondary} px-4 py-2`}>
              {a.task.noThanks}
            </button>
          </>
        )}
        {state === "error" ? <p role="alert" className="w-full text-xs font-medium text-bad">{a.task.error}</p> : null}
      </div>
    </li>
  );
}
