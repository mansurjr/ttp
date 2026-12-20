// Costs and funding on the university page (spec F4, F6, F7). Amounts in the original currency, as published,
// with fact-level sources, academic years, check dates, and exchange-rate dates when converted.
import { InfoTip, Stat, TILE } from "@/components/ui/surface";
import { AWARD_TONE, Badge } from "@/components/ui/ui";
import { t } from "@/content/en";
import { ut } from "@/content/universities";
import { date } from "@/lib/format";
import { countryName } from "@/logic/countries";
import type { CostRow, ScholarshipRow, SourceRow, UniversityCard, UniversityRecord } from "@/logic/evaluate";
import { Empty, FactSource, Section } from "./facts";
import { label, originalAmount, originalRange } from "./format";

const p = ut.page;
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// The database has more award columns than the shared row type; this one is shown when present.
type AwardRow = ScholarshipRow & { obligations?: string | null };

/**
 * Amount first, then the category under it. The frequency is added only when it is not yearly (yearly is the
 * normal case), and the degree years when a cost applies to some years only. A missing amount is "Not confirmed"
 * (spec 1.6 rule 2).
 */
function CostLine({ cost, source }: { cost: CostRow; source?: SourceRow | null }) {
  const yearly = (cost.payment_frequency ?? "yearly") === "yearly";
  const frequency = cost.phase === "arrival" ? p.paidOnArrival : yearly ? null : label(p.perFrequency, cost.payment_frequency);
  const known = cost.amount_min != null || cost.amount_max != null;
  const meta = [frequency, cost.applies_to_years?.length ? p.degreeYears(cost.applies_to_years) : null].filter(Boolean).join(" · ");
  return (
    <div className={TILE}>
      <Stat
        size={known ? "normal" : "medium"}
        tone={known ? "text-navy" : "text-muted"}
        value={originalRange(cost.amount_min, cost.amount_max, cost.currency)}
        label={
          <>
            <span className="text-ink">{label(ut.costCategories, cost.category)}</span>
            {meta ? <span>· {meta}</span> : null}
          </>
        }
      />
      <FactSource source={source} academicYear={cost.academic_year} />
    </div>
  );
}

export function Costs({ record, rateSummary }: { record: UniversityRecord; rateSummary?: string | null }) {
  const order = Object.keys(ut.costCategories);
  const costs = [...record.costs].sort((a, b) => a.phase.localeCompare(b.phase) * -1 || order.indexOf(a.category) - order.indexOf(b.category));
  return (
    <Section id="costs" title={p.sections.costs}>
      {costs.length ? (
        <div className="space-y-4">
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {costs.map((cost) => (
              <CostLine key={cost.id} cost={cost} source={cost.source_id ? record.sources[cost.source_id] : null} />
            ))}
          </dl>
          {rateSummary ? <p className="text-xs text-muted">{p.rateNote(rateSummary)}</p> : null}
        </div>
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
  if (s.citizenship_rule === "listed") return p.openTo.listed((s.eligible_citizenships ?? []).map(countryName).join(", ") || p.notConfirmed);
  return p.openTo.not_confirmed;
}

function Award({ award, card, source }: { award: AwardRow; card: UniversityCard | null; source?: SourceRow | null }) {
  const check = card?.awards.find((a) => a.id === award.id)?.check;
  return (
    <li className="flex flex-col gap-5 rounded-xl bg-page p-5">
      <div>
        <p className="font-semibold text-navy">{award.name}</p>
        <FactSource source={source} />
      </div>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat size="text" tone="text-ink" label={p.amount} value={amountText(award)} />
        <Stat size="text" tone="text-ink" label={p.covers} value={award.covers.length ? capitalize(award.covers.map((c) => label(ut.covers, c)).join(", ")) : p.notConfirmed} />
        {/* The renewal conditions say when the money can stop, so they stay one tap away, next to the label. */}
        <Stat
          size="text"
          tone="text-ink"
          label={<>{p.renewalLabel}{award.renewal_conditions ? <InfoTip text={award.renewal_conditions} /> : null}</>}
          value={label(p.renewal, award.renewal_type)}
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
    <Section id="funding" title={p.sections.funding} art="medal">
      {record.scholarships.length ? (
        <ul className="flex flex-col gap-3">
          {record.scholarships.map((award) => (
            <Award key={award.id} award={award} card={card} source={award.source_id ? record.sources[award.source_id] : null} />
          ))}
        </ul>
      ) : <Empty>{p.noFunding}</Empty>}
    </Section>
  );
}
