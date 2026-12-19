// Funding check (spec F7). Cases from spec 5.1 (HKUST awards) and the checked data.
import { describe, expect, it } from "vitest";
import { checkAward, fundingTypeLabel, type AwardFacts } from "./eligibility";
import type { StudentProfile } from "./matching";

const TODAY = "2026-12-20";
const demo: StudentProfile = {
  citizenship: "UZ", residenceCountry: "UZ", birthYear: 2009, graduationYear: 2027, entryYear: 2027,
  diplomaType: "national", majorGroup: "computer_science", tests: { sat: 1480, ielts: 7.5 },
  wantedCountries: ["US", "HK", "AE"], avoidedCountries: [], fundingNeed: "nearly_full",
};

const award = (facts: Partial<AwardFacts>): AwardFacts => ({ citizenshipRule: "all", eligibleCitizenships: null, rules: null, deadline: null, ...facts });

describe("Funding check (spec F7)", () => {
  it("all published rules met → Eligible to apply, open to my citizenship: Yes (MIT need-based aid)", () => {
    expect(checkAward(demo, award({}), TODAY)).toEqual({ result: "eligible", openToMyCitizenship: "yes", reasons: [] });
  });

  it("nationality list not confirmed → Possibly eligible (HKUST Global Learners, spec 5.1)", () => {
    const result = checkAward(demo, award({ citizenshipRule: "not_confirmed" }), TODAY);
    expect(result.result).toBe("possibly_eligible");
    expect(result.openToMyCitizenship).toBe("not_confirmed");
  });

  it("deadline passed → Closed (HKUST Future Leaders, 2 December 2026)", () => {
    expect(checkAward(demo, award({ citizenshipRule: "not_confirmed", deadline: "2026-12-02" }), TODAY).result).toBe("closed");
  });

  it("the deadline day itself is still open", () => {
    expect(checkAward(demo, award({ deadline: "2026-12-20" }), TODAY).result).toBe("eligible");
  });

  it("a list of countries without Uzbekistan → Not eligible, open to my citizenship: No", () => {
    const result = checkAward(demo, award({ citizenshipRule: "listed", eligibleCitizenships: ["KZ", "KG"] }), TODAY);
    expect(result).toEqual({ result: "not_eligible", openToMyCitizenship: "no", reasons: [{ code: "citizenship_not_listed" }] });
  });

  it("KFUPM waiver: living outside Saudi Arabia → Eligible; living in Saudi Arabia → Not eligible", () => {
    const kfupm = award({ rules: { must_live_outside: "SA" } });
    expect(checkAward(demo, kfupm, TODAY).result).toBe("eligible");
    expect(checkAward({ ...demo, residenceCountry: "SA" }, kfupm, TODAY)).toMatchObject({ result: "not_eligible", reasons: [{ code: "residence" }] });
  });

  it("a rule we cannot check because a profile field is empty → Possibly eligible, never Not eligible", () => {
    const kfupm = award({ rules: { must_live_outside: "SA" } });
    expect(checkAward({ ...demo, residenceCountry: null }, kfupm, TODAY)).toMatchObject({ result: "possibly_eligible", reasons: [{ code: "residence_unknown" }] });
  });

  it("age limit (El-Yurt Umidi: up to 25) is checked against the start year", () => {
    const capped = award({ rules: { max_age: 25 } });
    expect(checkAward(demo, capped, TODAY).result).toBe("eligible");
    expect(checkAward({ ...demo, birthYear: 2000 }, capped, TODAY)).toMatchObject({ result: "not_eligible", reasons: [{ code: "age" }] });
  });
});

describe("Type labels (spec F7: never 'fully funded' if it covers only tuition)", () => {
  it("full ride only when tuition and living costs are covered", () => {
    expect(fundingTypeLabel({ type: "full_ride", covers: ["tuition", "housing", "food"] })).toBe("full_ride");
    expect(fundingTypeLabel({ type: "full_ride", covers: ["tuition"] })).toBe("full_tuition");
  });
});
