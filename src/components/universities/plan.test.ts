// FutureProof and Cost X-Ray glue (spec 2.5, F6). Expected numbers are the spec's worked examples.
import { describe, expect, it } from "vitest";
import { LIVING_COSTS, type CostLine, type FundingBlock } from "@/logic/funding";
import { summarizePlan, xrayForDegree } from "./plan";

const usd = (dollars: number) => dollars * 100;
const range = (dollars: number) => ({ low: usd(dollars), high: usd(dollars) });

// spec F6 worked example: tuition $20,000 + living $12,000, family budget $3,000.
const costs: CostLine[] = [
  { kind: "tuition", low: usd(20_000), high: usd(20_000) },
  { kind: "housing", low: usd(12_000), high: usd(12_000) },
];
const family: FundingBlock = {
  id: "family", name: "Family contribution", status: "assumed", certainty: "policy", covers: "any",
  amount: { kind: "fixed", cents: usd(3_000) }, renewal: "renewable", switchedOn: true,
};
const tuitionAward = (renewal: FundingBlock["renewal"]): FundingBlock => ({
  id: "tuition", name: "Tuition scholarship", status: "potential", certainty: "competitive", covers: ["tuition", "fees"],
  amount: { kind: "fixed", cents: usd(20_000) }, renewal, switchedOn: true,
});

describe("xrayForDegree (spec F6 4-year view)", () => {
  it("a renewing $20,000 award gives a 4-year gap of $36,000", () => {
    const x = xrayForDegree(costs, [family, tuitionAward("renewable")], 4);
    expect(x.gapIfFunded).toEqual(range(36_000));
    expect(x.gapToday).toEqual(range(116_000));
    expect(x.cost).toEqual(range(128_000));
  });

  it("a $20,000 award paid once gives a 4-year gap of $96,000", () => {
    expect(xrayForDegree(costs, [family, tuitionAward("one_time")], 4).gapIfFunded).toEqual(range(96_000));
  });

  it("never shows a number for a full need award (spec F6)", () => {
    const fullNeed: FundingBlock = { ...tuitionAward("renewable"), id: "need", covers: "any", amount: { kind: "full_need" } };
    expect(xrayForDegree(costs, [family, fullNeed], 4).gapIfFunded).toBeNull();
  });
});

describe("summarizePlan (spec 2.5 part 3 example plan)", () => {
  // Tuition scholarship paid only in year 1, plus a $5,000 grant, a $4,000 living stipend and $3,000 family money.
  const blocks: FundingBlock[] = [
    { ...tuitionAward("renewable"), lastYear: 1 },
    { id: "grant", name: "External grant", status: "potential", certainty: "competitive", covers: "any", amount: { kind: "fixed", cents: usd(5_000) }, renewal: "renewable", switchedOn: true },
    { id: "stipend", name: "Living stipend", status: "potential", certainty: "policy", covers: LIVING_COSTS, amount: { kind: "fixed", cents: usd(4_000) }, renewal: "renewable", switchedOn: true },
    family,
  ];

  it("matches the year-by-year table: $0 then $20,000 a year, $60,000 in total", () => {
    const s = summarizePlan(costs, blocks, 4);
    expect(s.years.map((y) => y.gap.high)).toEqual([0, usd(20_000), usd(20_000), usd(20_000)]);
    expect(s.years.map((y) => y.moneyIn.high)).toEqual([usd(32_000), usd(12_000), usd(12_000), usd(12_000)]);
    expect(s.totalCost).toEqual(range(128_000));
    expect(s.knownMoneyIn).toEqual(range(68_000));
    expect(s.knownGap).toEqual(range(60_000));
    expect(s.worstYear).toEqual({ year: 2, gap: range(20_000) });
    expect(s.yearsWithGap).toBe(3);
    expect(s.decidedYears).toBe(0);
  });

  it("marks a year paid by a full need award as decided by the university, not $0", () => {
    const fullNeed: FundingBlock = { ...tuitionAward("unknown"), id: "need", covers: "any", amount: { kind: "full_need" } };
    const s = summarizePlan(costs, [family, fullNeed], 4);
    expect(s.years.map((y) => y.decided)).toEqual([true, false, false, false]);
    expect(s.decidedYears).toBe(1);
    expect(s.knownGap).toEqual(range(3 * 29_000));
  });
});
