// Display text for the Explorer list: unknown values say "Not confirmed", never $0 or 0% (spec 1.6 rule 2).
import { describe, expect, it } from "vitest";
import type { ExplorerItem } from "@/logic/explorer";
import { currencyFor, USD } from "@/lib/format";
import { publishedPrice } from "../format";
import { admitStat, deadlineStat, initials, satStat, shortDate, tuitionLimit, tuitionStat } from "./format";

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

  it("uses the same selected currency on lists, cost lines and the tuition slider", () => {
    const rates = { HKD: 8, KZT: 500 };
    const dates = { HKD: "2026-12-01", KZT: "2026-12-02" };
    const currency = currencyFor("KZT", rates, dates);
    const original = { amountMin: 260000, amountMax: 260000, currency: "HKD", year: "2027-28", sourceId: null };
    const school = item({ tuition: { original, usdCents: { low: 3_250_000, high: 3_250_000 } } });
    const stat = tuitionStat(school, rates, dates, currency);
    expect(stat.value).toBe("≈KZT 16,250,000");
    expect(stat.title).toContain("8 HKD (official rate of 1 Dec 2026)");
    expect(stat.title).toContain("500 KZT (official rate of 2 Dec 2026)");
    expect(publishedPrice(260000, null, "HKD", { currency, rates })).toBe(stat.value);
    expect(tuitionLimit(32_500, currency)).toBe("KZT 16,250,000");
    expect(tuitionStat(school, rates, dates, currencyFor("HKD", rates)).value).toBe("HKD 260,000");
    expect(tuitionStat(school, rates).value).toBe("≈$32,500");
    expect(publishedPrice(null, 260000, "HKD", { currency: USD, rates })).toBe("≈$32,500");
  });

  it("keeps a missing price or source rate unknown, and preserves a real zero", () => {
    const display = { currency: USD, rates: {} };
    expect(publishedPrice(null, null, "USD", display)).toBeNull();
    expect(publishedPrice(260000, 260000, "HKD", display)).toBeNull();
    expect(publishedPrice(0, 0, "USD", display)).toBe("$0");
    const original = { amountMin: 260000, amountMax: 260000, currency: "HKD", year: null, sourceId: null };
    expect(tuitionStat(item({ tuition: { original, usdCents: null } }), {}).known).toBe(false);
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
