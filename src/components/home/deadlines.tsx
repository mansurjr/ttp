// "Deadlines" on Home (spec F22): the next open deadlines among the student's universities, nearest first.
import Link from "next/link";
import { DEADLINE_SOON_DAYS } from "@/components/matches/derive";
import { Icon, icons } from "@/components/ui/icons";
import { Badge } from "@/components/ui/ui";
import { t } from "@/content/en";
import { homeText } from "@/content/home";
import { date, deadlineTime } from "@/lib/format";
import type { PlannerRow } from "./derive";

const text = homeText.deadlines;

export function roundLabel(round: string): string {
  return homeText.rounds[round] ?? round.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

/** A quiet note behind an icon, instead of a line of small text. */
function InfoTip({ label }: { label: string }) {
  return (
    <span role="img" aria-label={label} title={label} className="inline-flex cursor-help text-muted">
      <Icon icon={icons.info} size={14} />
    </span>
  );
}

function DateTile({ iso }: { iso: string }) {
  const d = new Date(`${iso}T00:00:00Z`);
  const month = d.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" });
  return (
    <span aria-hidden="true" className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-info-soft text-blue">
      <span className="text-[11px] font-semibold uppercase leading-none tracking-wide">{month}</span>
      <span className="mt-1 font-display text-xl font-semibold leading-none">{d.getUTCDate()}</span>
    </span>
  );
}

function Row({ row }: { row: PlannerRow }) {
  const days = <span className={`text-sm font-semibold ${row.daysLeft < DEADLINE_SOON_DAYS ? "text-warn" : "text-navy"}`}>{text.daysLeft(row.daysLeft)}</span>;
  return (
    <li>
      <Link href={`/universities/${row.slug}`} className="flex items-start gap-4 px-5 py-4 hover:bg-page sm:items-center sm:px-6">
        <DateTile iso={row.date} />
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-ink">{row.name}</span>
          <span className="mt-0.5 block text-sm text-muted">
            {roundLabel(row.round)}, <time dateTime={row.date}>{date(row.date)}</time>
            {row.time ? `, ${deadlineTime(row.time, row.timezone)}` : null}
            {row.time ? null : <span className="ml-1.5 align-[-0.15em]"><InfoTip label={text.checkTime} /></span>}
            {row.yearConfirmed ? null : (
              <span className="ml-2" title={text.lastCycleHelp}><Badge tone="info">{t.status.last_cycle}</Badge></span>
            )}
          </span>
          {/* On phones the days left sit under the date, so the name keeps its width. */}
          <span className="mt-1 block sm:hidden">{days}</span>
        </span>
        <span className="hidden shrink-0 text-right sm:block">{days}</span>
      </Link>
    </li>
  );
}

export function Deadlines({ rows, className = "" }: { rows: PlannerRow[]; className?: string }) {
  return (
    <section aria-labelledby="home-deadlines" className={className}>
      <h2 id="home-deadlines" className="font-display text-xl font-semibold text-navy">{text.title}</h2>
      {rows.length ? (
        <ol className="mt-4 divide-y divide-line overflow-hidden rounded-3xl border border-line bg-card shadow-sm">
          {rows.map((row) => <Row key={`${row.slug}-${row.date}`} row={row} />)}
        </ol>
      ) : (
        <p className="mt-4 flex items-center gap-3 rounded-3xl border border-line bg-card px-6 py-8 text-sm text-muted shadow-sm">
          <Icon icon={icons.calendar} size={20} className="text-blue" />
          {text.empty}
        </p>
      )}
    </section>
  );
}
