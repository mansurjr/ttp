import { describe, expect, it } from "vitest";
import { buildBenchmarks, summarize, universityFigures, yearlyTuition, type BenchmarkRow, type TuitionRow } from "./benchmarks";

describe("summarize", () => {
  it("gives the median and the average", () => {
    expect(summarize([30, 10, 20])).toEqual({ median: 20, average: 20, count: 3 });
    expect(summarize([10, 20, 30, 100])).toEqual({ median: 25, average: 40, count: 4 });
  });

  it("returns null without data, instead of a made-up 0 (rule 2)", () => {
    expect(summarize([])).toBeNull();
  });
});

describe("buildBenchmarks", () => {
  const row = (r: Partial<BenchmarkRow>): BenchmarkRow => ({ tuitionCents: null, admitRate: null, satLow: null, satHigh: null, ...r });

  it("leaves out unknown values: a missing tuition is not $0, a published $0 is", () => {
    const b = buildBenchmarks([row({ tuitionCents: 1_000_000 }), row({ tuitionCents: 3_000_000 }), row({}), row({ tuitionCents: 0 })]);
    expect(b.tuitionCents).toEqual({ median: 1_000_000, average: 1_333_333, count: 3 });
  });

  it("uses the middle of each SAT range, only when both ends are published", () => {
    const b = buildBenchmarks([row({ satLow: 1200, satHigh: 1400 }), row({ satLow: 1000, satHigh: 1200 }), row({ satLow: 1300 })]);
    expect(b.satMid).toEqual({ median: 1200, average: 1200, count: 2 });
  });

  it("keeps the acceptance rate as a share, rounded to 4 places", () => {
    const b = buildBenchmarks([row({ admitRate: 0.1 }), row({ admitRate: 0.2 }), row({ admitRate: 0.4 })]);
    expect(b.admitRate).toEqual({ median: 0.2, average: 0.2333, count: 3 });
  });
});

describe("universityFigures", () => {
  it("adds the tuition lines and reads the SAT total range", () => {
    const figures = universityFigures({
      admitRate: 0.046,
      tuition: [{ amountMin: 60000, amountMax: 60000, currency: "USD" }, { amountMin: 6720, amountMax: 6720, currency: "USD" }],
      satTotal: { low: 1520, high: 1580 },
      rates: { USD: 1 },
    });
    expect(figures).toEqual({ tuitionCents: 6_672_000, admitRate: 0.046, satLow: 1520, satHigh: 1580 });
  });

  it("converts another currency at the official rate, and gives null without a rate", () => {
    const hkd = [{ amountMin: 260000, amountMax: 260000, currency: "HKD" }];
    expect(universityFigures({ admitRate: null, tuition: hkd, satTotal: null, rates: { USD: 1, HKD: 7.8 } }).tuitionCents).toBe(3_333_333);
    expect(universityFigures({ admitRate: null, tuition: hkd, satTotal: null, rates: { USD: 1 } }).tuitionCents).toBeNull();
  });

  it("uses the middle of a published tuition range", () => {
    expect(universityFigures({ admitRate: null, tuition: [{ amountMin: 20000, amountMax: 30000, currency: "USD" }], satTotal: null, rates: { USD: 1 } }).tuitionCents).toBe(2_500_000);
  });
});

describe("yearlyTuition", () => {
  const row = (r: Partial<TuitionRow>): TuitionRow => ({ university_id: "u", program_id: null, amount_min: 1000, amount_max: 1000, currency: "USD", payment_frequency: "yearly", ...r });

  it("prefers the university-wide price, so program prices are not added together", () => {
    expect(yearlyTuition([row({ program_id: "p", amount_min: 9000, amount_max: 9000 }), row({})])).toEqual([{ amountMin: 1000, amountMax: 1000, currency: "USD" }]);
  });

  it("turns a semester or monthly price into a yearly one, and skips a one-time charge", () => {
    expect(yearlyTuition([row({ payment_frequency: "semester" })])[0].amountMin).toBe(2000);
    expect(yearlyTuition([row({ payment_frequency: "monthly" })])[0].amountMax).toBe(12000);
    expect(yearlyTuition([row({ payment_frequency: "once" })])).toEqual([]);
  });

  it("has nothing to say without a tuition row", () => {
    expect(yearlyTuition([])).toEqual([]);
  });
});
