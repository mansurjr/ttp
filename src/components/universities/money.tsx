// Show costs and awards in the family's currency. Keep the published amount with its source (spec F4, F6, F7).
import { InfoTip, Stat, TILE } from "@/components/ui/surface";
import { AWARD_TONE, Badge } from "@/components/ui/ui";
import { t } from "@/content/en";
import { ut } from "@/content/universities";
import { date } from "@/lib/format";
import { countryName } from "@/logic/countries";
import type { CostRow, ScholarshipRow, SourceRow, UniversityCard, UniversityRecord } from "@/logic/evaluate";
import { Empty, FactSource, Section } from "./facts";
import { label, originalAmount, originalRange, publishedPrice, type PriceDisplay } from "./format";

const p = ut.page;
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// The database has more award columns than the shared row type; this one is shown when present.
type AwardRow = ScholarshipRow & { obligations?: string | null };

/**
 * Amount first, then the category under it. The frequency is added only when it is not yearly (yearly is the
 * normal case), and the degree years when a cost applies to some years only. A missing amount is "Not confirmed"
 * (spec 1.6 rule 2).
 */
function CostLine({ cost, source, display }: { cost: CostRow; source?: SourceRow | null; display: PriceDisplay }) {
  const yearly = (cost.payment_frequency ?? "yearly") === "yearly";
  const frequency = cost.phase === "arrival" ? p.paidOnArrival : yearly ? null : label(p.perFrequency, cost.payment_frequency);
  const price = publishedPrice(cost.amount_min, cost.amount_max, cost.currency, display);
  const showOriginal = cost.currency !== display.currency.code && (cost.amount_min != null || cost.amount_max != null);
  const meta = [frequency, cost.applies_to_years?.length ? p.degreeYears(cost.applies_to_years) : null].filter(Boolean).join(" · ");
  return (
    <div className={`${TILE} min-w-0 [overflow-wrap:anywhere]`}>
      <Stat
        size={price ? "normal" : "medium"}
        tone={price ? "text-navy" : "text-muted"}
        value={price ?? p.notConfirmed}
        label={
          <>
            <span className="text-ink">{label(ut.costCategories, cost.category)}</span>
            {meta ? <span>· {meta}</span> : null}
            {showOriginal ? <InfoTip text={p.publishedPrice(originalRange(cost.amount_min, cost.amount_max, cost.currency), cost.currency)} /> : null}
          </>
        }
      />
      <FactSource source={source} academicYear={cost.academic_year} />
    </div>
  );
}

export function Costs({ record, rateSummary, display }: { record: UniversityRecord; rateSummary?: string | null; display: PriceDisplay }) {
  const order = Object.keys(ut.costCategories);
  const costs = [...record.costs].sort((a, b) => a.phase.localeCompare(b.phase) * -1 || order.indexOf(a.category) - order.indexOf(b.category));
  return (
    <Section id="costs" title={p.sections.costs}>
      {costs.length ? (
        <div className="space-y-4">
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {costs.map((cost) => (
              <CostLine key={cost.id} cost={cost} display={display} source={cost.source_id ? record.sources[cost.source_id] : null} />
            ))}
          </dl>
          {rateSummary ? <p className="text-xs text-muted">{p.rateNote(rateSummary)}</p> : null}
        </div>
      ) : <Empty>{p.noCosts}</Empty>}
    </Section>
  );
}

function amountText(s: ScholarshipRow, display: PriceDisplay): string {
  if (s.amount_kind === "full_need") return ut.funding.full_need;
  if (s.amount_kind === "full_tuition" || s.type === "tuition_waiver") return ut.funding.full_tuition;
  if (s.amount_max != null && s.currency) {
    const price = publishedPrice(s.amount_max, s.amount_max, s.currency, display);
    if (price) return `${p.upTo} ${price}`;
  }
  return p.notConfirmed;
}

function openToText(s: ScholarshipRow): string {
  if (s.citizenship_rule === "all") return p.openTo.all;
  if (s.citizenship_rule === "listed") return p.openTo.listed((s.eligible_citizenships ?? []).map(countryName).join(", ") || p.notConfirmed);
  return p.openTo.not_confirmed;
}

function Award({ award, card, source, display }: { award: AwardRow; card: UniversityCard | null; source?: SourceRow | null; display: PriceDisplay }) {
  const check = card?.awards.find((a) => a.id === award.id)?.check;
  const original = award.amount_max != null && award.currency && award.currency !== display.currency.code
    ? p.publishedPrice(originalAmount(award.amount_max, award.currency), award.currency)
    : null;
  return (
    <li className="flex flex-col gap-5 rounded-xl bg-page p-5">
      <div>
        <p className="font-semibold text-navy">{award.name}</p>
        <FactSource source={source} />
      </div>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat size="text" tone="text-ink" label={<>{p.amount}{original ? <InfoTip text={original} /> : null}</>} value={amountText(award, display)} />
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

export function Funding({ record, card, display }: { record: UniversityRecord; card: UniversityCard | null; display: PriceDisplay }) {
  return (
    <Section id="funding" title={p.sections.funding} art="medal">
      {record.scholarships.length ? (
        <ul className="flex flex-col gap-3">
          {record.scholarships.map((award) => (
            <Award key={award.id} award={award} display={display} card={card} source={award.source_id ? record.sources[award.source_id] : null} />
          ))}
        </ul>
      ) : <Empty>{p.noFunding}</Empty>}
    </Section>
  );
}
