// Mini Cost X-Ray on a match card (spec F6). The numbers come from src/logic; this file only formats them.
// The one source link of the card sits here: the price is the fact that matters most.
import { InfoTip, Stat, TILE } from "@/components/ui/surface";
import { Badge, SourceLabel } from "@/components/ui/ui";
import { matchesText as m } from "@/content/matches";
import { t } from "@/content/en";
import { date, partialRange } from "@/lib/format";
import type { UniversityCard, UniversityRecord } from "@/logic/evaluate";
import type { Range } from "@/logic/funding";
import { costCurrencies, costSourceId } from "./derive";

type Xray = UniversityCard["xray"];
/** sentence: the value is words, not an amount, so it is shown smaller. */
type Shown = { text: string; sentence: boolean };

/** "at least" when some costs are not published (spec F6). null is "Not confirmed", never $0 (spec 1.6 rule 2). */
function rangeText(range: Range | null, complete: boolean): Shown {
  return range ? partialRange(range, complete) : { text: t.xray.notConfirmed, sentence: true };
}

function gapTodayText(x: Xray): Shown {
  if (!x.gapToday && x.tuitionWaived) return { text: t.xray.tuitionWaived, sentence: true };
  return rangeText(x.gapToday, x.costsComplete);
}

function gapIfFundedText(x: Xray): Shown {
  const g = x.gapIfFunded;
  if (!g) return { text: t.xray.notConfirmed, sentence: true };
  // Full need: the university decides the family's share, so never "$0" (spec F6).
  if ("decidedByUniversity" in g) return { text: g.certainty === "policy" ? t.xray.decidesPolicy : t.xray.decidesOffer, sentence: true };
  return rangeText(g, x.costsComplete);
}

const gapTone = (range: Range | null) => (!range ? "text-muted" : range.high > 0 ? "text-bad" : "text-ok");

export function MiniXray({ xray, record, rateDates }: { xray: Xray; record: UniversityRecord; rateDates: Record<string, string> }) {
  const sourceId = costSourceId(record);
  const source = sourceId ? record.sources[sourceId] ?? null : null;
  const year = record.costs.find((c) => c.category === "tuition")?.academic_year ?? record.costs.find((c) => c.academic_year)?.academic_year ?? null;
  const funded = xray.gapIfFunded && !("decidedByUniversity" in xray.gapIfFunded) ? xray.gapIfFunded : null;
  const today = gapTodayText(xray);
  const ifFunded = gapIfFundedText(xray);
  // Price year and exchange-rate dates stay available in the info icon (spec F6).
  const tip = [
    year ? m.xray.year(year) : null,
    ...costCurrencies(record).map((c) => (rateDates[c] ? m.xray.rate(c, date(rateDates[c])) : m.xray.rateNotConfirmed(c))),
  ].filter(Boolean).join(" ");

  return (
    <div className={TILE}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h4 className="text-sm font-semibold text-navy">{m.xray.title}</h4>
          {tip ? <InfoTip text={tip} /> : null}
        </div>
        {source ? <SourceLabel source={source} prominent /> : null}
      </div>
      <dl className="mt-4 grid gap-4 sm:grid-cols-2">
        <Stat label={t.xray.gapToday} value={today.text} size={today.sentence ? "text" : "normal"} tone={gapTone(xray.gapToday)} />
        <Stat
          label={<>{t.xray.gapIfFunded} <Badge tone="warn">{t.xray.notAwarded}</Badge></>}
          value={ifFunded.text}
          size={ifFunded.sentence ? "text" : "normal"}
          tone={funded ? gapTone(funded) : "text-ink"}
        />
      </dl>
      {xray.tuitionWaived && xray.gapToday ? <div className="mt-3"><Badge tone="info">{t.xray.tuitionWaived}</Badge></div> : null}
    </div>
  );
}
