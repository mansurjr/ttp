// Scores (spec 4.2 to 4.4). Expected values are the spec's examples and the demo table in 5.2.
import { describe, expect, it } from "vitest";
import { dataConfidence, englishScore, level, matchScore, moneyScore, readinessScore, satScore, studiesScore } from "./scores";

const usd = (dollars: number) => dollars * 100;

describe("Match score (spec 4.2)", () => {
  it("Money 95, Studies 90, Program 100, Preferences 90, Readiness 80 → 92.25, shown as 92 (test 2)", () => {
    const result = matchScore({ money: 95, studies: 90, program: 100, preferences: 90, readiness: 80 });
    expect(result.exact).toBe(92.25);
    expect(result.shown).toBe(92);
  });
});

describe("Studies part (spec 4.2)", () => {
  it("SAT against the published middle 50%: above 100, inside 70 to 100, below 40", () => {
    expect(satScore(1600, { rangeLow: 1520, rangeHigh: 1580 })).toBe(100);
    expect(satScore(1550, { rangeLow: 1520, rangeHigh: 1580 })).toBe(85); // halfway through the range
    expect(satScore(1520, { rangeLow: 1520, rangeHigh: 1580 })).toBe(70);
    expect(satScore(1400, { rangeLow: 1520, rangeHigh: 1580 })).toBe(40);
  });

  it("SAT with only a minimum: 100+ points above = 100, otherwise meets = 85", () => {
    expect(satScore(1480, { minimum: 1350 })).toBe(100);
    expect(satScore(1400, { minimum: 1350 })).toBe(85);
  });

  it("English: at least 0.5 IELTS band above the minimum = 100, exactly meets = 85", () => {
    expect(englishScore(7.5, 6.5)).toBe(100);
    expect(englishScore(6.5, 6.5)).toBe(85);
  });

  it("averages only the checks we have data for; no checks at all = 60", () => {
    expect(studiesScore([100, 85])).toBe(92.5);
    expect(studiesScore([])).toBe(60);
  });
});

describe("Readiness part (spec 4.2)", () => {
  it("days to deadline: 90+ = 100, 30-89 = 80, 14-29 = 60, under 14 = 30, unknown = 50", () => {
    expect(readinessScore({ daysToDeadline: 120, missingRequired: 0 })).toBe(100);
    expect(readinessScore({ daysToDeadline: 30, missingRequired: 0 })).toBe(80);
    expect(readinessScore({ daysToDeadline: 15, missingRequired: 0 })).toBe(60); // MIT on 20 Dec
    expect(readinessScore({ daysToDeadline: 13, missingRequired: 0 })).toBe(30);
    expect(readinessScore({ daysToDeadline: null, missingRequired: 0 })).toBe(50);
  });

  it("minus 10 for each missing required item, not below 0", () => {
    expect(readinessScore({ daysToDeadline: 120, missingRequired: 2 })).toBe(80);
    expect(readinessScore({ daysToDeadline: 13, missingRequired: 5 })).toBe(0);
  });
});

describe("Money score (spec 4.3)", () => {
  it("cost $32,000, budget $3,000, competitive full tuition $20,000 → 41 (test 3)", () => {
    const result = moneyScore({ yearlyCost: usd(32000), budget: usd(3000), possibleFunding: usd(20000), certainty: "competitive", costConfirmed: true });
    expect(result).toEqual({ score: 41, provisional: false });
  });

  it("budget already covers the full cost → 100", () => {
    expect(moneyScore({ yearlyCost: usd(20000), budget: usd(25000), possibleFunding: 0, certainty: "none", costConfirmed: true }).score).toBe(100);
  });

  it("MIT, full need by policy → 90 (spec 5.2)", () => {
    const result = moneyScore({ yearlyCost: usd(92760), budget: usd(3000), possibleFunding: usd(92760), certainty: "policy", costConfirmed: true });
    expect(result.score).toBe(90);
  });

  it("NYU Abu Dhabi, competitive aid that may cover everything → 52 (spec 5.2)", () => {
    const result = moneyScore({ yearlyCost: usd(90328), budget: usd(3000), possibleFunding: usd(90328), certainty: "competitive", costConfirmed: true });
    expect(result.score).toBe(52);
  });

  it("MBZUAI, living costs not confirmed → 53, provisional (spec 5.2)", () => {
    const result = moneyScore({ yearlyCost: usd(45000), budget: usd(3000), possibleFunding: usd(45000), certainty: "competitive", costConfirmed: false });
    expect(result).toEqual({ score: 53, provisional: true });
  });

  it("a score above 80 is limited to 80 when the full cost is not confirmed", () => {
    const result = moneyScore({ yearlyCost: usd(45000), budget: usd(3000), possibleFunding: usd(45000), certainty: "policy", costConfirmed: false });
    expect(result).toEqual({ score: 80, provisional: true });
  });

  it("KFUPM, tuition waived by policy and other costs unknown → exactly 80, provisional (spec 5.2)", () => {
    const result = moneyScore({ yearlyCost: 0, budget: usd(3000), possibleFunding: 0, certainty: "policy", costConfirmed: false, tuitionWaivedOtherCostsUnknown: true });
    expect(result).toEqual({ score: 80, provisional: true });
  });

  it("HKUST uses the high end of the cost range → 41 (spec 5.2)", () => {
    // (260,000 + 51,000 + 65,000) / 7.8 = 48,205.13; full tuition 260,000 / 7.8 = 33,333.33
    const result = moneyScore({ yearlyCost: 4820513, budget: usd(3000), possibleFunding: 3333333, certainty: "competitive", costConfirmed: true });
    expect(result.score).toBe(41);
  });
});

describe("Level (spec 4.4)", () => {
  it("admit rate under 20% → Ambitious; 20-50% → Target; over 50% → More Accessible", () => {
    expect(level({ admitRate: 0.046 })).toEqual({ level: "ambitious", lowData: false });
    expect(level({ admitRate: 0.35 })).toEqual({ level: "target", lowData: false });
    expect(level({ admitRate: 0.6 })).toEqual({ level: "more_accessible", lowData: false });
  });

  it("no data → Target with 'Low data'; 'highly selective' → Ambitious", () => {
    expect(level({ admitRate: null })).toEqual({ level: "target", lowData: true });
    expect(level({ admitRate: null, highlySelective: true })).toEqual({ level: "ambitious", lowData: false });
  });

  it("SAT below the middle range → one level harder", () => {
    expect(level({ admitRate: 0.6, satBelowRange: true }).level).toBe("target");
    expect(level({ admitRate: 0.35, satBelowRange: true }).level).toBe("ambitious");
  });

  it("needs funding and the funding is competitive → one level harder (HKUST, spec 5.2)", () => {
    expect(level({ admitRate: null, needsFunding: true, fundingCertainty: "competitive" }).level).toBe("ambitious");
    // KFUPM: funding by policy, so no change
    expect(level({ admitRate: null, needsFunding: true, fundingCertainty: "policy" }).level).toBe("target");
  });

  it("never goes past Ambitious", () => {
    expect(level({ admitRate: 0.046, satBelowRange: true, needsFunding: true, fundingCertainty: "competitive" }).level).toBe("ambitious");
  });
});

describe("Data confidence (spec 4.2)", () => {
  it("High = 80% or more verified, Medium = 50 to 79%, Low = under 50%", () => {
    expect(dataConfidence({ verified: 8, total: 10 })).toBe("high");
    expect(dataConfidence({ verified: 5, total: 10 })).toBe("medium");
    expect(dataConfidence({ verified: 49, total: 100 })).toBe("low");
    expect(dataConfidence({ verified: 0, total: 0 })).toBe("low");
  });
});
