// Next deadline with its source (spec F4, 4.5). A time shows only when it was officially published.
import { SourceLabel } from "@/components/ui/ui";
import { matchesText as m } from "@/content/matches";
import { date } from "@/lib/format";
import type { UniversityCard, UniversityRecord } from "@/logic/evaluate";
import { DEADLINE_SOON_DAYS, deadlineRow } from "./derive";

export function roundLabel(round: string): string {
  return m.rounds[round] ?? round.replace(/_/g, " ");
}

export function DeadlineLine({ next, record }: { next: UniversityCard["nextDeadline"]; record: UniversityRecord }) {
  if (!next) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-xs font-semibold uppercase tracking-wide text-navy">{m.deadline.title}</span>
        <span className="text-muted">{m.deadline.none}</span>
        <SourceLabel source={null} />
      </div>
    );
  }
  const row = deadlineRow(record, next);
  return (
    <div className="text-sm">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="text-xs font-semibold uppercase tracking-wide text-navy">{m.deadline.title}</span>
        <span className="font-medium text-ink">{date(next.date)}</span>
        <span className="text-muted">{roundLabel(next.round)}</span>
        <span className={next.daysLeft < DEADLINE_SOON_DAYS ? "font-medium text-warn" : "text-muted"}>{m.deadline.left(next.daysLeft)}</span>
        <SourceLabel source={next.sourceId ? record.sources[next.sourceId] : null} />
      </div>
      <p className="mt-1 text-xs text-muted">
        {row?.time ? m.deadline.time(row.time.slice(0, 5), row.timezone) : m.deadline.checkTime}
        {next.yearConfirmed ? null : ` ${m.deadline.yearNotConfirmed}`}
      </p>
    </div>
  );
}
