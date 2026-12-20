import { describe, expect, it } from "vitest";
import { currencyFor, deadlineTime, money, moneyRange, partialRange, USD } from "./format";

describe("budget currency", () => {
  it("defaults to USD for guests and for missing or invalid rates", () => {
    expect(currencyFor(undefined, {})).toEqual(USD);
    expect(currencyFor("USD", { USD: 9 })).toEqual(USD);
    expect(currencyFor("KZT", {})).toEqual(USD);
    for (const rate of [0, -1, NaN, Infinity]) expect(currencyFor("KZT", { KZT: rate })).toEqual(USD);
  });

  it("uses unrounded USD cents, keeps ranges, and preserves the saved rate date", () => {
    const currency = currencyFor("UZS", { UZS: 12_500 }, { UZS: "2026-12-01" });
    expect(currency.rateDate).toBe("2026-12-01");
    expect(money(3_333_333, currency)).toBe("UZS 416,666,625");
    expect(moneyRange({ low: 1_000, high: 1_500 }, currency)).toBe("UZS 125,000 to UZS 187,500");
    expect(partialRange({ low: 0, high: 0 }, false, true, currency).text).toBe("UZS 0 for published costs");
  });
});

describe("deadlineTime", () => {
  it("reads a zone name as a city", () => {
    expect(deadlineTime("17:00:00", "Asia/Dubai")).toBe("17:00 Dubai time");
    expect(deadlineTime("23:59", "America/New_York")).toBe("23:59 New York time");
  });

  it("keeps short codes and works without a zone", () => {
    expect(deadlineTime("12:00:00", "HKT")).toBe("12:00 HKT");
    expect(deadlineTime("09:30:00", null)).toBe("09:30");
  });
});

describe("partialRange", () => {
  it("adds at least only when some costs are not published (spec F6)", () => {
    expect(partialRange({ low: 4200000, high: 4200000 }, true)).toEqual({ text: "$42,000", sentence: false });
    expect(partialRange({ low: 4200000, high: 4200000 }, false)).toEqual({ text: "at least $42,000", sentence: false });
  });

  it("never says at least $0", () => {
    expect(partialRange({ low: 0, high: 0 }, true).text).toBe("$0");
    expect(partialRange({ low: 0, high: 0 }, false)).toEqual({ text: "Could be $0 for the published costs. Other costs not confirmed.", sentence: true });
    expect(partialRange({ low: 0, high: 0 }, false, true)).toEqual({ text: "$0 for published costs", sentence: false });
  });
});
