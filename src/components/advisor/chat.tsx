"use client";
// AI Advisor chat UI adapted from dsat_front (TutorWelcome, ChatHeader, ChatThread, Composer, NoticeCard):
// centered welcome + composer + starter chips, open editorial AI answers, right-aligned bordered user bubbles,
// live step status, Stop button, and grounded university/task cards drawn from the database.
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { Icon, icons } from "@/components/ui/icons";
import { BUTTON } from "@/components/ui/surface";
import { advisorText as a } from "@/content/advisor";
import { AdvisorAnswer } from "./answer";
import { StepList } from "./steps";
import { readEvents } from "./stream";
import type { AdvisorAnswerView, ChatTurnInput } from "./types";

interface UserTurn { id: number; role: "user"; text: string }
interface AdvisorTurn {
  id: number;
  role: "advisor";
  question: string;
  status: "working" | "done" | "stopped" | "error";
  steps: string[];
  answer: AdvisorAnswerView | null;
  error: string | null;
  example: AdvisorAnswerView | null;
  dismissed: boolean;
}
type Turn = UserTurn | AdvisorTurn;

export interface ChatLimits {
  questionMaxChars: number;
  historyTurns: number;
  historyTurnMaxChars: number;
}

const STARTER_ICONS = [icons.funding, icons.matches, icons.nextMove, icons.calendar];

/** The last few turns before this one, so the advisor can follow the conversation. Only checked text is sent. */
function historyBefore(turns: Turn[], id: number, limits: ChatLimits): ChatTurnInput[] {
  const history: ChatTurnInput[] = [];
  for (const turn of turns) {
    if (turn.id >= id) break;
    if (turn.role === "user") history.push({ role: "user", content: turn.text.slice(0, limits.historyTurnMaxChars) });
    else if (turn.answer?.message && !turn.answer.savedExample) history.push({ role: "assistant", content: turn.answer.message.slice(0, limits.historyTurnMaxChars) });
  }
  const last = history.slice(-limits.historyTurns);
  return last[0]?.role === "assistant" ? last.slice(1) : last;
}

function Composer({
  value,
  onChange,
  onSubmit,
  onStop,
  busy,
  maxChars,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (event: FormEvent) => void;
  onStop: () => void;
  busy: boolean;
  maxChars: number;
}) {
  const canSend = !busy && value.trim().length > 0;
  const remaining = maxChars - value.length;

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (canSend) event.currentTarget.form?.requestSubmit();
    }
  };

  return (
    <form onSubmit={onSubmit}>
      <div className="rounded-[26px] border border-line bg-card p-2 pl-4 shadow-xs transition-colors duration-150 focus-within:border-line-strong">
        <div className="flex items-end gap-2">
          <label htmlFor="advisor-question" className="sr-only">{a.input.label}</label>
          <textarea
            id="advisor-question"
            data-no-focus-ring=""
            value={value}
            onChange={(event) => onChange(event.target.value.slice(0, maxChars))}
            onKeyDown={onKeyDown}
            maxLength={maxChars}
            rows={1}
            placeholder={a.input.placeholder}
            className="max-h-52 min-h-9 flex-1 resize-none bg-transparent py-1.5 text-base leading-6 text-ink outline-none [field-sizing:content] placeholder:text-muted sm:text-[15px]"
          />
          {remaining < 100 ? (
            <span className="shrink-0 self-center text-xs text-muted tabular-nums">{a.input.counter(remaining)}</span>
          ) : null}
          {busy ? (
            <button
              type="button"
              onClick={onStop}
              aria-label={a.input.stop}
              className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-navy text-page hover:opacity-85"
            >
              <svg viewBox="0 0 12 12" width="12" height="12" fill="currentColor" aria-hidden="true">
                <rect width="12" height="12" rx="2.5" />
              </svg>
            </button>
          ) : (
            <button
              type="submit"
              disabled={!canSend}
              aria-label={a.input.send}
              className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-blue text-white disabled:cursor-default disabled:opacity-45"
            >
              <Icon icon={icons.send} size={18} />
            </button>
          )}
        </div>
      </div>
      <p className="mt-2.5 text-center text-xs text-muted">{a.privacy}</p>
    </form>
  );
}

function Welcome({
  firstName,
  disabled,
  onPick,
  children,
}: {
  firstName: string | null;
  disabled: boolean;
  onPick: (question: string) => void;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby="advisor-empty" className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center py-8 sm:py-14">
      <div className="mb-7 text-center animate-fade-in">
        <div className="mb-4 flex flex-col items-center gap-2.5">
          <div className="flex size-16 items-center justify-center rounded-full bg-info-soft">
            {/* eslint-disable-next-line @next/next/no-img-element -- official TopTierPrep mark */}
            <img src="/brand/toptier-mark.svg" alt="" aria-hidden="true" width={44} height={44} className="rounded-full shadow-xs" />
          </div>
          <p className="text-xs font-semibold text-blue">
            {firstName ? a.greeting(firstName) : a.greetingAnon}
          </p>
        </div>
        <h2 id="advisor-empty" className="font-display text-[26px] font-semibold tracking-tight text-navy sm:text-[32px]">
          {a.emptyTitle}
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-muted">{a.emptySub}</p>
      </div>

      {children}

      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {a.suggestions.map((question, index) => (
          <button
            key={question}
            type="button"
            disabled={disabled}
            onClick={() => onPick(question)}
            className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border border-line bg-card px-3.5 py-1.5 text-left text-[13px] font-medium text-ink shadow-2xs hover:bg-surface hover:text-navy disabled:pointer-events-none disabled:opacity-50"
          >
            <Icon icon={STARTER_ICONS[index % STARTER_ICONS.length]} size={15} className="text-muted" />
            {question}
          </button>
        ))}
      </div>
    </section>
  );
}

function NoticeCard({ turn, disabled, onRetry, onDismiss, onAsk }: {
  turn: AdvisorTurn;
  disabled: boolean;
  onRetry: () => void;
  onDismiss: () => void;
  onAsk: (question: string) => void;
}) {
  if (turn.example) {
    return (
      <div className="space-y-4">
        <AdvisorAnswer answer={turn.example} onAsk={onAsk} disabled={disabled} />
        <button type="button" onClick={onRetry} disabled={disabled} className={`${BUTTON.secondary} px-4 py-2`}>
          <Icon icon={icons.refresh} size={15} />
          {a.errors.retry}
        </button>
      </div>
    );
  }
  if (turn.dismissed) return null;
  return (
    <div role="alert" className="flex gap-3 rounded-xl border border-warn/30 bg-warn-soft/75 p-4 text-warn animate-pop-in">
      <Icon icon={icons.warning} size={18} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-sm font-semibold">{a.errors.busyTitle}</p>
        <p className="text-sm leading-relaxed">{turn.error ?? a.errors.busy}</p>
        <div className="flex flex-wrap gap-2 pt-1">
          <button type="button" onClick={onRetry} disabled={disabled} className={BUTTON.primarySmall}>
            <Icon icon={icons.refresh} size={15} />
            {a.errors.retry}
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="inline-flex items-center justify-center rounded-full px-3.5 py-2 text-sm font-medium text-warn hover:bg-warn/10"
          >
            {a.errors.dismiss}
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdvisorChat({ firstName, limits }: { firstName: string | null; limits: ChatLimits }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const nextId = useRef(1);
  const controller = useRef<AbortController | null>(null);
  const activeId = useRef<number | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const working = turns.some((t) => t.role === "advisor" && t.status === "working");

  useEffect(() => () => controller.current?.abort(), []);

  const last = turns[turns.length - 1];
  const progress = last?.role === "advisor" ? `${last.status}-${last.steps.length}` : String(turns.length);
  useEffect(() => {
    if (turns.length) endRef.current?.scrollIntoView({ behavior: "auto", block: "nearest" });
  }, [turns.length, progress]);

  const patch = (id: number, change: (turn: AdvisorTurn) => Partial<AdvisorTurn>) =>
    setTurns((all) => all.map((t) => (t.id === id && t.role === "advisor" ? { ...t, ...change(t) } : t)));

  async function run(id: number, question: string, history: ChatTurnInput[]) {
    const abort = new AbortController();
    controller.current = abort;
    activeId.current = id;
    const timeout = setTimeout(() => abort.abort("timeout"), 35_000);
    let finished = false;
    try {
      const response = await fetch("/api/advisor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, history }),
        signal: abort.signal,
      });
      for await (const event of readEvents(response)) {
        if (event.type === "step") patch(id, (t) => ({ steps: [...t.steps, event.text] }));
        else if (event.type === "answer") {
          finished = true;
          patch(id, () => ({ status: "done", answer: event.answer }));
        } else {
          finished = true;
          patch(id, () => ({ status: "error", error: event.message, example: event.example }));
        }
      }
    } catch {
      if (abort.signal.aborted && abort.signal.reason !== "timeout") return;
    } finally {
      clearTimeout(timeout);
      if (activeId.current === id) activeId.current = null;
    }
    if (!finished) patch(id, () => ({ status: "error", error: a.errors.busy, example: null }));
  }

  function stop() {
    const id = activeId.current;
    controller.current?.abort("user");
    if (id != null) patch(id, () => ({ status: "stopped" }));
    activeId.current = null;
  }

  function newChat() {
    controller.current?.abort("reset");
    activeId.current = null;
    setTurns([]);
    setDraft("");
  }

  function ask(text: string) {
    const question = text.trim().slice(0, limits.questionMaxChars);
    if (!question || working) return;
    const userId = nextId.current++;
    const advisorId = nextId.current++;
    const history = historyBefore(turns, userId, limits);
    setTurns((all) => [
      ...all,
      { id: userId, role: "user", text: question },
      { id: advisorId, role: "advisor", question, status: "working", steps: [], answer: null, error: null, example: null, dismissed: false },
    ]);
    setDraft("");
    void run(advisorId, question, history);
  }

  function retry(turn: AdvisorTurn) {
    if (working) return;
    patch(turn.id, () => ({ status: "working", steps: [], error: null, example: null, dismissed: false }));
    void run(turn.id, turn.question, historyBefore(turns, turn.id - 1, limits));
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    ask(draft);
  };

  const composer = (
    <Composer
      value={draft}
      onChange={setDraft}
      onSubmit={submit}
      onStop={stop}
      busy={working}
      maxChars={limits.questionMaxChars}
    />
  );

  const firstQuestion = turns.find((t): t is UserTurn => t.role === "user")?.text;

  if (turns.length === 0) {
    return (
      <Welcome firstName={firstName} disabled={working} onPick={ask}>
        {composer}
      </Welcome>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-5">
      <header className="flex items-center justify-between gap-3">
        <div className="flex h-9 min-w-0 items-center gap-2 rounded-full border border-line bg-card px-3.5 shadow-2xs">
          {/* eslint-disable-next-line @next/next/no-img-element -- official TopTierPrep mark */}
          <img src="/brand/toptier-mark.svg" alt="" aria-hidden="true" width={18} height={18} className="rounded-[5px]" />
          <span className="truncate text-sm font-medium text-ink">{firstQuestion ?? a.title}</span>
        </div>
        <button
          type="button"
          onClick={newChat}
          className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-card px-3.5 text-sm font-medium text-navy hover:border-blue hover:text-blue"
        >
          <Icon icon={icons.edit} size={14} />
          {a.newChat}
        </button>
      </header>

      <ol aria-label={a.conversation} aria-live="polite" className="flex flex-1 flex-col gap-7 pb-4">
        {turns.map((turn) =>
          turn.role === "user" ? (
            <li key={turn.id} className="ml-auto max-w-[85%] animate-pop-in">
              <span className="sr-only">{a.you}: </span>
              <p className="whitespace-pre-line break-words rounded-[18px] border border-line bg-card px-4 py-2.5 text-[15px] leading-relaxed text-ink shadow-2xs">
                {turn.text}
              </p>
            </li>
          ) : (
            <li key={turn.id} className="min-w-0 space-y-4 animate-pop-in">
              <span className="sr-only">{a.advisor}: </span>
              <StepList steps={turn.steps} working={turn.status === "working"} />
              {turn.status === "done" && turn.answer ? <AdvisorAnswer answer={turn.answer} onAsk={ask} disabled={working} /> : null}
              {turn.status === "stopped" ? (
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                  <span>{a.input.stopped}</span>
                  <button type="button" onClick={() => retry(turn)} disabled={working} className="font-medium text-blue hover:underline">
                    {a.errors.retry}
                  </button>
                </div>
              ) : null}
              {turn.status === "error" ? (
                <NoticeCard
                  turn={turn}
                  disabled={working}
                  onRetry={() => retry(turn)}
                  onDismiss={() => patch(turn.id, () => ({ dismissed: true }))}
                  onAsk={ask}
                />
              ) : null}
            </li>
          ),
        )}
      </ol>

      <div ref={endRef} className="scroll-mb-40" />

      <div className="sticky bottom-0 z-10 bg-page/95 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {composer}
      </div>
    </div>
  );
}
