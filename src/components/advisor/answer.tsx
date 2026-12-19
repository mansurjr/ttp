// One advisor answer: the checked text, the cards drawn from our data, warnings, tasks to approve and
// follow-up questions (spec F9, 6.5). AI text is shown as plain text, never as HTML (spec 7.5).
import { Icon, icons } from "@/components/ui/icons";
import { InfoTip } from "@/components/ui/surface";
import { Badge } from "@/components/ui/ui";
import { advisorText as a } from "@/content/advisor";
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
    <div className="space-y-2.5 text-[15px] leading-relaxed text-ink">
      {blocks(message).map((block, n) =>
        block.kind === "text" ? (
          <p key={n}>{block.text}</p>
        ) : (
          <ul key={n} className="space-y-1.5">
            {block.items.map((item, m) => (
              <li key={m} className="flex gap-2.5">
                <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        ),
      )}
    </div>
  );
}

export function AdvisorAnswer({ answer, onAsk, disabled }: { answer: AdvisorAnswerView; onAsk: (question: string) => void; disabled: boolean }) {
  return (
    <div className="space-y-5">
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
          {answer.warnings.map((warning) => (
            <p key={warning} className="flex gap-2">
              <Icon icon={icons.warning} size={16} className="mt-0.5" />
              <span>{warning}</span>
            </p>
          ))}
        </div>
      ) : null}

      {answer.cards.length ? (
        <section aria-label={a.answer.cards} className="space-y-3">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-navy">
            {a.answer.cards}
            <InfoTip text={a.answer.cardsTip} />
          </h3>
          <div className="grid gap-4 md:grid-cols-2">
            {answer.cards.map((card) => <AdvisorUniversityCard key={card.id} card={card} />)}
          </div>
        </section>
      ) : null}

      {answer.tasks.length ? (
        <section aria-label={a.answer.tasks} className="space-y-3">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-navy">
            {a.answer.tasks}
            <InfoTip text={a.answer.tasksTip} />
          </h3>
          <ul className="space-y-2">
            {answer.tasks.map((task, n) => <TaskProposal key={`${n}-${task.title}`} task={task} />)}
          </ul>
        </section>
      ) : null}

      {answer.followUps.length ? (
        <section aria-label={a.answer.followUps} className="space-y-2">
          <h3 className="text-sm font-semibold text-navy">{a.answer.followUps}</h3>
          <div className="flex flex-wrap gap-2">
            {answer.followUps.map((question) => (
              <button
                key={question}
                type="button"
                disabled={disabled}
                onClick={() => onAsk(question)}
                className="rounded-full border border-line bg-card px-4 py-2 text-left text-sm text-navy hover:border-blue hover:text-blue"
              >
                {question}
              </button>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
