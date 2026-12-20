// Mini Cost X-Ray on a match card (spec F6). The numbers come from src/logic; this file only formats them.
// The university page keeps the full breakdown; the card shows the two gaps the student needs.
import { Stat, TILE } from "@/components/ui/surface";
import { Badge } from "@/components/ui/ui";
import { matchesText as m } from "@/content/matches";
import { t } from "@/content/en";
import { partialRange, type DisplayCurrency } from "@/lib/format";
import type { UniversityCard } from "@/logic/evaluate";
import type { Range } from "@/logic/funding";

type Xray = UniversityCard["xray"];
/** sentence: the value is words, not an amount, so it is shown smaller. */
type Shown = { text: string; sentence: boolean };

/** "at least" when some costs are not published (spec F6). null is "Not confirmed", never $0 (spec 1.6 rule 2). */
function rangeText(range: Range | null, complete: boolean, currency: DisplayCurrency): Shown {
  return range ? partialRange(range, complete, false, currency) : { text: t.xray.notConfirmed, sentence: true };
}

function gapTodayText(x: Xray, currency: DisplayCurrency): Shown {
  if (!x.gapToday && x.tuitionWaived) return { text: t.xray.tuitionWaived, sentence: true };
  return rangeText(x.gapToday, x.costsComplete, currency);
}

function gapIfFundedText(x: Xray, currency: DisplayCurrency): Shown {
  const g = x.gapIfFunded;
  if (!g) return { text: t.xray.notConfirmed, sentence: true };
  // Full need: the university decides the family's share, so never "$0" (spec F6).
  if ("decidedByUniversity" in g) return { text: g.certainty === "policy" ? t.xray.decidesPolicy : t.xray.decidesOffer, sentence: true };
  return rangeText(g, x.costsComplete, currency);
}

const gapTone = (range: Range | null) => (!range ? "text-muted" : range.high > 0 ? "text-bad" : "text-ok");

export function MiniXray({ xray, currency }: { xray: Xray; currency: DisplayCurrency }) {
  const funded = xray.gapIfFunded && !("decidedByUniversity" in xray.gapIfFunded) ? xray.gapIfFunded : null;
  const today = gapTodayText(xray, currency);
  const ifFunded = gapIfFundedText(xray, currency);

  return (
    <div className={TILE}>
      <h4 className="text-sm font-semibold text-navy">{m.xray.title}</h4>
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
