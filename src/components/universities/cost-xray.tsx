"use client";
// Cost X-Ray card (spec F6): three numbers, with a 1 year / whole degree switch. Math from src/logic.
// Notes about rounding, rates and missing costs stay in the info icon next to the title.
import { useMemo, useState, type ReactNode } from "react";
import { InfoTip, Stat, TILE } from "@/components/ui/surface";
import { Badge } from "@/components/ui/ui";
import { t } from "@/content/en";
import { ut } from "@/content/universities";
import { partialRange } from "@/lib/format";
import type { UniversityCard } from "@/logic/evaluate";
import type { Range } from "@/logic/funding";
import { xrayForDegree } from "./plan";

interface Props {
  xray: UniversityCard["xray"];
  costLines: UniversityCard["costLines"];
  fundingBlocks: UniversityCard["fundingBlocks"];
  years: number;
  rateNotes: string[];
}

function Title({ tip, children }: { tip?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-1.5">
        <h2 className="font-display text-xl font-semibold text-navy">{t.xray.title}</h2>
        {tip ? <InfoTip text={tip} /> : null}
      </div>
      {children}
    </div>
  );
}

export function CostXray({ xray, costLines, fundingBlocks, years, rateNotes }: Props) {
  const [degree, setDegree] = useState(false);
  const whole = useMemo(() => (costLines.length ? xrayForDegree(costLines, fundingBlocks, years) : null), [costLines, fundingBlocks, years]);
  const x = t.xray;
  // "at least" when some costs are not published, and never "at least $0" (spec F6): same rule as Matches.
  const shown = (range: Range) => partialRange(range, xray.costsComplete);

  if (!xray.gapToday || !whole) {
    return (
      <div className="flex flex-col gap-4">
        <Title />
        <p className="text-sm text-ink">{xray.tuitionWaived ? x.tuitionWaived : ut.xray.noCosts}</p>
      </div>
    );
  }

  const gapToday = degree ? whole.gapToday : xray.gapToday;
  const cost = degree ? whole.cost : xray.yearlyCost;
  const funded = xray.gapIfFunded;
  const decided = funded && "decidedByUniversity" in funded ? funded : null;
  const fundedRange = degree ? whole.gapIfFunded : funded && "low" in funded ? funded : null;
  const today = shown(gapToday);
  const ifFunded = fundedRange ? shown(fundedRange) : null;
  const tip = [ut.xray.usdNote, ...rateNotes, xray.costsComplete ? null : ut.fp.atLeastNote, degree ? ut.xray.pricesRise : null].filter(Boolean).join(" ");

  return (
    <div className="flex flex-col gap-5">
      <Title tip={tip}>
        <div className="inline-flex rounded-full bg-page p-1" role="group" aria-label={ut.xray.viewLabel}>
          {[false, true].map((isDegree) => (
            <button
              key={String(isDegree)}
              type="button"
              aria-pressed={degree === isDegree}
              onClick={() => setDegree(isDegree)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium ${degree === isDegree ? "bg-card text-navy shadow-sm" : "text-muted hover:text-navy"}`}
            >
              {isDegree ? ut.xray.fourYears(years) : ut.xray.oneYear}
            </button>
          ))}
        </div>
      </Title>

      <dl className="grid gap-3 md:grid-cols-3">
        <Stat
          className={TILE}
          label={<>{x.gapToday}<InfoTip text={x.gapTodayHelp} /></>}
          value={today.text}
          size={today.sentence ? "text" : "normal"}
          tone={gapToday.high > 0 ? "text-bad" : "text-navy"}
        />
        <Stat
          className={TILE}
          label={<>{x.gapIfFunded}<InfoTip text={x.gapIfFundedHelp} /><Badge tone="warn">{x.notAwarded}</Badge></>}
          value={decided ? (decided.certainty === "policy" ? x.decidesPolicy : x.decidesOffer) : ifFunded ? ifFunded.text : x.notConfirmed}
          size={ifFunded && !ifFunded.sentence && !decided ? "normal" : "text"}
          tone={decided ? "text-warn" : fundedRange ? (fundedRange.high > 0 ? "text-bad" : "text-navy") : "text-muted"}
        />
        <Stat
          className={TILE}
          label={<>{ut.xray.confirmedGap}<InfoTip text={ut.xray.confirmedGapHelp} align="end" /></>}
          value={x.notConfirmed}
          size="text"
          tone="text-muted"
        />
      </dl>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        {cost ? (
          <p className="text-muted">
            {degree ? ut.xray.fullCostDegree : ut.xray.fullCost}: <strong className="font-semibold text-navy">{shown(cost).text}</strong>
          </p>
        ) : null}
        {xray.tuitionWaived ? <Badge tone="info">{x.tuitionWaived}</Badge> : null}
      </div>
    </div>
  );
}
