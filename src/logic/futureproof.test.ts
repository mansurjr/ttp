// FutureProof (spec 2.5, 4.6). Expected numbers are the spec's, checked by hand.
import { describe, expect, it } from "vitest";
import {
  LIVING_COSTS, applyPreset, arrivalCashflow, degreeView, riskFlags, toggleBlock, yearlyGap,
  type CostLine, type FundingBlock,
} from "./funding";

const usd = (dollars: number) => dollars * 100;
const flat = (dollars: number) => ({ low: usd(dollars), high: usd(dollars) });

// "Example University A" (spec 2.5): invented numbers, yearly cost $32,000.
const exampleCosts: CostLine[] = [
  { kind: "tuition", low: usd(20000), high: usd(20000) },
  { kind: "room_board", low: usd(12000), high: usd(12000) },
];
const award = (id: string, dollars: number, covers: FundingBlock["covers"], extra: Partial<FundingBlock> = {}): FundingBlock => ({
  id, name: id, status: "potential", certainty: "competitive", covers,
  amount: { kind: "fixed", cents: usd(dollars) }, renewal: "renewable", switchedOn: true, ...extra,
});
const examplePlan = (familyDollars = 3000): FundingBlock[] => [
  award("tuition-scholarship", 20000, ["tuition"]),
  award("external-grant", 5000, "any"),
  award("living-stipend", 4000, LIVING_COSTS),
  award("family", familyDollars, "any", { status: "assumed", certainty: "policy" }),
];
const off = (blocks: FundingBlock[], id: string) => blocks.map((b) => (b.id === id ? { ...b, switchedOn: false } : b));

describe("Stress test switches (spec 2.5 part 2)", () => {
  it("all blocks on: gap $0 (test 31)", () => {
    expect(yearlyGap({ costs: exampleCosts, blocks: examplePlan(), year: 1 }).gap).toEqual(flat(0));
  });

  it("biggest award off: money in $12,000, gap $20,000 (test 32)", () => {
    const result = yearlyGap({ costs: exampleCosts, blocks: off(examplePlan(), "tuition-scholarship"), year: 1 });
    expect(result.moneyIn).toEqual(flat(12000));
    expect(result.gap).toEqual(flat(20000));
  });

  it("flags the award the plan depends on, with the gap without it (test 32)", () => {
    const flags = riskFlags({ costs: exampleCosts, blocks: examplePlan() });
    expect(flags).toContainEqual({ kind: "depends_on_one_award", blockId: "tuition-scholarship", gapWithout: flat(20000) });
    // The $5,000 grant raises the gap by less than half of the yearly cost, so it is not flagged.
    expect(flags.some((f) => f.kind === "depends_on_one_award" && f.blockId === "external-grant")).toBe(false);
  });

  it("Stress preset switches off every competitive award: gap $29,000 (test 33)", () => {
    const stressed = applyPreset({ blocks: examplePlan(), costs: exampleCosts, years: 4 }, "stress");
    expect(yearlyGap({ costs: exampleCosts, blocks: stressed, year: 1 }).gap).toEqual(flat(29000));
  });

  it("family contribution $2,000: gap $1,000 (test 41)", () => {
    expect(yearlyGap({ costs: exampleCosts, blocks: examplePlan(2000), year: 1 }).gap).toEqual(flat(1000));
  });
});

describe("Year by year (spec 2.5 part 3)", () => {
  it("tuition award ends after year 1: $0, $20,000, $20,000, $20,000, total $60,000 (test 34)", () => {
    const blocks = examplePlan().map((b) => (b.id === "tuition-scholarship" ? { ...b, lastYear: 1 } : b));
    const view = degreeView({ costs: exampleCosts, blocks, years: 4 });
    expect(view.years.map((y) => y.gap.low)).toEqual([0, usd(20000), usd(20000), usd(20000)]);
    expect(view.totalGap).toEqual(flat(60000));
  });

  it("extra money in year 1 never hides a gap in year 2: total $5,000, not $3,000 (test 37)", () => {
    const costs: CostLine[] = [{ kind: "tuition", low: usd(10000), high: usd(10000) }];
    const blocks = [
      award("family", 5000, "any", { status: "assumed" }),
      award("one-time-grant", 7000, "any", { renewal: "one_time" }), // year 1: $12,000 for $10,000
    ];
    expect(degreeView({ costs, blocks, years: 2 }).totalGap).toEqual(flat(5000));
  });

  it("tuition +10% a year with fixed awards: $0, $2,000, $4,200, $6,620, total $12,820 (test 42)", () => {
    const view = degreeView({ costs: exampleCosts, blocks: examplePlan(), years: 4, increasePercent: { tuition: 10 } });
    expect(view.years.map((y) => y.gap.low)).toEqual([0, usd(2000), usd(4200), usd(6620)]);
    expect(view.totalGap).toEqual(flat(12820));
  });

  it("a full-tuition award rises with tuition, a fixed award does not (spec 4.6 step 4)", () => {
    const fullTuition: FundingBlock = { ...award("full", 0, ["tuition"]), amount: { kind: "full_tuition" } };
    const fixed = award("fixed", 20000, ["tuition"]);
    const rising = degreeView({ costs: exampleCosts, blocks: [fullTuition], years: 2, increasePercent: { tuition: 10 } });
    const flatAward = degreeView({ costs: exampleCosts, blocks: [fixed], years: 2, increasePercent: { tuition: 10 } });
    expect(rising.years[1].gap).toEqual(flat(12000)); // year-2 tuition of 22,000 fully paid, living 12,000 remains
    expect(flatAward.years[1].gap).toEqual(flat(14000)); // 2,000 of tuition + 12,000 living
  });

  it("never assumes renewal: an award with unknown renewal counts only in year 1, and says so", () => {
    const blocks = [award("unknown-renewal", 20000, ["tuition"], { renewal: "unknown" }), award("family", 3000, "any", { status: "assumed" })];
    const view = degreeView({ costs: exampleCosts, blocks, years: 2 });
    expect(view.years[0].gap).toEqual(flat(9000));
    expect(view.years[1].gap).toEqual(flat(29000));
    expect(view.years[1].notConfirmed).toEqual(["unknown-renewal"]);
  });

  it("marks an award with conditional renewal as Conditional in later years", () => {
    const blocks = [award("global-learners", 20000, ["tuition"], { renewal: "conditional" })];
    const view = degreeView({ costs: exampleCosts, blocks, years: 2 });
    expect(view.years[0].conditional).toEqual([]);
    expect(view.years[1].conditional).toEqual(["global-learners"]);
  });
});

describe("Awards that cannot be combined (spec 4.6 step 6)", () => {
  const a = award("award-a", 20000, ["tuition"], { cannotCombineWith: ["award-b"], switchedOn: false });
  const b = award("award-b", 15000, ["tuition"], { cannotCombineWith: ["award-a"], switchedOn: false });

  it("switching both on keeps only the last choice, with a message (test 36)", () => {
    const first = toggleBlock([a, b], "award-a", true);
    const second = toggleBlock(first.blocks, "award-b", true);
    expect(second.blocks.find((x) => x.id === "award-a")?.switchedOn).toBe(false);
    expect(second.blocks.find((x) => x.id === "award-b")?.switchedOn).toBe(true);
    expect(second.message).toEqual({ kind: "cannot_combine", switchedOff: ["award-a"] });
  });

  it("counts only one of them even if both are on in the data (test 36)", () => {
    const bothOn = [{ ...a, switchedOn: true }, { ...b, switchedOn: true }];
    // award-b is later in the list (the last choice): $32,000 - $15,000 = $17,000
    expect(yearlyGap({ costs: exampleCosts, blocks: bothOn, year: 1 }).gap).toEqual(flat(17000));
  });

  it("Best case never switches off every award on a tie: it keeps the first by name (spec 4.6 step 6)", () => {
    const rich = award("family", 40000, "any", { status: "assumed" }); // the gap is $0 with or without awards
    const best = applyPreset({ blocks: [rich, a, b], costs: exampleCosts, years: 4 }, "best");
    expect(best.filter((x) => x.switchedOn && x.status !== "assumed").map((x) => x.id)).toEqual(["award-a"]);
  });

  it("Best case chooses the allowed combination with the smallest gap", () => {
    const best = applyPreset({ blocks: [a, b], costs: exampleCosts, years: 4 }, "best");
    expect(best.filter((x) => x.switchedOn).map((x) => x.id)).toEqual(["award-a"]);
  });
});

describe("Arrival planner (spec 2.5 part 4, 4.6 step 7)", () => {
  it("$1,000 before travel: $1,350 needed, money runs out at the flight (test 43)", () => {
    const result = arrivalCashflow({
      cashBeforeTravel: usd(1000),
      payments: [
        { kind: "enrollment_deposit", amount: usd(500) },
        { kind: "visa", amount: usd(200) },
        { kind: "flight", amount: usd(450) },
        { kind: "housing_deposit", amount: usd(700) },
        { kind: "first_weeks", amount: usd(500) },
      ],
      income: [{ kind: "first_scholarship_payment", amount: usd(4000) }],
    });
    expect(result.moneyNeeded).toBe(usd(1350));
    expect(result.runsOutAt).toBe("flight");
    expect(result.orderAssumed).toBe(true); // no dates were given
  });
});
