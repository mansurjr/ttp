// "Deadlines" on Home (spec F22): the next open deadlines among the student's universities, nearest first.
import Link from "next/link";
import { DEADLINE_SOON_DAYS } from "@/components/matches/derive";
import { Art } from "@/components/ui/art";
import { EmptyArt, InfoTip } from "@/components/ui/surface";
import { homeText } from "@/content/home";
import { date, deadlineTime } from "@/lib/format";
import type { PlannerRow } from "./derive";

const text = homeText.deadlines;

export function roundLabel(round: string): string {
  return homeText.rounds[round] ?? round.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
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

// The whole row is the link (the name's ::after covers it), so the info icon can sit above it and stay focusable.
function Row({ row }: { row: PlannerRow }) {
  const days = <span className={`text-sm font-semibold ${row.daysLeft < DEADLINE_SOON_DAYS ? "text-warn" : "text-navy"}`}>{text.daysLeft(row.daysLeft)}</span>;
  return (
    <li className="relative flex items-start gap-4 px-5 py-4 first:rounded-t-3xl last:rounded-b-3xl hover:bg-page sm:items-center sm:px-6">
      <DateTile iso={row.date} />
      <span className="min-w-0 flex-1">
        <Link href={`/universities/${row.slug}`} className="block font-medium text-ink after:absolute after:inset-0 after:content-['']">
          {row.name}
        </Link>
        <span className="mt-0.5 block text-sm text-muted">
          {roundLabel(row.round)}, <time dateTime={row.date}>{date(row.date)}</time>
          {row.time ? `, ${deadlineTime(row.time, row.timezone)}` : null}
          {/* A last-cycle date keeps one info icon: this year's date is not confirmed yet. */}
          {row.yearConfirmed ? null : <span className="relative z-10 ml-1.5"><InfoTip text={text.lastCycleHelp} /></span>}
        </span>
        {/* On phones the days left sit under the date, so the name keeps its width. */}
        <span className="mt-1 block sm:hidden">{days}</span>
      </span>
      <span className="hidden shrink-0 text-right sm:block">{days}</span>
    </li>
  );
}

export function Deadlines({ rows, className = "" }: { rows: PlannerRow[]; className?: string }) {
  return (
    <section aria-labelledby="home-deadlines" className={className}>
      <div className="flex items-center gap-3">
        {/* The empty state shows the calendar large instead. Eager: Chrome can pick this small image as the LCP. */}
        {rows.length ? <Art name="calendar" size="sm" eager className="-my-2" /> : null}
        <h2 id="home-deadlines" className="font-display text-xl font-semibold text-navy">{text.title}</h2>
      </div>
      {rows.length ? (
        <ol className="mt-4 divide-y divide-line rounded-3xl border border-line bg-card shadow-sm">
          {rows.map((row) => <Row key={`${row.slug}-${row.date}`} row={row} />)}
        </ol>
      ) : (
        <EmptyArt art="calendar" title={text.empty} className="mt-4" />
      )}
    </section>
  );
}
