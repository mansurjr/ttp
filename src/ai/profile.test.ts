import { describe, expect, it } from "vitest";
import { profileText } from "@/content/profile";
import { filledFields, missingInformation, stableJson, toAiProfile, type ProfileRows } from "./profile";

// The demo student (spec 9.1).
const demo = (over: Partial<ProfileRows> = {}): ProfileRows => ({
  profile: {
    citizenship: "UZ", residence_country: "UZ", graduation_year: 2027, entry_year: 2027, gpa_value: "4.80", gpa_scale: "5",
    diploma_type: "national", major: "computer_science", second_major: "computer_science", budget_amount: "3000.00",
    budget_currency: "USD", funding_need: "nearly_full", wanted_countries: ["US", "HK", "AE"], avoided_countries: [],
  },
  tests: [
    { test_type: "sat", status: "taken", overall: "1480.00", score_scale: "400-1600" },
    { test_type: "ielts", status: "taken", overall: "7.50", score_scale: "0-9" },
  ],
  activities: [],
  honors: [],
  ...over,
});

describe("toAiProfile (spec 6.6: no name, email or school)", () => {
  it("keeps numbers exactly and names countries", () => {
    const p = toAiProfile(demo());
    expect(p.gpa).toEqual({ value: 4.8, scale: "5" });
    expect(p.tests.sat).toEqual({ status: "taken", score: 1480, scale: "400-1600" });
    expect(p.budget).toEqual({ amount: 3000, currency: "USD", per: "year" });
    expect(p.citizenship).toBe("Uzbekistan");
    expect(p.wanted_countries).toHaveLength(3);
    expect(p.wanted_countries[0]).toBe("United States");
    expect(p.wanted_countries[1]).toBe("Hong Kong"); // the form's name, not Intl's "Hong Kong SAR China"
    expect(p.major).toBe("Computer science");
    expect(p.second_major).toBeNull(); // same as the first choice
    expect(Object.keys(p)).not.toContain("first_name");
  });

  it("never turns 'Not taken yet' into 0 (spec F3)", () => {
    const p = toAiProfile(demo({ tests: [{ test_type: "sat", status: "not_taken", overall: null, score_scale: "400-1600" }] }));
    expect(p.tests.sat).toEqual({ status: "not_taken", score: null, scale: "400-1600" });
    expect(p.tests.ielts.status).toBe("not_entered");
  });
});

describe("filled and missing fields (spec F8 'Done when')", () => {
  it("deleting the IELTS score moves it to missing information", () => {
    const before = toAiProfile(demo());
    expect(filledFields(before)).toContain("ielts");
    expect(missingInformation(before)).not.toContain(profileText.missingLabels.english);

    const after = toAiProfile(demo({ tests: demo().tests.filter((t) => t.test_type !== "ielts") }));
    expect(filledFields(after)).not.toContain("ielts");
    expect(missingInformation(after)).toContain(profileText.missingLabels.english);
  });

  it("does not call a budget of 0 missing", () => {
    const p = toAiProfile(demo({ profile: { ...demo().profile, budget_amount: 0 } }));
    expect(filledFields(p)).toContain("budget");
    expect(missingInformation(p)).not.toContain(profileText.missingLabels.budget);
  });
});

describe("stableJson", () => {
  it("gives the same text for the same data in any key order", () => {
    expect(stableJson({ b: 1, a: [1, { d: 2, c: 3 }] })).toBe(stableJson({ a: [1, { c: 3, d: 2 }], b: 1 }));
  });
});
