import { describe, expect, it } from "vitest";
import type { AwardCheck } from "./eligibility";
import { HOME_COUNTRY_WARNING, homeCountryAwardCheck, isHomeCountryStudent } from "./home-country";

describe("isHomeCountryStudent", () => {
  it("is true only when the citizenship is the university's country", () => {
    expect(isHomeCountryStudent("HK", "HK")).toBe(true);
    expect(isHomeCountryStudent("hk", "HK")).toBe(true);
    expect(isHomeCountryStudent("BR", "HK")).toBe(false);
  });

  it("is false when either country is missing", () => {
    expect(isHomeCountryStudent("", "HK")).toBe(false);
    expect(isHomeCountryStudent(null, "HK")).toBe(false);
    expect(isHomeCountryStudent("HK", null)).toBe(false);
  });
});

describe("homeCountryAwardCheck", () => {
  const eligible: AwardCheck = { result: "eligible", openToMyCitizenship: "yes", reasons: [] };

  it("turns an eligible award into possibly eligible, citizenship not confirmed, with the reason", () => {
    expect(homeCountryAwardCheck(eligible)).toEqual({
      result: "possibly_eligible",
      openToMyCitizenship: "not_confirmed",
      reasons: [{ code: HOME_COUNTRY_WARNING }],
    });
    expect(eligible.result).toBe("eligible"); // the input is not changed
  });

  it("keeps a closed award or a failed rule as it is", () => {
    const closed: AwardCheck = { result: "closed", openToMyCitizenship: "yes", reasons: [{ code: "deadline_passed" }] };
    const failed: AwardCheck = { result: "not_eligible", openToMyCitizenship: "no", reasons: [{ code: "citizenship_not_listed" }] };
    expect(homeCountryAwardCheck(closed)).toBe(closed);
    expect(homeCountryAwardCheck(failed)).toBe(failed);
  });
});
