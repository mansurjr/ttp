import { describe, expect, it } from "vitest";
import { countBack, shortName } from "./task-dates";

describe("countBack (spec F10: code counts dates back from the real deadline)", () => {
  it("counts days back from the deadline", () => {
    expect(countBack("2027-06-30", 45, "2026-12-19")).toEqual({ due: "2027-05-16", urgent: false });
    expect(countBack("2027-02-01", 30, "2026-12-19")).toEqual({ due: "2027-01-02", urgent: false });
  });

  it("dates a passed day today and marks it Urgent", () => {
    expect(countBack("2027-01-04", 45, "2026-12-19")).toEqual({ due: "2026-12-19", urgent: true });
  });

  it("keeps the deadline day itself when 0 days back", () => {
    expect(countBack("2027-01-04", 0, "2026-12-19")).toEqual({ due: "2027-01-04", urgent: false });
  });
});

describe("shortName", () => {
  it("uses the short name in brackets", () => {
    expect(shortName("The Hong Kong University of Science and Technology (HKUST)")).toBe("HKUST");
    expect(shortName("NYU Abu Dhabi")).toBe("NYU Abu Dhabi");
  });
});
