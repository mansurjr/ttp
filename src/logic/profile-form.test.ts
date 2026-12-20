// The "Build my plan" form (spec F3, 1.5): validation and the rows it saves.
import { describe, expect, it } from "vitest";
import { parseProfileForm as parseWith, toProfileRows } from "./profile-form";

// The currencies of the saved official rates in these tests.
const CURRENCIES = ["USD", "EUR", "KZT", "UZS"];
const parseProfileForm = (input: Record<string, unknown>) => parseWith(input, CURRENCIES);

const valid = {
  firstName: "Aziza",
  citizenship: "UZ",
  residenceCountry: "UZ",
  graduationYear: "2027",
  entryYear: "2027",
  gpaValue: "4.8",
  gpaScale: "5",
  diplomaType: "national",
  majorGroup: "computer_science",
  secondMajorGroup: "",
  satStatus: "taken",
  satScore: "1480",
  englishTest: "ielts",
  englishStatus: "taken",
  englishScore: "7.5",
  budgetAmount: "36000000",
  budgetCurrency: "UZS",
  fundingNeed: "nearly_full",
  wantedCountries: ["US", "HK", "AE"],
  avoidedCountries: [],
};

describe("parseProfileForm", () => {
  it("accepts a complete form", () => {
    const result = parseProfileForm(valid);
    expect(result.ok).toBe(true);
  });

  it("accepts students from any country (user decision, 19 Dec 2026)", () => {
    for (const citizenship of ["BR", "NG", "IN", "VN", "UZ"]) expect(parseProfileForm({ ...valid, citizenship }).ok).toBe(true);
  });

  it("rejects a citizenship or residence that is not an ISO country code", () => {
    for (const citizenship of ["OTHER", "XX", "br", "BRA"]) {
      expect(parseProfileForm({ ...valid, citizenship })).toMatchObject({ ok: false, errors: { citizenship: expect.any(String) } });
    }
    expect(parseProfileForm({ ...valid, residenceCountry: "ZZ" })).toMatchObject({ ok: false, errors: { residenceCountry: expect.any(String) } });
  });

  it("saves the residence country, or the citizenship when it is left blank", () => {
    const own = parseProfileForm({ ...valid, citizenship: "BR", residenceCountry: "PT" });
    const blank = parseProfileForm({ ...valid, citizenship: "BR", residenceCountry: "" });
    if (!own.ok || !blank.ok) throw new Error("expected valid forms");
    expect(toProfileRows(own.data).profile.residence_country).toBe("PT");
    expect(toProfileRows(blank.data).profile.residence_country).toBe("BR");
  });

  it("needs the start year and the citizenship (spec F3 required fields)", () => {
    const result = parseProfileForm({ ...valid, citizenship: "", entryYear: "" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.errors).sort()).toEqual(["citizenship", "entryYear"]);
  });

  it("asks for a score only when the test is taken", () => {
    expect(parseProfileForm({ ...valid, satStatus: "taken", satScore: "" }).ok).toBe(false);
    expect(parseProfileForm({ ...valid, satStatus: "not_taken", satScore: "" }).ok).toBe(true);
  });

  it("accepts iPhone/locale decimal commas in GPA, IELTS, TOEFL, and grouped budgets", () => {
    const comma = parseProfileForm({ ...valid, gpaValue: "3,8", gpaScale: "4", englishScore: "6,5", budgetAmount: "3 000" });
    expect(comma.ok).toBe(true);
    if (comma.ok) {
      expect(comma.data.gpaValue).toBe(3.8);
      expect(comma.data.englishScore).toBe(6.5);
      expect(comma.data.budgetAmount).toBe(3000);
    }
    const grouped = parseProfileForm({ ...valid, englishTest: "toefl", englishScore: "4,5", budgetAmount: "3,000" });
    expect(grouped.ok).toBe(true);
    if (grouped.ok) {
      expect(grouped.data.englishScore).toBe(4.5);
      expect(grouped.data.budgetAmount).toBe(3000);
    }
    expect(parseProfileForm({ ...valid, gpaValue: "3,8,5" }).ok).toBe(false);
  });

  it("checks score ranges: SAT 400-1600, IELTS 0-9, new TOEFL 1-6", () => {
    expect(parseProfileForm({ ...valid, satScore: "1700" }).ok).toBe(false);
    expect(parseProfileForm({ ...valid, englishScore: "9.5" }).ok).toBe(false);
    expect(parseProfileForm({ ...valid, englishTest: "toefl", englishScore: "5" }).ok).toBe(true);
    expect(parseProfileForm({ ...valid, englishTest: "toefl", englishScore: "90" }).ok).toBe(false);
  });

  it("enforces GPA maximums per fixed scale and custom scale", () => {
    expect(parseProfileForm({ ...valid, gpaValue: "9.9", gpaScale: "4" })).toMatchObject({ ok: false, errors: { gpaValue: expect.stringContaining("4") } });
    expect(parseProfileForm({ ...valid, gpaValue: "4.0", gpaScale: "4" }).ok).toBe(true);
    expect(parseProfileForm({ ...valid, gpaValue: "5.1", gpaScale: "5" }).ok).toBe(false);
    expect(parseProfileForm({ ...valid, gpaValue: "5.0", gpaScale: "5" }).ok).toBe(true);
    expect(parseProfileForm({ ...valid, gpaValue: "10.5", gpaScale: "10" }).ok).toBe(false);
    expect(parseProfileForm({ ...valid, gpaValue: "10", gpaScale: "10" }).ok).toBe(true);
    expect(parseProfileForm({ ...valid, gpaValue: "101", gpaScale: "100" }).ok).toBe(false);
    expect(parseProfileForm({ ...valid, gpaValue: "100", gpaScale: "100" }).ok).toBe(true);
    expect(parseProfileForm({ ...valid, gpaValue: "250", gpaScale: "other" }).ok).toBe(true);
    expect(parseProfileForm({ ...valid, gpaValue: "1500", gpaScale: "other" }).ok).toBe(false);
  });

  it("does not allow a country that is both wanted and avoided", () => {
    const result = parseProfileForm({ ...valid, avoidedCountries: ["US"] });
    expect(result).toMatchObject({ ok: false, errors: { avoidedCountries: expect.any(String) } });
  });

  it("asks for the budget in USD when its currency has no official rate (spec 4.5)", () => {
    const result = parseProfileForm({ ...valid, budgetCurrency: "TMT" });
    expect(result).toMatchObject({ ok: false, errors: { budgetCurrency: expect.stringContaining("USD") } });
  });

  it("rejects a currency that is not a 3-letter code", () => {
    for (const budgetCurrency of ["usd", "DOLLAR", "<b>"]) {
      expect(parseProfileForm({ ...valid, budgetCurrency })).toMatchObject({ ok: false, errors: { budgetCurrency: expect.any(String) } });
    }
  });
});

describe("toProfileRows", () => {
  it("never saves 'not taken yet' as 0 (spec F3)", () => {
    const result = parseProfileForm({ ...valid, satStatus: "not_taken", satScore: "" });
    if (!result.ok) throw new Error("expected a valid form");
    const { tests } = toProfileRows(result.data);
    expect(tests.find((t) => t.test_type === "sat")).toEqual({ test_type: "sat", status: "not_taken", overall: null, score_scale: "400-1600" });
  });

  it("saves the GPA exactly as entered, with its scale, and TOEFL with its scale (spec F3)", () => {
    const result = parseProfileForm({ ...valid, gpaValue: "8.7", gpaScale: "10", englishTest: "toefl", englishScore: "5" });
    if (!result.ok) throw new Error("expected a valid form");
    const { profile, tests } = toProfileRows(result.data);
    expect([profile.gpa_value, profile.gpa_scale]).toEqual([8.7, "10"]);
    expect(tests.find((t) => t.test_type === "toefl")).toEqual({ test_type: "toefl", status: "taken", overall: 5, score_scale: "1-6" });
  });

  it("maps the form to profile columns", () => {
    const result = parseProfileForm(valid);
    if (!result.ok) throw new Error("expected a valid form");
    const { profile } = toProfileRows(result.data);
    expect(profile).toMatchObject({
      first_name: "Aziza", citizenship: "UZ", residence_country: "UZ", entry_year: 2027, graduation_year: 2027,
      major: "computer_science", second_major: null, budget_amount: 36000000, budget_currency: "UZS",
      funding_need: "nearly_full", wanted_countries: ["US", "HK", "AE"], avoided_countries: [], is_demo_copy: false, onboarding_step: 4,
    });
  });
});
