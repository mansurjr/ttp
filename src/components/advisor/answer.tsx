// One advisor answer: the checked text, the cards drawn from our data, warnings, tasks to approve and
// follow-up questions (spec F9, 6.5). AI text is shown as plain text, never as HTML (spec 7.5).
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon, icons } from "@/components/ui/icons";
import { Badge } from "@/components/ui/ui";
import { advisorText as a } from "@/content/advisor";
import { answerTimeline, WORD_MS } from "./reveal";
import { TaskProposal } from "./task-proposal";
import type { AdvisorAnswerView } from "./types";
import { AdvisorUniversityCard } from "./university-card";

type Block = { kind: "text"; text: string } | { kind: "list"; items: string[] };

/** Lines that start with "- " become a list; other lines stay paragraphs. */
function blocks(message: string): Block[] {
  const out: Block[] = [];
  for (const raw of message.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const item = /^[-*•]\s+(.*)$/.exec(line)?.[1];
    const last = out[out.length - 1];
    if (item != null) {
      if (last?.kind === "list") last.items.push(item);
      else out.push({ kind: "list", items: [item] });
    } else {
      out.push({ kind: "text", text: line });
    }
  }
  return out;
}

export function MessageText({ message }: { message: string }) {
  return (
    <div className="space-y-3 text-[15px] leading-7 text-ink [overflow-wrap:anywhere]">
      {blocks(message).map((block, n) =>
        block.kind === "text" ? (
          <p key={n}>{block.text}</p>
        ) : (
          <ul key={n} className="space-y-1.5">
            {block.items.map((item, m) => (
              <li key={m} className="flex gap-2.5">
                <span aria-hidden="true" className="mt-3 h-1.5 w-1.5 shrink-0 rounded-full bg-blue" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        ),
      )}
    </div>
  );
}

// The complete answer stays in chat history, even when the next question interrupts the reveal.
function useVisibleAnswer(answer: AdvisorAnswerView, reveal: boolean) {
  const timeline = useMemo(() => reveal ? answerTimeline(answer) : null, [answer, reveal]);
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!timeline?.duration) return;
    const start = performance.now();
    const timer = window.setInterval(() => {
      const ms = performance.now() - start;
      setElapsed(ms);
      if (ms >= timeline.duration) window.clearInterval(timer);
    }, WORD_MS);
    return () => window.clearInterval(timer);
  }, [timeline]);
  return timeline ? timeline.at(elapsed) : answer;
}

export function AdvisorAnswer({
  answer: fullAnswer,
  reveal = false,
  onAsk,
  disabled,
  showFollowUps = true,
  conversationId = null,
  messageId = null,
}: {
  answer: AdvisorAnswerView;
  reveal?: boolean;
  onAsk: (question: string) => void;
  disabled: boolean;
  showFollowUps?: boolean;
  conversationId?: string | null;
  messageId?: string | null;
}) {
  const answer = useVisibleAnswer(fullAnswer, reveal);
  return (
    <div aria-busy={answer !== fullAnswer} className="space-y-5">
      {/* Spec 6.7: a saved answer is never shown as live, so the reason is written out, not hidden in a tip. */}
      {answer.savedExample ? (
        <div className="flex flex-col items-start gap-2 rounded-xl bg-warn-soft/60 px-4 py-3">
          <Badge tone="warn">{a.answer.savedExample}</Badge>
          <p className="text-sm leading-relaxed text-ink">{a.answer.savedExampleTip}</p>
        </div>
      ) : null}

      {answer.message ? (
        <MessageText message={answer.message} />
      ) : (
        <p className="flex items-center gap-2 text-sm font-medium text-muted">
          {a.answer.messageRemoved}
        </p>
      )}

      {answer.warnings.length ? (
        <div className="space-y-2 rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn" role="note" aria-label={a.answer.warnings}>
          {answer.warnings.map((warning, n) => (
            <p key={`${n}-${warning}`} className="flex gap-2">
              <Icon icon={icons.warning} size={16} className="mt-0.5" />
              <span>{warning}</span>
            </p>
          ))}
        </div>
      ) : null}

      {answer.cards.length ? (
        <section data-advisor-cards="" aria-label={a.answer.cards} className="space-y-3">
          {/* Headings for screen readers only: on screen the cards, tasks and questions speak for themselves (user
              decision, 20 Dec 2026: no label text like "From our data" in answers). */}
          <h3 className="sr-only">{a.answer.cards}</h3>
          <div className="grid min-w-0 grid-cols-1 gap-4">
            {answer.cards.map((card) => <AdvisorUniversityCard key={card.id} card={card} />)}
          </div>
        </section>
      ) : null}

      {answer.tasks.length ? (
        <section aria-label={a.answer.tasks} className="space-y-3">
          <h3 className="sr-only">
            {a.answer.tasks} ({fullAnswer.tasks.length})
          </h3>
          <ul className="space-y-2">
            {answer.tasks.map((task, n) => (
              <TaskProposal
                key={task.proposalKey ?? `${n}-${task.title}`}
                task={task}
                conversationId={conversationId}
                messageId={messageId}
              />
            ))}
          </ul>
        </section>
      ) : null}

      {showFollowUps && answer.followUps.length ? (
        <section aria-label={a.answer.followUps} className="space-y-2">
          <h3 className="sr-only">{a.answer.followUps}</h3>
          <div className="flex flex-wrap gap-2">
            {answer.followUps.map((question, n) => (
              <Button
                key={`${n}-${question}`}
                variant="small"
                disabled={disabled}
                onClick={() => onAsk(question)}
                className="min-h-10 py-2 text-left font-normal"
              >
                {question}
              </Button>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
