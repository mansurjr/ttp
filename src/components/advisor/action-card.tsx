"use client";
// One change the advisor proposes (task, profile or saved list). The AI only proposes: nothing is saved until the
// student taps Apply, and the server checks the change again before it writes. No spinner, no moving animation.
import Link from "next/link";
import { useState, useTransition } from "react";
import { applyAdvisorActionFromChat } from "@/app/(app)/advisor/apply-action";
import { Button } from "@/components/ui/button";
import { Icon, icons } from "@/components/ui/icons";
import { actionReasonText, advisorActionsText as t } from "@/content/advisor-actions";
import { date } from "@/lib/format";
import type { AdvisorAction, TaskPriority, TaskStatus } from "@/logic/advisor-actions";

export type ActionCardState =
  | { status: "idle" }
  | { status: "applying" }
  | { status: "applied" }
  | { status: "skipped" }
  | { status: "failed"; reason: string };

type TaskUpdate = Extract<AdvisorAction, { kind: "task_update" }>;
type Change = { label: string; from: string; to: string };

/** Sends one action to the server; a thrown network error becomes a plain "error" reason. */
export async function applyOne(action: AdvisorAction): Promise<ActionCardState> {
  const result = await applyAdvisorActionFromChat(action).catch(() => ({ ok: false as const, reason: "error" }));
  return result.ok ? { status: "applied" } : { status: "failed", reason: result.reason };
}

const dueText = (iso: string | null | undefined) => (iso ? date(iso) : t.noDate);
const priorityText = (p: TaskPriority | null | undefined) => (p ? t.priority[p] : t.none);
const statusText = (s: TaskStatus) => t.status[s];

function heading(action: AdvisorAction): string {
  if (action.kind === "task_update") {
    const only = Object.keys(action.set).length === 1 ? action.set.status : undefined;
    if (only === "done") return t.kind.task_complete;
    if (only === "not_started") return t.kind.task_reopen;
    return t.kind.task_update;
  }
  if (action.kind === "profile_update") return t.kind.profile_update;
  return t.kind[action.kind];
}

function subject(action: AdvisorAction): string | null {
  if (action.kind === "task_update" || action.kind === "task_delete") return action.title;
  if (action.kind === "list_add") return t.listChange.add(action.name);
  if (action.kind === "list_remove") return t.listChange.remove(action.name);
  return null;
}

function taskChanges({ set, before }: TaskUpdate): Change[] {
  const rows: Change[] = [];
  if (set.title !== undefined) rows.push({ label: t.taskField.title, from: before.title, to: set.title });
  if (set.dueDate !== undefined) rows.push({ label: t.taskField.dueDate, from: dueText(before.dueDate), to: dueText(set.dueDate) });
  if (set.priority !== undefined) rows.push({ label: t.taskField.priority, from: priorityText(before.priority), to: priorityText(set.priority) });
  if (set.status !== undefined) rows.push({ label: t.taskField.status, from: statusText(before.status), to: statusText(set.status) });
  return rows;
}

function changes(action: AdvisorAction): Change[] {
  if (action.kind === "task_update") return taskChanges(action);
  if (action.kind === "profile_update") {
    return [{ label: t.profileField[action.field], from: action.fromLabel ?? t.none, to: action.toLabel }];
  }
  return [];
}

function effectLines(action: AdvisorAction): string[] {
  if (action.kind !== "profile_update") return [];
  const { opened, closed, matchesBefore, matchesAfter } = action.effect;
  const names = (list: { name: string }[]) => list.map((u) => u.name).join(", ");
  const lines: string[] = [];
  if (opened.length) lines.push(t.effect.opened(opened.length, names(opened)));
  if (closed.length) lines.push(t.effect.closed(closed.length, names(closed)));
  lines.push(matchesBefore === matchesAfter && !opened.length && !closed.length ? t.effect.same : t.effect.count(matchesBefore, matchesAfter));
  return lines;
}

function doneLink(action: AdvisorAction): { href: string; label: string } {
  if (action.kind === "task_update" || action.kind === "task_delete") return { href: "/roadmap", label: t.view.roadmap };
  if (action.kind === "profile_update") {
    // Show the matches when the change moved any; otherwise the profile, where the new value now sits.
    const moved = action.effect.opened.length + action.effect.closed.length > 0;
    return moved ? { href: "/matches", label: t.view.matches } : { href: "/profile", label: t.view.profile };
  }
  return { href: "/matches", label: t.view.matches };
}

/** The card itself, driven from outside (ActionList uses this so "Apply all" can update every card). */
export function ActionCardView({ action, state, onApply, onSkip }: {
  action: AdvisorAction;
  state: ActionCardState;
  onApply: () => void;
  onSkip: () => void;
}) {
  const title = heading(action);
  const what = subject(action);

  if (state.status === "skipped") {
    return (
      <li className="flex min-h-11 items-center gap-2 rounded-xl bg-page px-4 py-3 text-sm text-muted">
        <Icon icon={icons.close} size={14} />
        <span className="line-through">{what ?? title}</span>
        <span className="sr-only">{t.skipped}</span>
      </li>
    );
  }

  const applying = state.status === "applying";
  const link = doneLink(action);
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-line bg-card p-4">
      <div className="min-w-0 space-y-1.5">
        <p className="text-sm font-semibold text-navy">{title}</p>
        {what ? <p className="text-sm text-ink">{what}</p> : null}
        {changes(action).map((c) => (
          <p key={c.label} className="flex flex-wrap items-center gap-x-1.5 text-sm text-ink">
            <span className="text-muted">{c.label}:</span>
            <span className="text-muted line-through">{c.from}</span>
            <Icon icon={icons.next} size={14} />
            <span className="sr-only">{t.arrow}</span>
            <span className="font-medium">{c.to}</span>
          </p>
        ))}
        {effectLines(action).map((line) => (
          <p key={line} className="rounded-lg bg-info-soft px-3 py-2 text-sm text-ink">{line}</p>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {state.status === "applied" ? (
          <div role="status" className="flex flex-wrap items-center gap-3 text-sm">
            <span className="inline-flex items-center gap-1.5 font-medium text-ok">
              <Icon icon={icons.verified} size={16} />
              {t.done}
            </span>
            <Link href={link.href} className="inline-flex min-h-11 items-center font-medium text-blue hover:underline">
              {link.label}
            </Link>
          </div>
        ) : (
          <>
            <Button variant="primary" onClick={onApply} disabled={applying} aria-busy={applying}>
              {applying ? t.applying : state.status === "failed" ? t.tryAgain : t.apply}
            </Button>
            <Button variant="secondary" onClick={onSkip} disabled={applying}>
              {t.skip}
            </Button>
          </>
        )}
        {state.status === "failed" ? (
          <p role="alert" className="w-full text-sm font-medium text-bad">{actionReasonText(state.reason)}</p>
        ) : null}
      </div>
    </li>
  );
}

/** A self-contained card: keeps its own state and calls the server action on Apply. Render inside a <ul>. */
export function ActionCard({ action }: { action: AdvisorAction }) {
  const [state, setState] = useState<ActionCardState>({ status: "idle" });
  const [, startTransition] = useTransition();

  const apply = () => {
    setState({ status: "applying" });
    startTransition(async () => {
      const next = await applyOne(action);
      setState(next);
    });
  };

  return <ActionCardView action={action} state={state} onApply={apply} onSkip={() => setState({ status: "skipped" })} />;
}
