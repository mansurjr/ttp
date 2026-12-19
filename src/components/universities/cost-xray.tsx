"use client";
// Cost X-Ray card (spec F6): three numbers, with a 1 year / whole degree switch. Math from src/logic.
import { useMemo, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/ui";
import { t } from "@/content/en";
import { ut } from "@/content/universities";
import { moneyRange } from "@/lib/format";
import type { UniversityCard } from "@/logic/evaluate";
import { xrayForDegree } from "./plan";

interface Props {
  xray: UniversityCard["xray"];
  costLines: UniversityCard["costLines"];
  fundingBlocks: UniversityCard["fundingBlocks"];
  years: number;
  rateNotes: string[];
}

function XrayNumber({ title, help, children, badge }: { title: string; help: string; children: ReactNode; badge?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-line p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-medium text-ink">{title}</h3>
        {badge}
      </div>
      <div className="text-xl font-semibold">{children}</div>
      <p className="text-xs text-muted">{help}</p>
    </div>
  );
}

export function CostXray({ xray, costLines, fundingBlocks, years, rateNotes }: Props) {
  const [degree, setDegree] = useState(false);
  const whole = useMemo(() => (costLines.length ? xrayForDegree(costLines, fundingBlocks, years) : null), [costLines, fundingBlocks, years]);
  const x = t.xray;
  const atLeast = xray.costsComplete ? "" : `${x.atLeast} `;

  if (!xray.gapToday || !whole) {
    return <p className="text-sm text-muted">{xray.tuitionWaived ? x.tuitionWaived : ut.xray.noCosts}</p>;
  }

  const gapToday = degree ? whole.gapToday : xray.gapToday;
  const cost = degree ? whole.cost : xray.yearlyCost;
  const funded = xray.gapIfFunded;
  const decided = funded && "decidedByUniversity" in funded ? funded : null;
  const fundedRange = degree ? whole.gapIfFunded : funded && "low" in funded ? funded : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={ut.xray.viewLabel}>
        <span className="text-xs text-muted">{ut.xray.viewLabel}</span>
        {[false, true].map((isDegree) => (
          <button
            key={String(isDegree)}
            type="button"
            aria-pressed={degree === isDegree}
            onClick={() => setDegree(isDegree)}
            className={`rounded-full border px-3 py-1 text-xs font-medium ${degree === isDegree ? "border-blue bg-blue text-white" : "border-line bg-card text-ink hover:text-blue"}`}
          >
            {isDegree ? ut.xray.fourYears(years) : ut.xray.oneYear}
          </button>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <XrayNumber title={x.gapToday} help={x.gapTodayHelp}>
          <span className={gapToday.high > 0 ? "text-bad" : "text-ink"}>{atLeast}{moneyRange(gapToday)}</span>
        </XrayNumber>
        <XrayNumber title={x.gapIfFunded} help={x.gapIfFundedHelp} badge={<Badge tone="warn">{x.notAwarded}</Badge>}>
          {decided ? (
            <span className="text-base font-medium text-warn">{decided.certainty === "policy" ? x.decidesPolicy : x.decidesOffer}</span>
          ) : fundedRange ? (
            <span className={fundedRange.high > 0 ? "text-bad" : "text-ink"}>{atLeast}{moneyRange(fundedRange)}</span>
          ) : (
            <span className="text-muted">{x.notConfirmed}</span>
          )}
        </XrayNumber>
        <XrayNumber title={ut.xray.confirmedGap} help={ut.xray.confirmedGapHelp}>
          <span className="text-base font-medium text-muted">{x.notConfirmed}</span>
        </XrayNumber>
      </div>

      <div className="flex flex-col gap-1 text-xs text-muted">
        {cost ? <p className="text-sm text-ink">{degree ? ut.xray.fullCostDegree : ut.xray.fullCost}: <strong>{atLeast}{moneyRange(cost)}</strong></p> : null}
        {xray.tuitionWaived ? <p>{x.tuitionWaived}</p> : null}
        {!xray.costsComplete ? <p>{ut.fp.atLeastNote}</p> : null}
        {degree ? <p>{ut.xray.pricesRise}</p> : null}
        <p>{ut.xray.usdNote}</p>
        {rateNotes.map((note) => <p key={note}>{note}</p>)}
      </div>
    </div>
  );
}
