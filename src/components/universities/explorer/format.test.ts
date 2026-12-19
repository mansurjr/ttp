// Display text for the Explorer list: unknown values say "Not confirmed", never $0 or 0% (spec 1.6 rule 2).
import { describe, expect, it } from "vitest";
import type { ExplorerItem } from "@/logic/explorer";
import { admitStat, deadlineStat, initials, satStat, shortDate, tuitionStat } from "./format";

const base: ExplorerItem = {
  id: "u", slug: "u", name: "U", country: "United States", countryCode: "US", city: null, tier: "official_bulk", type: null, logo: null,
  admitRate: null, tuition: null, tuitionWaived: null, sat: null, satMinimum: null, satPolicy: "unknown",
  majorGroups: [], programCount: 0, nextDeadline: null, website: null, funding: null,
};
const item = (extra: Partial<ExplorerItem>): ExplorerItem => ({ ...base, ...extra });

describe("initials for the logo placeholder", () => {
  it("takes the first letters of the first two real words", () => {
    expect(initials("Massachusetts Institute of Technology")).toBe("MI");
    expect(initials("The Hong Kong University of Science and Technology (HKUST)")).toBe("HK");
    expect(initials("NYU Abu Dhabi")).toBe("NA");
    expect(initials("Arizona College of Nursing-Dallas")).toBe("AC");
    expect(initials("Évora")).toBe("É");
  });
});

describe("stat columns", () => {
  it("missing data says Not confirmed", () => {
    for (const stat of [admitStat(base), tuitionStat(base, {}), satStat(base), deadlineStat(base)]) {
      expect(stat).toEqual({ value: "Not confirmed", known: false });
    }
  });

  it("acceptance rate with at most one decimal", () => {
    expect(admitStat(item({ admitRate: 0.046 })).value).toBe("4.6%");
    expect(admitStat(item({ admitRate: 0.5 })).value).toBe("50%");
  });

  it("tuition: exact US price; another currency is converted, rounded and shows the original on hover", () => {
    const original = { amountMin: 66720, amountMax: 66720, currency: "USD", year: "2026-27", sourceId: null };
    expect(tuitionStat(item({ tuition: { usdCents: { low: 6_672_000, high: 6_672_000 }, original } }), {})).toEqual({
      value: "$66,720", title: "Academic year 2026-27", known: true,
    });
    const hkd = { amountMin: 260000, amountMax: 260000, currency: "HKD", year: "2027-28", sourceId: null };
    const stat = tuitionStat(item({ tuition: { usdCents: { low: 3_318_358, high: 3_318_358 }, original: hkd } }), { HKD: 7.835202 }, { HKD: "2026-12-01" });
    expect(stat.value).toBe("≈$33,200");
    expect(stat.title).toContain("About $33,200 per year");
    expect(stat.title).toContain("HK$260,000 (2027-28)");
    expect(stat.title).toContain("1 USD = 7.8352 HKD (official rate of 1 Dec 2026)");
  });

  it("tuition waived by policy", () => {
    expect(tuitionStat(item({ tuitionWaived: { sourceId: null } }), {}).value).toBe("Waived");
  });

  it("SAT: middle 50%, a minimum, or the policy", () => {
    expect(satStat(item({ sat: { low: 1520, high: 1580 }, satPolicy: "required" }))).toEqual({ value: "1520–1580", title: "Required", known: true });
    expect(satStat(item({ satMinimum: 1350, satPolicy: "required" })).value).toBe("1350+");
    expect(satStat(item({ satPolicy: "optional" })).value).toBe("Optional");
  });

  it("deadline: short date, with the round written next to the label (not only on hover)", () => {
    expect(deadlineStat(item({ nextDeadline: { date: "2027-01-04", round: "regular", sourceId: null } }))).toEqual({ value: "4 Jan 2027", note: "Regular", known: true });
    expect(shortDate("2027-06-30")).toBe("30 Jun 2027");
  });
});
