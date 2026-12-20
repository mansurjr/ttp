"use client";
// The live counter bar (spec 2.6 Part 1): words or characters against the real limit. Over the limit it says so in
// words and with a warning icon, not only with color (WCAG 1.4.1). Screen readers hear only the change across
// the limit, not every keystroke.
import { useState } from "react";
import { Icon, icons } from "@/components/ui/icons";
import { studioUi } from "@/content/studio";
import type { CounterState } from "@/logic/studio-counter";

const c = studioUi.counter;

export function CounterBar({ id, state }: { id: string; state: CounterState }) {
  const over = state.over > 0;
  const [said, setSaid] = useState("");
  // Remembered from the last render, so the message changes only when the count crosses the limit.
  const [wasOver, setWasOver] = useState(over);
  if (wasOver !== over) {
    setWasOver(over);
    setSaid(over ? c.nowOver : c.nowInside);
  }

  const main = state.limit == null ? c.noLimit(state.count, state.unit) : c.of(state.count, state.limit, state.unit);
  return (
    <div className="rounded-2xl bg-card px-4 py-3 shadow-sm ring-1 ring-line">
      <div id={id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
        <p className="font-semibold text-navy">
          <span className="sr-only">{`${c.label}: `}</span>
          {main}
        </p>
        {state.limit != null ? (
          over ? (
            <p className="inline-flex items-center gap-1.5 font-semibold text-bad">
              <Icon icon={icons.warning} size={16} />
              {c.over(state.over, state.unit)}
            </p>
          ) : (
            <p className="text-muted">{c.inside}</p>
          )
        ) : null}
      </div>
      {state.share != null ? (
        <div aria-hidden="true" className="mt-2 h-2 overflow-hidden rounded-full bg-page ring-1 ring-line">
          <div className={`h-full rounded-full ${over ? "bg-bad" : "bg-blue"}`} style={{ width: `${Math.round(state.share * 100)}%` }} />
        </div>
      ) : null}
      {state.answers ? (
        <ul className="mt-2 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
          {state.answers.map((a, i) => (
            <li key={i} className={a.short ? "font-medium text-warn" : "text-muted"}>
              {c.answer(i + 1, a.count, a.minimum)}
            </li>
          ))}
        </ul>
      ) : null}
      <p className="sr-only" aria-live="polite">{said}</p>
    </div>
  );
}
