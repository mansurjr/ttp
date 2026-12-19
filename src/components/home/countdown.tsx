// The nearest open deadline among the student's matches (spec F22: "MIT closes in 18 days").
import { Badge, Card, SourceLabel } from "@/components/ui/ui";
import { homeText } from "@/content/home";
import { date } from "@/lib/format";
import type { EvaluatedUniversity } from "@/services/student";

const text = homeText.countdown;
/** Under this many days the countdown turns amber ("needs attention", spec 3.2). Display only. */
const URGENT_DAYS = 30;

/** The match whose next application deadline comes first. Deadlines are already filtered to open ones by the logic. */
export function nearestDeadline(matches: EvaluatedUniversity[]): EvaluatedUniversity | null {
  return matches
    .filter((m) => m.card.nextDeadline && m.card.nextDeadline.daysLeft >= 0)
    .reduce<EvaluatedUniversity | null>((best, m) => (!best || m.card.nextDeadline!.date < best.card.nextDeadline!.date ? m : best), null);
}

export function roundLabel(round: string): string {
  return homeText.rounds[round] ?? round.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

export function Countdown({ item }: { item: EvaluatedUniversity | null }) {
  if (!item || !item.card.nextDeadline) {
    return (
      <Card>
        <h2 className="text-base font-semibold text-navy">{text.title}</h2>
        <p className="mt-2 text-sm text-muted">{text.none}</p>
      </Card>
    );
  }
  const deadline = item.card.nextDeadline;
  const source = deadline.sourceId ? item.record.sources[deadline.sourceId] ?? null : null;
  const urgent = deadline.daysLeft < URGENT_DAYS;

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-navy">{text.title}</h2>
        <Badge tone={urgent ? "warn" : "info"}>{text.days(deadline.daysLeft)}</Badge>
      </div>
      <p className="mt-3 text-xl font-semibold text-ink">{text.closes(item.record.university.name, deadline.daysLeft)}</p>
      <p className="mt-1 text-sm text-muted">{text.round(roundLabel(deadline.round), date(deadline.date))}</p>
      <p className="mt-1 text-xs text-muted">{deadline.yearConfirmed ? text.checkTime : text.yearNotConfirmed}</p>
      <div className="mt-3"><SourceLabel source={source} /></div>
    </Card>
  );
}
