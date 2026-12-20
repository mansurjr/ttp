"use client";
// The changes from one advisor answer, as Apply / Skip cards. "Apply all" applies the open ones one by one,
// in order, so two changes to the same task never race on the server.
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { advisorActionsText as t } from "@/content/advisor-actions";
import type { AdvisorAction } from "@/logic/advisor-actions";
import { ActionCardView, applyOne, type ActionCardState } from "./action-card";

const IDLE: ActionCardState = { status: "idle" };

/** The same proposal twice in one answer shows once (the key is deterministic). */
function uniqueByKey(actions: readonly AdvisorAction[]): AdvisorAction[] {
  const seen = new Set<string>();
  return actions.filter((a) => {
    if (seen.has(a.key)) return false;
    seen.add(a.key);
    return true;
  });
}

export function ActionList({ actions }: { actions: readonly AdvisorAction[] }) {
  const items = uniqueByKey(actions);
  const [states, setStates] = useState<Record<string, ActionCardState>>({});
  const [busyAll, startAll] = useTransition();
  const [, startOne] = useTransition();

  const stateOf = (key: string) => states[key] ?? IDLE;
  const set = (key: string, state: ActionCardState) => setStates((prev) => ({ ...prev, [key]: state }));
  const openOnes = items.filter((a) => {
    const s = stateOf(a.key).status;
    return s === "idle" || s === "failed";
  });
  const anyApplying = items.some((a) => stateOf(a.key).status === "applying");

  const applyCard = (action: AdvisorAction) => {
    set(action.key, { status: "applying" });
    startOne(async () => {
      const next = await applyOne(action);
      set(action.key, next);
    });
  };

  const applyAll = () =>
    startAll(async () => {
      for (const action of openOnes) {
        set(action.key, { status: "applying" });
        const next = await applyOne(action);
        set(action.key, next);
      }
    });

  if (items.length === 0) return null;
  return (
    <section aria-label={t.listLabel} className="space-y-3">
      <ul className="space-y-3">
        {items.map((action) => (
          <ActionCardView
            key={action.key}
            action={action}
            state={stateOf(action.key)}
            onApply={() => applyCard(action)}
            onSkip={() => set(action.key, { status: "skipped" })}
          />
        ))}
      </ul>
      {items.length > 1 && openOnes.length > 1 ? (
        <Button variant="primary" onClick={applyAll} disabled={busyAll || anyApplying} aria-busy={busyAll}>
          {busyAll ? t.applyingAll : t.applyAll}
        </Button>
      ) : null}
    </section>
  );
}
