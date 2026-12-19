// Mini Cost X-Ray on a match card (spec F6). The numbers come from src/logic; this file only formats them.
import { Badge, SourceLabel } from "@/components/ui/ui";
import { matchesText as m } from "@/content/matches";
import { t } from "@/content/en";
import { date, moneyRange } from "@/lib/format";
import type { UniversityCard, UniversityRecord } from "@/logic/evaluate";
import type { Range } from "@/logic/funding";
import { costCurrencies, costSourceId } from "./derive";

type Xray = UniversityCard["xray"];

/** "at least" when some costs are not published (spec F6). null is "Not confirmed", never $0 (spec 1.6 rule 2). */
function rangeText(range: Range | null, complete: boolean): string {
  if (!range) return t.xray.notConfirmed;
  // "at least $0" says nothing: say what we know and what we do not.
  if (!complete && range.high === 0) return m.xray.zeroKnown;
  return complete ? moneyRange(range) : `${t.xray.atLeast} ${moneyRange(range)}`;
}

function gapTodayText(x: Xray): string {
  if (!x.gapToday && x.tuitionWaived) return t.xray.tuitionWaived;
  return rangeText(x.gapToday, x.costsComplete);
}

function gapIfFundedText(x: Xray): string {
  const g = x.gapIfFunded;
  if (!g) return t.xray.notConfirmed;
  // Full need: the university decides the family's share, so never "$0" (spec F6).
  if ("decidedByUniversity" in g) return g.certainty === "policy" ? t.xray.decidesPolicy : t.xray.decidesOffer;
  return rangeText(g, x.costsComplete);
}

const gapTone = (range: Range | null) => (!range ? "text-muted" : range.high > 0 ? "text-bad" : "text-ok");

export function MiniXray({ xray, record, rateDates }: { xray: Xray; record: UniversityRecord; rateDates: Record<string, string> }) {
  const sourceId = costSourceId(record);
  const year = record.costs.find((c) => c.category === "tuition")?.academic_year ?? record.costs.find((c) => c.academic_year)?.academic_year ?? null;
  const funded = xray.gapIfFunded && !("decidedByUniversity" in xray.gapIfFunded) ? xray.gapIfFunded : null;

  return (
    <div className="rounded-lg border border-line bg-page p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-navy">{m.xray.title}</h4>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          {year ? <span>{m.xray.year(year)}</span> : null}
          <SourceLabel source={sourceId ? record.sources[sourceId] : null} />
        </div>
      </div>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted">{t.xray.gapToday}</dt>
          <dd className={`mt-0.5 text-sm font-semibold ${gapTone(xray.gapToday)}`}>{gapTodayText(xray)}</dd>
          <dd className="text-xs text-muted">{t.xray.gapTodayHelp}</dd>
        </div>
        <div>
          <dt className="flex flex-wrap items-center gap-2 text-xs text-muted">
            {t.xray.gapIfFunded} <Badge tone="warn">{t.xray.notAwarded}</Badge>
          </dt>
          <dd className={`mt-0.5 text-sm font-semibold ${funded ? gapTone(funded) : "text-ink"}`}>{gapIfFundedText(xray)}</dd>
          <dd className="text-xs text-muted">{t.xray.gapIfFundedHelp}</dd>
        </div>
      </dl>
      {xray.tuitionWaived && xray.gapToday ? <p className="mt-2 text-xs text-info">{t.xray.tuitionWaived}</p> : null}
      {costCurrencies(record).map((currency) => (
        <p key={currency} className="mt-2 text-xs text-muted">
          {rateDates[currency] ? m.xray.rate(currency, date(rateDates[currency])) : m.xray.rateNotConfirmed(currency)}
        </p>
      ))}
    </div>
  );
}
