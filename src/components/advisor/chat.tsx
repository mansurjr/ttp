"use client";
// The advisor chat (spec F9): suggested questions, a live step list while the tools run, then the checked answer
// with cards drawn by the app. If the AI is down, the demo student sees one clearly labelled saved example at once
// (spec 6.7); everyone else is told the advisor is busy.
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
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
  status: "working" | "done" | "error";
  steps: string[];
  answer: AdvisorAnswerView | null;
  error: string | null;
  example: AdvisorAnswerView | null;
}
type Turn = UserTurn | AdvisorTurn;

export interface ChatLimits {
  questionMaxChars: number;
  historyTurns: number;
  historyTurnMaxChars: number;
}

/** The last few turns before this one, so the advisor can follow the conversation. Only checked text is sent. */
function historyBefore(turns: Turn[], id: number, limits: ChatLimits): ChatTurnInput[] {
  const history: ChatTurnInput[] = [];
  for (const turn of turns) {
    if (turn.id >= id) break;
    if (turn.role === "user") history.push({ role: "user", content: turn.text.slice(0, limits.historyTurnMaxChars) });
    else if (turn.answer?.message && !turn.answer.savedExample) history.push({ role: "assistant", content: turn.answer.message.slice(0, limits.historyTurnMaxChars) });
  }
  // Start with a question, so a cut never leaves an answer without its question.
  const last = history.slice(-limits.historyTurns);
  return last[0]?.role === "assistant" ? last.slice(1) : last;
}

export function AdvisorChat({ limits }: { limits: ChatLimits }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const nextId = useRef(1);
  const controller = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const working = turns.some((t) => t.role === "advisor" && t.status === "working");

  useEffect(() => () => controller.current?.abort(), []);
  // Keep the newest step or answer in view. An instant jump, not a smooth scroll (no moving animations).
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
      if (abort.signal.aborted) return; // the student left the page
    }
    if (!finished) patch(id, () => ({ status: "error", error: a.errors.busy, example: null }));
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
      { id: advisorId, role: "advisor", question, status: "working", steps: [], answer: null, error: null, example: null },
    ]);
    setDraft("");
    void run(advisorId, question, history);
  }

  function retry(turn: AdvisorTurn) {
    if (working) return;
    patch(turn.id, () => ({ status: "working", steps: [], error: null, example: null }));
    void run(turn.id, turn.question, historyBefore(turns, turn.id - 1, limits));
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    ask(draft);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      ask(draft);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {turns.length === 0 ? (
        <EmptyState onAsk={ask} />
      ) : (
        <ol aria-label={a.conversation} className="flex flex-col gap-5">
          {turns.map((turn) =>
            turn.role === "user" ? (
              <li key={turn.id} className="ml-auto max-w-[85%] animate-pop-in">
                <span className="sr-only">{a.you}: </span>
                <p className="whitespace-pre-line rounded-2xl rounded-br-md bg-blue px-4 py-3 text-[15px] leading-relaxed text-white">{turn.text}</p>
              </li>
            ) : (
              <li key={turn.id} className="flex gap-3 animate-pop-in">
                <span aria-hidden="true" className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-info-soft text-blue">
                  <Icon icon={icons.advisor} size={18} />
                </span>
                <div className="min-w-0 flex-1 space-y-4 rounded-2xl rounded-tl-md bg-card p-5 ring-1 ring-line/60 shadow-[0_12px_32px_-16px_color-mix(in_oklch,var(--navy)_18%,transparent)]">
                  <span className="sr-only">{a.advisor}: </span>
                  <StepList steps={turn.steps} working={turn.status === "working"} />
                  {turn.status === "done" && turn.answer ? <AdvisorAnswer answer={turn.answer} onAsk={ask} disabled={working} /> : null}
                  {turn.status === "error" ? <BusyBlock turn={turn} disabled={working} onRetry={() => retry(turn)} onAsk={ask} /> : null}
                </div>
              </li>
            ),
          )}
        </ol>
      )}
      {/* scroll-mb: room for the sticky question box, so it never covers the last chips. */}
      <div ref={endRef} className="scroll-mb-28" />

      <form onSubmit={submit} className="sticky bottom-4 z-10">
        <div className="flex items-end gap-2 rounded-3xl bg-card p-2 pl-5 ring-1 ring-line shadow-[0_12px_32px_-12px_color-mix(in_oklch,var(--navy)_28%,transparent)] focus-within:ring-2 focus-within:ring-blue/40">
          <label htmlFor="advisor-question" className="sr-only">{a.input.label}</label>
          <textarea
            id="advisor-question"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            maxLength={limits.questionMaxChars}
            rows={1}
            placeholder={a.input.placeholder}
            className="max-h-40 min-h-11 flex-1 resize-none bg-transparent py-2.5 text-[15px] text-ink outline-none [field-sizing:content] placeholder:text-muted"
          />
          {draft.length > limits.questionMaxChars * 0.8 ? (
            <span className="self-center text-xs text-muted">{a.input.counter(draft.length, limits.questionMaxChars)}</span>
          ) : null}
          <button
            type="submit"
            disabled={working || !draft.trim()}
            aria-label={working ? a.input.sending : a.input.send}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue text-white"
          >
            <Icon icon={working ? icons.working : icons.send} size={18} />
          </button>
        </div>
      </form>
    </div>
  );
}

/** The chat art sits in the page header right above, so the empty state is only the question and the suggestions. */
function EmptyState({ onAsk }: { onAsk: (question: string) => void }) {
  return (
    <section aria-labelledby="advisor-empty" className="flex flex-col items-center gap-6 rounded-2xl bg-card px-6 py-10 text-center ring-1 ring-line/60 shadow-[0_12px_32px_-16px_color-mix(in_oklch,var(--navy)_18%,transparent)]">
      <h2 id="advisor-empty" className="font-display text-2xl font-semibold text-navy">{a.emptyTitle}</h2>
      <div className="grid w-full max-w-2xl gap-3 sm:grid-cols-2">
        {a.suggestions.map((question) => (
          <button
            key={question}
            type="button"
            onClick={() => onAsk(question)}
            className="flex items-center justify-between gap-3 rounded-2xl bg-page px-4 py-3.5 text-left text-sm font-medium text-navy ring-1 ring-transparent hover:ring-blue/40 hover:text-blue"
          >
            {question}
            <Icon icon={icons.next} size={15} className="text-muted" />
          </button>
        ))}
      </div>
    </section>
  );
}

function BusyBlock({ turn, disabled, onRetry, onAsk }: {
  turn: AdvisorTurn;
  disabled: boolean;
  onRetry: () => void;
  onAsk: (question: string) => void;
}) {
  const retryButton = (
    <button type="button" onClick={onRetry} disabled={disabled} className={turn.example ? `${BUTTON.secondary} px-4 py-2` : BUTTON.primarySmall}>
      <Icon icon={icons.refresh} size={15} />
      {a.errors.retry}
    </button>
  );
  // Spec 6.7: the saved example says itself that the advisor is busy and that it is not live, so no second warning.
  if (turn.example) {
    return (
      <div className="space-y-4">
        <AdvisorAnswer answer={turn.example} onAsk={onAsk} disabled={disabled} />
        {retryButton}
      </div>
    );
  }
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn sm:flex-row sm:items-center sm:justify-between">
      <p className="flex gap-2">
        <Icon icon={icons.warning} size={16} className="mt-0.5" />
        <span>{turn.error ?? a.errors.busy}</span>
      </p>
      <div className="shrink-0">{retryButton}</div>
    </div>
  );
}
