// University page sections without money (spec F4): overview, programs, requirements, deadlines,
// "What you must send" and sources. Every fact shows its source label.
import { Icon, icons } from "@/components/ui/icons";
import type { ReactNode } from "react";
import { Badge, Card, SourceLabel } from "@/components/ui/ui";
import { ut } from "@/content/universities";
import { date } from "@/lib/format";
import { PROGRAMS_SHOWN } from "@/services/universities";
import type { UniversityRecord } from "@/logic/evaluate";
import { label, sourceOf, usedSources } from "./format";

const p = ut.page;

export function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <Card className="scroll-mt-6">
      <h2 id={id} className="mb-4 text-lg font-semibold text-navy">{title}</h2>
      {children}
    </Card>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted">{children}</p>;
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted">{term}</dt>
      <dd className="mt-0.5 text-sm text-ink">{children}</dd>
    </div>
  );
}

function ExternalLink({ href }: { href: string | null }) {
  if (!href) return <span className="text-muted">{p.notConfirmed}</span>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="break-all text-blue hover:underline">
      {href.replace(/^https?:\/\//, "").replace(/\/$/, "")} <Icon icon={icons.external} size={13} />
    </a>
  );
}

export function Overview({ record }: { record: UniversityRecord }) {
  const u = record.university;
  return (
    <Section id="overview" title={p.sections.overview}>
      <dl className="grid gap-4 sm:grid-cols-2">
        <Fact term={p.country}>{u.country}</Fact>
        <Fact term={p.city}>{u.city ?? p.notConfirmed}</Fact>
        <Fact term={p.website}><ExternalLink href={u.website} /></Fact>
        <Fact term={p.admissions}><ExternalLink href={u.admissions_url} /></Fact>
        <Fact term={p.admitRate}>
          {u.admit_rate != null ? (
            <span className="flex flex-wrap items-center gap-2">
              <span>{(Number(u.admit_rate) * 100).toFixed(1)}%</span>
              <SourceLabel source={sourceOf(record, u.admit_rate_source_id)} />
              <span className="block w-full text-xs text-muted">{p.admitRateNote}</span>
            </span>
          ) : p.notConfirmed}
        </Fact>
      </dl>
    </Section>
  );
}

export function Programs({ record, total }: { record: UniversityRecord; total: number }) {
  const shown = record.programs.slice(0, PROGRAMS_SHOWN);
  return (
    <Section id="programs" title={p.sections.programs}>
      {shown.length ? (
        <>
          <ul className="grid gap-2 sm:grid-cols-2">
            {shown.map((program) => (
              <li key={program.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-3 py-2 text-sm">
                <span className="text-ink">{program.name}</span>
                <span className="text-xs text-muted">{label({}, program.degree_level)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
            {total > shown.length ? <span>{p.programsShown(shown.length, total)}</span> : null}
            <SourceLabel source={sourceOf(record, shown[0].source_id)} />
          </div>
        </>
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
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
              <div className="text-sm">
                <p className="font-medium text-ink">
                  {label(ut.requirementTypes, r.type)}: <span className="font-normal">{label(ut.sat, r.policy)}</span>
                </p>
                {r.minimum != null ? <p className="text-muted">{p.minimum}: {Number(r.minimum)}</p> : null}
                {r.range_low != null && r.range_high != null ? (
                  <p className="text-muted">
                    {p.middleRange}: {p.range(Number(r.range_low), Number(r.range_high))}{r.range_is_derived ? ` (${p.derivedRange})` : ""}
                  </p>
                ) : null}
                {r.accepted_diplomas?.length ? <p className="text-muted">{p.acceptedDiplomas}: {r.accepted_diplomas.map((d) => label({}, d)).join(", ")}</p> : null}
                {ruleLines(r.rule).map((line) => <p key={line} className="text-muted">{line}</p>)}
              </div>
              <SourceLabel source={sourceOf(record, r.source_id)} />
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
        <ul className="divide-y divide-line">
          {rows.map((d) => (
            <li key={d.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
              <div className="text-sm">
                <p className="font-medium text-ink">
                  {date(d.date)}
                  {!d.year_confirmed ? <span className="ml-1 font-normal text-warn">({p.yearNotPrinted})</span> : null}
                </p>
                <p className="text-muted">
                  {label(p.deadlineKind, d.kind)} · {label(ut.rounds, d.round)}{d.entry_year ? ` · ${p.entry(d.entry_year)}` : ""}
                </p>
                {/* A time only when it was officially published (spec 4.5). */}
                <p className="text-muted">{d.time ? `${d.time.slice(0, 5)}${d.timezone ? ` ${d.timezone}` : ""}` : p.checkTime}</p>
              </div>
              <SourceLabel source={sourceOf(record, d.source_id)} />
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
        <ul className="divide-y divide-line">
          {record.parts.map((part) => (
            <li key={part.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex flex-col gap-1 text-sm">
                <p className="flex flex-wrap items-center gap-2 font-medium text-ink">
                  {label(ut.parts, part.part)}
                  <Badge tone={PART_TONE[part.status] ?? "off"}>{label(ut.partStatus, part.status)}</Badge>
                </p>
                {part.count != null ? <p className="text-muted">{p.partCount(part.count)}</p> : null}
                {part.limit_value != null && part.limit_unit ? <p className="text-muted">{p.partLimit(part.limit_value, part.limit_unit)}</p> : null}
                {part.required_topics?.length ? <p className="text-muted">{p.topics}: {part.required_topics.join(", ")}</p> : null}
              </div>
              <SourceLabel source={sourceOf(record, part.source_id)} />
            </li>
          ))}
        </ul>
      ) : <Empty>{p.noParts}</Empty>}
    </Section>
  );
}

export function Sources({ record }: { record: UniversityRecord }) {
  const sources = usedSources(record);
  return (
    <Section id="sources" title={p.sections.sources}>
      {sources.length ? (
        <ul className="divide-y divide-line">
          {sources.map((s) => (
            <li key={s.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 text-sm">
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="break-all font-medium text-blue hover:underline">
                  {s.page_title ?? s.url} <Icon icon={icons.external} size={13} />
                </a>
                <p className="text-muted">
                  {p.checkedOn} {date(s.checked_on)}{s.academic_year ? ` · ${p.academicYear} ${s.academic_year}` : ""}
                </p>
                {s.note ? <p className="text-muted">{s.note}</p> : null}
              </div>
              <SourceLabel source={s} />
            </li>
          ))}
        </ul>
      ) : <Empty>{p.noSources}</Empty>}
    </Section>
  );
}
