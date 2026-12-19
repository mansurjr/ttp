import { describe, expect, it } from "vitest";
import { cleanUrl, countryFromState } from "./lib";

describe("College Scorecard helpers", () => {
  it("treats Scorecard's missing-value codes as no link", () => {
    expect(cleanUrl("NA")).toBeNull();
    expect(cleanUrl("NULL")).toBeNull();
    expect(cleanUrl("")).toBeNull();
    expect(cleanUrl("web.mit.edu/")).toBe("https://web.mit.edu/");
    expect(cleanUrl("https://www.amherst.edu")).toBe("https://www.amherst.edu");
  });

  it("gives territories and freely associated states their own country", () => {
    expect(countryFromState("MA")).toEqual({ code: "US", name: "United States" });
    expect(countryFromState("PR")).toEqual({ code: "PR", name: "Puerto Rico" });
    expect(countryFromState("FM")).toEqual({ code: "FM", name: "Micronesia" });
    expect(countryFromState("MH")).toEqual({ code: "MH", name: "Marshall Islands" });
  });
});
