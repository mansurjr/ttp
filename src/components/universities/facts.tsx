// University page sections without money (spec F4): overview, programs, requirements, deadlines,
// "What you must send" and sources. Facts do not each carry a source label: the page shows one main
// source near the top and the full list in Sources at the bottom.
import { Icon, icons } from "@/components/ui/icons";
import type { ReactNode } from "react";
import { Disclosure } from "@/components/ui/disclosure";
import { BUTTON, InfoTip, Panel, Stat, TILE } from "@/components/ui/surface";
import { Badge } from "@/components/ui/ui";
import { t } from "@/content/en";
import { ut } from "@/content/universities";
import { date, deadlineTime } from "@/lib/format";
import { PROGRAMS_SHOWN } from "@/services/universities";
import type { ProgramRow, SourceRow, UniversityRecord } from "@/logic/evaluate";
import { label, sourceOf, usedSources } from "./format";

const p = ut.page;

export function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <Panel id={id} labelledBy={`${id}-title`} className="scroll-mt-6">
      <h2 id={`${id}-title`} className="mb-5 font-display text-xl font-semibold text-navy">{title}</h2>
      {children}
    </Panel>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted">{children}</p>;
}

/** The one source shown near the top (spec F4): the price page first, then the admission rules. */
export function mainSource(record: UniversityRecord): SourceRow | null {
  const id =
    record.costs.find((c) => c.category === "tuition" && c.source_id)?.source_id ??
    record.costs.find((c) => c.source_id)?.source_id ??
    record.requirements.find((r) => r.type === "sat_total" && r.source_id)?.source_id ??
    record.requirements.find((r) => r.source_id)?.source_id ??
    record.deadlines.find((d) => d.kind === "application" && d.source_id)?.source_id ??
    null;
  return sourceOf(record, id) ?? usedSources(record)[0] ?? null;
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
          label={<>{p.admitRate}<InfoTip text={p.admitRateNote} align="end" /></>}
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
                  {r.range_is_derived ? <InfoTip text={p.derivedRange} /> : null}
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
    <Section id="deadlines" title={p.sections.deadlines}>
      {rows.length ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((d) => (
            <li key={d.id} className={`${TILE} text-sm`}>
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-display text-lg font-semibold text-navy">{date(d.date)}</span>
                {/* A time only when it was officially published (spec 4.5). */}
                {d.time ? <span className="text-muted">{deadlineTime(d.time, d.timezone)}</span> : <InfoTip text={p.checkTime} />}
                {!d.year_confirmed ? <span className="text-warn">({p.yearNotPrinted})</span> : null}
              </p>
              <p className="mt-1 text-muted">
                {label(p.deadlineKind, d.kind)} · {label(ut.rounds, d.round)}{d.entry_year ? ` · ${p.entry(d.entry_year)}` : ""}
              </p>
            </li>
          ))}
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

const SOURCE_TONE: Record<string, "ok" | "info" | "warn" | "off"> = { verified: "ok", last_cycle: "info", unverified: "warn", not_confirmed: "off" };

export function Sources({ record }: { record: UniversityRecord }) {
  const sources = usedSources(record);
  return (
    <Section id="sources" title={p.sections.sources}>
      {sources.length ? (
        <ul className="divide-y divide-line/70">
          {sources.map((s) => (
            <li key={s.id} className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
              <span className="flex min-w-0 items-center gap-1.5 text-sm">
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="min-w-0 break-words font-medium text-blue hover:underline">
                  {s.page_title ?? s.url} <Icon icon={icons.external} size={13} />
                </a>
                {s.note ? <InfoTip text={s.note} /> : null}
              </span>
              <span className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                <Badge tone={SOURCE_TONE[s.status] ?? "off"}>{t.status[s.status as keyof typeof t.status] ?? s.status}</Badge>
                <span>{p.checkedOn} {date(s.checked_on)}{s.academic_year ? ` · ${s.academic_year}` : ""}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : <Empty>{p.noSources}</Empty>}
    </Section>
  );
}
