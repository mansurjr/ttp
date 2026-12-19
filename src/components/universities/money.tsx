// Costs and funding on the university page (spec F4, F6, F7). Amounts in the original currency, as published.
import { InfoTip, Stat, TILE } from "@/components/ui/surface";
import { AWARD_TONE, Badge } from "@/components/ui/ui";
import { t } from "@/content/en";
import { ut } from "@/content/universities";
import { date } from "@/lib/format";
import type { CostRow, ScholarshipRow, UniversityCard, UniversityRecord } from "@/logic/evaluate";
import { Empty, Section } from "./facts";
import { label, originalAmount, originalRange } from "./format";

const p = ut.page;
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// The database has more award columns than the shared row type; these two are shown when present.
type AwardRow = ScholarshipRow & { organization?: string | null; obligations?: string | null };

/** Amount first, then "Tuition · per year · 2026-27" under it. A missing amount is "Not confirmed" (spec 1.6 rule 2). */
function CostLine({ cost }: { cost: CostRow }) {
  const frequency = cost.phase === "arrival" ? p.paidOnArrival : label(p.perFrequency, cost.payment_frequency ?? "yearly");
  const known = cost.amount_min != null || cost.amount_max != null;
  const meta = [frequency, cost.academic_year ?? p.yearNotStated, cost.applies_to_years?.length ? p.degreeYears(cost.applies_to_years) : null].filter(Boolean).join(" · ");
  return (
    <Stat
      className={TILE}
      size={known ? "normal" : "medium"}
      tone={known ? "text-navy" : "text-muted"}
      value={originalRange(cost.amount_min, cost.amount_max, cost.currency)}
      label={
        <>
          <span className="text-ink">{label(ut.costCategories, cost.category)}</span>
          <span>· {meta}</span>
          {cost.note ? <InfoTip text={cost.note} /> : null}
        </>
      }
    />
  );
}

export function Costs({ record }: { record: UniversityRecord }) {
  const order = Object.keys(ut.costCategories);
  const costs = [...record.costs].sort((a, b) => a.phase.localeCompare(b.phase) * -1 || order.indexOf(a.category) - order.indexOf(b.category));
  return (
    <Section id="costs" title={p.sections.costs}>
      {costs.length ? (
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {costs.map((cost) => <CostLine key={cost.id} cost={cost} />)}
        </dl>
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
  // The university's own name says nothing new under the award name.
  const organization = award.organization && award.organization !== record.university.name ? award.organization : null;
  return (
    <li className="flex flex-col gap-5 rounded-xl bg-page p-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 font-semibold text-navy">
            {award.name}
            {typeof note === "string" ? <InfoTip text={note} /> : null}
          </p>
          {organization ? <p className="text-xs text-muted">{organization}</p> : null}
        </div>
        {typeCode ? <Badge tone="info">{label(ut.funding, typeCode)}</Badge> : null}
      </div>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat size="text" tone="text-ink" label={p.amount} value={amountText(award)} />
        <Stat size="text" tone="text-ink" label={p.covers} value={award.covers.length ? capitalize(award.covers.map((c) => label(ut.covers, c)).join(", ")) : p.notConfirmed} />
        <Stat
          size="text"
          tone="text-ink"
          label={p.renewalLabel}
          value={
            <>
              {label(p.renewal, award.renewal_type)}
              {award.renewal_conditions ? <span className="block text-xs font-normal text-muted">{award.renewal_conditions}</span> : null}
            </>
          }
        />
        <Stat size="text" tone="text-ink" label={p.selection} value={label(p.certainty, award.certainty)} />
        {award.deadline ? <Stat size="text" tone="text-ink" label={p.awardDeadline} value={date(award.deadline)} /> : null}
        {award.obligations ? <Stat size="text" tone="text-ink" label={p.obligations} value={award.obligations} /> : null}
      </dl>
      {check ? (
        <div className="flex flex-col gap-1.5 rounded-xl bg-card px-4 py-3 text-sm">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Badge tone={AWARD_TONE[check.result]}>{t.award[check.result]}</Badge>
            <span className="text-ink">{t.citizenship[check.openToMyCitizenship]}</span>
          </div>
          {check.reasons.map((r) => <p key={r.code} className="text-muted">{label(ut.reasons, r.code)}</p>)}
        </div>
      ) : (
        <p className="text-sm text-ink">{openToText(award)}</p>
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
