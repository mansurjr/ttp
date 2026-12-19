// Glue between the FutureProof / Cost X-Ray screens and src/logic/funding.ts (spec 2.5, F6).
// All money math is done by the logic functions; this file only picks inputs and adds the year results up.
import { applyPreset, degreeView, type CostLine, type FundingBlock, type Range, type YearResult } from "@/logic/funding";

export interface PlanYear extends YearResult {
  /** A "full need" award pays this year: the university decides the family's share (spec F6), so no number. */
  decided: boolean;
}

export interface PlanSummary {
  years: PlanYear[];
  totalCost: Range;
  /** Sums of the years with a known number. Years the university decides are left out ("at least"). */
  knownMoneyIn: Range;
  knownGap: Range;
  decidedYears: number;
  worstYear: { year: number; gap: Range } | null;
  yearsWithGap: number;
}

function sum(list: Range[]): Range {
  return { low: list.reduce((s, r) => s + r.low, 0), high: list.reduce((s, r) => s + r.high, 0) };
}

export function summarizePlan(costs: CostLine[], blocks: FundingBlock[], years: number): PlanSummary {
  const full = degreeView({ costs, blocks, years });
  const withoutNeed = degreeView({ costs, blocks: blocks.filter((b) => b.amount.kind !== "full_need"), years });
  const rows: PlanYear[] = full.years.map((y, i) => {
    const other = withoutNeed.years[i];
    return { ...y, decided: y.gap.low !== other.gap.low || y.gap.high !== other.gap.high };
  });
  const known = rows.filter((r) => !r.decided);
  const worst = known.reduce<PlanYear | null>((w, r) => (r.gap.high > 0 && (!w || r.gap.high > w.gap.high) ? r : w), null);
  return {
    years: rows,
    totalCost: sum(rows.map((r) => r.cost)),
    knownMoneyIn: sum(known.map((r) => r.moneyIn)),
    knownGap: sum(known.map((r) => r.gap)),
    decidedYears: rows.length - known.length,
    worstYear: worst ? { year: worst.year, gap: worst.gap } : null,
    yearsWithGap: known.filter((r) => r.gap.high > 0).length,
  };
}

/** Cost X-Ray numbers for the whole degree (spec F6 "4-year view"): same rules as costXray, more years. */
export function xrayForDegree(costs: CostLine[], fundingBlocks: FundingBlock[], years: number): {
  cost: Range;
  gapToday: Range;
  /** null = a "full need" award: the university decides, so we never show a number (spec F6). */
  gapIfFunded: Range | null;
} {
  const blocks = fundingBlocks.filter((b) => b.status !== "unavailable").map((b) => ({ ...b, switchedOn: true }));
  const gapFor = (chosen: FundingBlock[]) => degreeView({ costs, blocks: chosen, years }).totalGap;
  const fullNeed = blocks.some((b) => b.amount.kind === "full_need");
  return {
    cost: gapFor([]),
    gapToday: gapFor(blocks.filter((b) => b.status === "assumed")),
    gapIfFunded: fullNeed ? null : gapFor(applyPreset({ blocks, costs, years }, "best")),
  };
}
