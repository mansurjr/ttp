// Expected numbers come from the spec (F6, 4.6, 8.4), worked out by hand.
import { describe, expect, it } from "vitest";
import { costXray, degreeView, toUsdCents, toUsdCentsOrNull, yearlyGap, type CostLine, type FundingBlock } from "./funding";

const usd = (dollars: number) => dollars * 100; // cents

const tuition = (dollars: number): CostLine => ({ kind: "tuition", low: usd(dollars), high: usd(dollars) });
const living = (dollars: number): CostLine => ({ kind: "room_board", low: usd(dollars), high: usd(dollars) });

const family = (dollars: number): FundingBlock => ({
  id: "family", name: "Family contribution", status: "assumed", certainty: "policy",
  covers: "any", amount: { kind: "fixed", cents: usd(dollars) }, renewal: "renewable", switchedOn: true,
});

const tuitionAward = (dollars: number, extra: Partial<FundingBlock> = {}): FundingBlock => ({
  id: "tuition-award", name: "Tuition scholarship", status: "potential", certainty: "competitive",
  covers: ["tuition"], amount: { kind: "fixed", cents: usd(dollars) }, renewal: "renewable", switchedOn: true,
  ...extra,
});

describe("Cost X-Ray (spec F6)", () => {
  it("gives the three numbers of the worked example: $29,000 / $9,000 / $14,000 (test 1)", () => {
    const costs = [tuition(20000), living(12000)];

    const beforeAward = costXray({ costs, blocks: [family(3000), tuitionAward(20000)] });
    expect(beforeAward.gapToday).toEqual({ low: usd(29000), high: usd(29000) });
    expect(beforeAward.gapIfFunded).toEqual({ low: usd(9000), high: usd(9000) });
    expect(beforeAward.confirmedGap).toBeNull(); // nobody has an award before applying

    const afterAward = costXray({ costs, blocks: [family(3000), tuitionAward(15000, { id: "won", status: "confirmed" })] });
    expect(afterAward.confirmedGap).toEqual({ low: usd(14000), high: usd(14000) });
  });

  it("'gap if funded' uses the Best case: of two awards that cannot be combined, the better one (spec 2.5)", () => {
    const a = tuitionAward(20000, { id: "a", cannotCombineWith: ["b"] });
    const b = tuitionAward(15000, { id: "b", cannotCombineWith: ["a"] });
    const result = costXray({ costs: [tuition(20000), living(12000)], blocks: [family(3000), a, b] });
    expect(result.gapIfFunded).toEqual({ low: usd(9000), high: usd(9000) }); // with b it would be $14,000
  });

  it("chooses the Best case over the whole degree, like FutureProof, then shows year 1 (spec 2.5, 4.6 step 6)", () => {
    // A: $20,000 paid once. B: $15,000 every year. Over 4 years B leaves the smaller total gap.
    const a = tuitionAward(20000, { id: "a", renewal: "one_time", cannotCombineWith: ["b"] });
    const b = tuitionAward(15000, { id: "b", cannotCombineWith: ["a"] });
    const result = costXray({ costs: [tuition(20000), living(12000)], blocks: [family(3000), a, b], degreeYears: 4 });
    expect(result.gapIfFunded).toEqual({ low: usd(14000), high: usd(14000) }); // year 1 with B
  });

  it("never shows a gap below 0", () => {
    const result = costXray({ costs: [tuition(20000), living(12000)], blocks: [family(40000)] });
    expect(result.gapToday).toEqual({ low: 0, high: 0 });
  });

  it("does not show $0 for a full-need university: the university decides (spec F6 rules)", () => {
    const fullNeed: FundingBlock = {
      id: "mit-need", name: "MIT need-based aid", status: "potential", certainty: "policy",
      covers: "any", amount: { kind: "full_need" }, renewal: "unknown", switchedOn: true,
    };
    const result = costXray({ costs: [tuition(66720), living(26040)], blocks: [family(3000), fullNeed] });
    expect(result.gapIfFunded).toEqual({ decidedByUniversity: true });
    expect(result.gapToday).toEqual({ low: usd(89760), high: usd(89760) }); // spec 5.2: MIT gap today
  });
});

describe("Who may pay what (spec 4.6 step 3)", () => {
  it("a tuition-only award cannot pay for living costs: gap $9,000, not $4,000 (test 35)", () => {
    const result = yearlyGap({ costs: [tuition(20000), living(12000)], blocks: [family(3000), tuitionAward(25000)], year: 1 });
    expect(result.gap).toEqual({ low: usd(9000), high: usd(9000) });
    expect(result.unusable).toEqual([{ blockId: "tuition-award", amount: { low: usd(5000), high: usd(5000) } }]);
  });
});

describe("Currency (spec 4.5)", () => {
  it("converts each line to US cents with the saved rate", () => {
    expect(toUsdCents(260000, "HKD", { HKD: 7.8 })).toBe(3333333);
    expect(toUsdCents(3000, "USD", {})).toBe(300000);
  });

  it("HKUST with full tuition, budget $3,000, rate 7.8: gap about $8,000 to $11,900 (test 4)", () => {
    const rates = { HKD: 7.8 };
    const hkd = (kind: CostLine["kind"], low: number, high = low): CostLine => ({
      kind, low: toUsdCents(low, "HKD", rates), high: toUsdCents(high, "HKD", rates),
    });
    const costs = [hkd("tuition", 260000), hkd("housing", 21000, 51000), hkd("personal", 65000)];
    const globalLearners: FundingBlock = {
      id: "global-learners", name: "Global Learners Scholarship", status: "potential", certainty: "competitive",
      covers: ["tuition"], amount: { kind: "full_tuition" }, renewal: "conditional", switchedOn: true,
    };
    const result = costXray({ costs, blocks: [family(3000), globalLearners] });
    // (21,000 + 65,000) / 7.8 - 3,000 = 8,025.64 and (51,000 + 65,000) / 7.8 - 3,000 = 11,871.79
    expect(result.gapIfFunded).toEqual({ low: 802564, high: 1187179 });
  });
});

describe("4-year view (spec F6)", () => {
  it("counts a renewable award every year: 4 x $9,000 = $36,000 (test 22)", () => {
    const view = degreeView({ costs: [tuition(20000), living(12000)], blocks: [family(3000), tuitionAward(20000)], years: 4 });
    expect(view.totalGap).toEqual({ low: usd(36000), high: usd(36000) });
  });

  it("counts a one-time award only in year 1: $9,000 + 3 x $29,000 = $96,000 (test 22)", () => {
    const view = degreeView({
      costs: [tuition(20000), living(12000)],
      blocks: [family(3000), tuitionAward(20000, { renewal: "one_time" })],
      years: 4,
    });
    expect(view.totalGap).toEqual({ low: usd(96000), high: usd(96000) });
  });
});

describe("toUsdCentsOrNull", () => {
  it("converts like toUsdCents when there is a rate", () => {
    expect(toUsdCentsOrNull(260000, "HKD", { HKD: 7.8 })).toBe(3333333);
    expect(toUsdCentsOrNull(3000, "USD", {})).toBe(300000);
  });

  it("is null, not a crash and not 0, when the currency has no usable rate", () => {
    expect(toUsdCentsOrNull(5000, "BRL", {})).toBeNull();
    expect(toUsdCentsOrNull(5000, "TMT", { TMT: 0 })).toBeNull();
    expect(toUsdCentsOrNull(5000, "XYZ", { XYZ: Number.NaN })).toBeNull();
  });
});
