// University page sections without money (spec F4): overview, programs, requirements, deadlines and
// "What you must send". Every fact keeps its source in the data; the page does not show source labels
// (declutter pass).
import { Icon, icons } from "@/components/ui/icons";
import type { ReactNode } from "react";
import { Disclosure } from "@/components/ui/disclosure";
import { BUTTON, InfoTip, Panel, SectionTitle, Stat, TILE } from "@/components/ui/surface";
import { Badge } from "@/components/ui/ui";
import type { ArtName } from "@/config/art";
import { ut } from "@/content/universities";
import { date, deadlineTime } from "@/lib/format";
import { PROGRAMS_SHOWN } from "@/services/universities";
import type { ProgramRow, UniversityRecord } from "@/logic/evaluate";
import { label } from "./format";

const p = ut.page;

export function Section({ id, title, art, children }: { id: string; title: string; art?: ArtName; children: ReactNode }) {
  return (
    <Panel id={id} labelledBy={`${id}-title`} className="scroll-mt-6">
      <div className="mb-5">
        <SectionTitle id={`${id}-title`} title={title} art={art} />
      </div>
      {children}
    </Panel>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted">{children}</p>;
}

function LinkPill({ text, href }: { text: string; href: string | null }) {
  if (!href) return <span className="inline-flex items-center px-1 py-2.5 text-sm text-muted">{text}: {p.notConfirmed}</span>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" title={href.replace(/^https?:\/\//, "").replace(/\/$/, "")} className={BUTTON.secondary}>
      {text} <Icon icon={icons.external} size={13} />
    </a>
  );
}

export function Overview({ record }: { record: UniversityRecord }) {
  const u = record.university;
  const known = (value: unknown) => (value != null ? "text-navy" : "text-muted");
  return (
    <Section id="overview" title={p.sections.overview}>
      <dl className="grid gap-3 sm:grid-cols-3">
        <Stat className={TILE} label={p.country} value={u.country} size="medium" />
        <Stat className={TILE} label={p.city} value={u.city ?? p.notConfirmed} size="medium" tone={known(u.city)} />
        <Stat
          className={TILE}
          label={p.admitRate}
          value={u.admit_rate != null ? `${(Number(u.admit_rate) * 100).toFixed(1)}%` : p.notConfirmed}
          size={u.admit_rate != null ? "normal" : "medium"}
          tone={known(u.admit_rate)}
        />
      </dl>
      <div className="mt-5 flex flex-wrap gap-3">
        <LinkPill text={p.website} href={u.website} />
        <LinkPill text={p.admissions} href={u.admissions_url} />
      </div>
    </Section>
  );
}

function ProgramChips({ programs }: { programs: ProgramRow[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {programs.map((program) => (
        <li key={program.id} className="rounded-full bg-page px-3.5 py-1.5 text-sm text-ink">
          {program.name}
          {program.degree_level !== "bachelor" ? <span className="ml-1.5 text-muted">{label({}, program.degree_level)}</span> : null}
        </li>
      ))}
    </ul>
  );
}

export function Programs({ record, total }: { record: UniversityRecord; total: number }) {
  const first = record.programs.slice(0, PROGRAMS_SHOWN);
  const more = record.programs.slice(PROGRAMS_SHOWN);
  // Bulk data loads only the first programs; the rest is on the official website.
  const online = total > record.programs.length ? record.university.website : null;
  return (
    <Section id="programs" title={p.sections.programs}>
      {first.length ? (
        <div className="flex flex-col items-start gap-3">
          <ProgramChips programs={first} />
          {more.length ? (
            <Disclosure plain summary={p.showAllPrograms}>
              <div className="pt-2">
                <ProgramChips programs={more} />
              </div>
            </Disclosure>
          ) : null}
          {online ? (
            <a href={online} target="_blank" rel="noopener noreferrer" className={BUTTON.link}>
              {p.allProgramsOnline} <Icon icon={icons.external} size={13} />
            </a>
          ) : null}
        </div>
      ) : <Empty>{p.noPrograms}</Empty>}
    </Section>
  );
}

function ruleLines(rule: Record<string, unknown> | null): string[] {
  if (!rule) return [];
  return Object.entries(rule).map(([key, value]) => (ut.ruleText[key] ? ut.ruleText[key](value) : `${label({}, key)}: ${String(value)}`));
}

export function Requirements({ record }: { record: UniversityRecord }) {
  const rows = [...record.requirements].sort((a, b) => a.type.localeCompare(b.type));
  return (
    <Section id="requirements" title={p.sections.requirements}>
      {rows.length ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((r) => (
            <li key={r.id} className={`${TILE} text-sm`}>
              <p className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <span className="font-semibold text-navy">{label(ut.requirementTypes, r.type)}</span>
                <span className="text-muted">{label(ut.sat, r.policy)}</span>
              </p>
              {r.minimum != null ? (
                <p className="mt-2">
                  <span className="text-muted">{p.minimum} </span>
                  <span className="font-semibold text-ink">{Number(r.minimum)}</span>
                </p>
              ) : null}
              {r.range_low != null && r.range_high != null ? (
                <p className="mt-2 flex flex-wrap items-center gap-x-1.5">
                  <span className="text-muted">{p.middleRange}</span>
                  <span className="font-semibold text-ink">{p.range(Number(r.range_low), Number(r.range_high))}</span>
                </p>
              ) : null}
              {r.accepted_diplomas?.length ? <p className="mt-2 text-ink">{p.acceptedDiplomas}: {r.accepted_diplomas.map((d) => label({}, d)).join(", ")}</p> : null}
              {ruleLines(r.rule).map((line) => <p key={line} className="mt-2 text-ink">{line}</p>)}
            </li>
          ))}
        </ul>
      ) : <Empty>{p.noRequirements}</Empty>}
    </Section>
  );
}

export function Deadlines({ record }: { record: UniversityRecord }) {
  const rows = [...record.deadlines].sort((a, b) => a.date.localeCompare(b.date));
  return (
    <Section id="deadlines" title={p.sections.deadlines} art="calendar">
      {rows.length ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((d) => {
            // One info icon for what the date does not say: no published time (spec 4.5), or a year the
            // official page does not print.
            const note = [d.time ? null : p.checkTime, d.year_confirmed ? null : p.lastCycleDate].filter(Boolean).join(" ");
            // An "opens" date has the round "opens" too: "Application opens · Opens" said the same word twice.
            const caption = [
              label(p.deadlineKind, d.kind),
              d.round === d.kind ? null : label(ut.rounds, d.round),
              d.entry_year ? p.entry(d.entry_year) : null,
            ].filter(Boolean).join(" · ");
            return (
              <li key={d.id} className={`${TILE} text-sm`}>
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-display text-lg font-semibold text-navy">{date(d.date)}</span>
                  {/* A time only when it was officially published (spec 4.5). */}
                  {d.time ? <span className="text-muted">{deadlineTime(d.time, d.timezone)}</span> : null}
                  {note ? <InfoTip text={note} /> : null}
                </p>
                <p className="mt-1 text-muted">{caption}</p>
              </li>
            );
          })}
        </ul>
      ) : <Empty>{p.noDeadlines}</Empty>}
    </Section>
  );
}

const PART_TONE: Record<string, "ok" | "warn" | "info" | "off"> = { required: "info", recommended: "warn", optional: "off", not_stated: "off" };

export function Parts({ record }: { record: UniversityRecord }) {
  return (
    <Section id="what-to-send" title={p.sections.parts}>
      {record.parts.length ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {record.parts.map((part) => (
            <li key={part.id} className={`${TILE} flex flex-col gap-1 text-sm`}>
              <p className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-navy">{label(ut.parts, part.part)}</span>
                <Badge tone={PART_TONE[part.status] ?? "off"}>{label(ut.partStatus, part.status)}</Badge>
              </p>
              {part.count != null ? <p className="text-ink">{p.partCount(part.count)}</p> : null}
              {part.limit_value != null && part.limit_unit ? <p className="text-ink">{p.partLimit(part.limit_value, part.limit_unit)}</p> : null}
              {part.required_topics?.length ? <p className="text-ink">{p.topics}: {part.required_topics.join(", ")}</p> : null}
            </li>
          ))}
        </ul>
      ) : <Empty>{p.noParts}</Empty>}
    </Section>
  );
}
