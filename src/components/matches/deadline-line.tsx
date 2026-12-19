// Next deadline (spec F4, 4.5). A time shows only when it was officially published; otherwise the
// "check the time" note sits in the info icon next to the date.
import { InfoTip } from "@/components/ui/surface";
import { Badge } from "@/components/ui/ui";
import { matchesText as m } from "@/content/matches";
import { date, deadlineTime } from "@/lib/format";
import type { UniversityCard, UniversityRecord } from "@/logic/evaluate";
import { DEADLINE_SOON_DAYS, deadlineRow } from "./derive";

export function roundLabel(round: string): string {
  return m.rounds[round] ?? round.replace(/_/g, " ");
}

export function DeadlineLine({ next, record }: { next: UniversityCard["nextDeadline"]; record: UniversityRecord }) {
  if (!next) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="font-semibold text-navy">{m.deadline.title}</span>
        <span className="text-muted">{m.deadline.none}</span>
      </div>
    );
  }
  const row = deadlineRow(record, next);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <span className="font-semibold text-navy">{m.deadline.title}</span>
      <span className="inline-flex items-center gap-1 font-medium text-ink">
        {date(next.date)}
        {row?.time ? <span className="font-normal text-muted">{deadlineTime(row.time, row.timezone)}</span> : <InfoTip text={m.deadline.checkTime} />}
      </span>
      <span className="text-muted">{roundLabel(next.round)}</span>
      <span className={next.daysLeft < DEADLINE_SOON_DAYS ? "font-medium text-warn" : "text-muted"}>{m.deadline.left(next.daysLeft)}</span>
      {next.yearConfirmed ? null : (
        <span className="inline-flex items-center gap-1">
          <Badge tone="info">{m.deadline.lastCycle}</Badge>
          <InfoTip text={m.deadline.yearNotConfirmed} />
        </span>
      )}
    </div>
  );
}
