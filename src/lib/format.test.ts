import { describe, expect, it } from "vitest";
import { deadlineTime, partialRange } from "./format";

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
