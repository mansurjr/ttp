// Costs and funding on the university page (spec F4, F6, F7). Amounts in the original currency, as published.
import { AWARD_TONE, Badge, SourceLabel } from "@/components/ui/ui";
import { t } from "@/content/en";
import { ut } from "@/content/universities";
import { date } from "@/lib/format";
import type { CostRow, ScholarshipRow, UniversityCard, UniversityRecord } from "@/logic/evaluate";
import { Empty, Section } from "./facts";
import { label, originalAmount, originalRange, sourceOf } from "./format";

const p = ut.page;

// The database has more award columns than the shared row type; these two are shown when present.
type AwardRow = ScholarshipRow & { organization?: string | null; obligations?: string | null };

function CostLine({ record, cost }: { record: UniversityRecord; cost: CostRow }) {
  const frequency = cost.phase === "arrival" ? p.paidOnArrival : label(p.perFrequency, cost.payment_frequency ?? "yearly");
  return (
    <li className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
      <div className="text-sm">
        <p className="font-medium text-ink">{label(ut.costCategories, cost.category)}</p>
        <p className="text-ink">
          {originalRange(cost.amount_min, cost.amount_max, cost.currency)} <span className="text-muted">{frequency}</span>
        </p>
        <p className="text-xs text-muted">
          {p.academicYear}: {cost.academic_year ?? p.yearNotStated} · {cost.currency}
          {cost.applies_to_years?.length ? ` · ${p.degreeYears(cost.applies_to_years)}` : ""}
        </p>
        {cost.note ? <p className="text-xs text-muted">{cost.note}</p> : null}
      </div>
      <SourceLabel source={sourceOf(record, cost.source_id)} />
    </li>
  );
}

export function Costs({ record }: { record: UniversityRecord }) {
  const order = Object.keys(ut.costCategories);
  const costs = [...record.costs].sort((a, b) => a.phase.localeCompare(b.phase) * -1 || order.indexOf(a.category) - order.indexOf(b.category));
  return (
    <Section id="costs" title={p.sections.costs}>
      {costs.length ? (
        <ul className="divide-y divide-line">
          {costs.map((cost) => <CostLine key={cost.id} record={record} cost={cost} />)}
        </ul>
      ) : <Empty>{p.noCosts}</Empty>}
    </Section>
  );
}

function amountText(s: ScholarshipRow): string {
  if (s.amount_kind === "full_need") return ut.funding.full_need;
  if (s.amount_kind === "full_tuition" || s.type === "tuition_waiver") return ut.funding.full_tuition;
  if (s.amount_max != null && s.currency) return `${p.upTo} ${originalAmount(Number(s.amount_max), s.currency)}`;
  return p.notConfirmed;
}

function openToText(s: ScholarshipRow): string {
  if (s.citizenship_rule === "all") return p.openTo.all;
  if (s.citizenship_rule === "listed") return p.openTo.listed((s.eligible_citizenships ?? []).join(", ") || p.notConfirmed);
  return p.openTo.not_confirmed;
}

function Award({ record, award, card }: { record: UniversityRecord; award: AwardRow; card: UniversityCard | null }) {
  const check = card?.awards.find((a) => a.id === award.id)?.check;
  const typeCode = award.amount_kind === "full_need" ? "full_need" : award.type;
  const note = award.rules?.note;
  return (
    <li className="flex flex-col gap-3 rounded-lg border border-line p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="font-medium text-ink">{award.name}</p>
          {award.organization ? <p className="text-xs text-muted">{award.organization}</p> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {typeCode ? <Badge tone="info">{label(ut.funding, typeCode)}</Badge> : null}
          <SourceLabel source={sourceOf(record, award.source_id)} />
        </div>
      </div>
      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        <div><dt className="text-xs text-muted">{p.amount}</dt><dd className="text-ink">{amountText(award)}</dd></div>
        <div>
          <dt className="text-xs text-muted">{p.covers}</dt>
          <dd className="text-ink">{award.covers.length ? award.covers.map((c) => label(ut.covers, c)).join(", ") : p.notConfirmed}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">{p.renewalLabel}</dt>
          <dd className="text-ink">
            {label(p.renewal, award.renewal_type)}
            {award.renewal_conditions ? <span className="block text-xs text-muted">{award.renewal_conditions}</span> : null}
          </dd>
        </div>
        <div><dt className="text-xs text-muted">{p.selection}</dt><dd className="text-ink">{label(p.certainty, award.certainty)}</dd></div>
        {award.deadline ? <div><dt className="text-xs text-muted">{p.awardDeadline}</dt><dd className="text-ink">{date(award.deadline)}</dd></div> : null}
        {award.obligations ? <div><dt className="text-xs text-muted">{p.obligations}</dt><dd className="text-ink">{award.obligations}</dd></div> : null}
      </dl>
      {typeof note === "string" ? <p className="text-xs text-muted">{note}</p> : null}
      {check ? (
        <div className="flex flex-col gap-1 border-t border-line pt-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={AWARD_TONE[check.result]}>{t.award[check.result]}</Badge>
            <span className="text-ink">{t.citizenship[check.openToMyCitizenship]}</span>
          </div>
          {check.reasons.map((r) => <p key={r.code} className="text-xs text-muted">{label(ut.reasons, r.code)}</p>)}
        </div>
      ) : (
        <div className="flex flex-col gap-1 border-t border-line pt-3 text-sm">
          <span className="text-ink">{openToText(award)}</span>
          <span className="text-xs text-muted">{p.signInForCheck}</span>
        </div>
      )}
    </li>
  );
}

export function Funding({ record, card }: { record: UniversityRecord; card: UniversityCard | null }) {
  return (
    <Section id="funding" title={p.sections.funding}>
      {record.scholarships.length ? (
        <ul className="flex flex-col gap-3">
          {record.scholarships.map((award) => <Award key={award.id} record={record} award={award} card={card} />)}
        </ul>
      ) : <Empty>{p.noFunding}</Empty>}
    </Section>
  );
}
