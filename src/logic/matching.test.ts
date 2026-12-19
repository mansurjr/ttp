// Matching step 1: blockers (spec 4.1). Cases come from spec 4.1, 5.1, 9.1 and tests 5, 6, 8, 29 in 8.4.
import { describe, expect, it } from "vitest";
import { classifyProgram, type ProgramFacts, type StudentProfile } from "./matching";

const TODAY = "2026-12-20"; // demo day (spec 1.7)

// The demo student (spec 9.1), with the fields added in the review (residence, graduation year, diploma).
const demo: StudentProfile = {
  citizenship: "UZ", residenceCountry: "UZ", birthYear: 2009, graduationYear: 2027, entryYear: 2027,
  diplomaType: "national", majorGroup: "computer_science",
  tests: { sat: 1480, ielts: 7.5 },
  wantedCountries: ["US", "HK", "AE"], avoidedCountries: [], fundingNeed: "nearly_full",
};

const program = (facts: Partial<ProgramFacts>): ProgramFacts => ({
  countryCode: "US", degreeLevel: "bachelor", majorGroup: "computer_science", requirements: [], applicationDeadlines: [], ...facts,
});

const mit = program({
  countryCode: "US",
  requirements: [{ type: "sat_total", policy: "required", rangeLow: 1520, rangeHigh: 1580 }],
  applicationDeadlines: [{ entryYear: 2027, date: "2027-01-04" }],
});
const nyuad = program({
  countryCode: "AE",
  requirements: [{ type: "sat_total", policy: "optional" }],
  applicationDeadlines: [{ entryYear: 2027, date: "2027-01-01" }, { entryYear: 2027, date: "2027-01-05" }],
});
const mbzuai = program({
  countryCode: "AE",
  requirements: [
    { type: "ielts", policy: "required", minimum: 6.5 },
    { type: "toefl_ibt_legacy", policy: "required", minimum: 90 },
    { type: "toefl_ibt_2026", policy: "required", minimum: 4.5 },
  ],
  applicationDeadlines: [{ entryYear: 2027, date: "2027-02-01" }],
});
const kfupm = program({
  countryCode: "SA",
  requirements: [
    { type: "sat_total", policy: "required", minimum: 1350 },
    { type: "graduation_window", policy: "required", rule: { graduated_within_years: 2 } },
  ],
  applicationDeadlines: [{ entryYear: 2027, date: "2027-02-11" }],
});
const hkust = program({
  countryCode: "HK",
  requirements: [{ type: "ielts", policy: "required" }], // minimum not confirmed
  applicationDeadlines: [{ entryYear: 2027, date: "2027-06-30" }],
});

const withSaudi: StudentProfile = { ...demo, wantedCountries: [...demo.wantedCountries, "SA"] };

describe("The demo student (spec 9.2)", () => {
  it("passes every published minimum, so her Not Yet list is empty", () => {
    for (const p of [mit, nyuad, mbzuai, hkust]) expect(classifyProgram(demo, p, TODAY).list).toBe("match");
    expect(classifyProgram(withSaudi, kfupm, TODAY).list).toBe("match");
  });

  it("keeps KFUPM out of the three lists while Saudi Arabia is not chosen (spec 4.1, Hidden Gem)", () => {
    expect(classifyProgram(demo, kfupm, TODAY).list).toBe("not_chosen");
  });

  it("keeps a country the student did not choose out of Not a Fit too, even when its deadline passed", () => {
    expect(classifyProgram(demo, kfupm, "2027-03-01").list).toBe("not_chosen");
  });

  it("treats every country as chosen when the student chose none", () => {
    expect(classifyProgram({ ...demo, wantedCountries: [] }, kfupm, TODAY).list).toBe("match");
  });
});

describe("Not Yet: something blocks you, but you can fix it", () => {
  const noSat: StudentProfile = { ...withSaudi, tests: { ielts: 7.5 } };

  it("no SAT: NYU Abu Dhabi stays (optional), MIT and KFUPM go to Not Yet (test 5)", () => {
    expect(classifyProgram(noSat, nyuad, TODAY).list).toBe("match");
    expect(classifyProgram(noSat, mit, TODAY)).toMatchObject({ list: "not_yet", blockers: [{ code: "sat_missing" }] });
    expect(classifyProgram(noSat, kfupm, TODAY)).toMatchObject({ list: "not_yet", blockers: [{ code: "sat_missing", target: 1350 }] });
  });

  it("IELTS 6.0: MBZUAI goes to Not Yet with the target 6.5 (test 6)", () => {
    const result = classifyProgram({ ...demo, tests: { sat: 1480, ielts: 6.0 } }, mbzuai, TODAY);
    expect(result.list).toBe("not_yet");
    expect(result.blockers).toEqual([{ code: "english_below_minimum", test: "ielts", have: 6.0, target: 6.5 }]);
  });

  it("SAT 1300: KFUPM goes to Not Yet with the target 1350 (spec 9.2 What-If)", () => {
    const result = classifyProgram({ ...withSaudi, tests: { sat: 1300, ielts: 7.5 } }, kfupm, TODAY);
    expect(result.blockers).toEqual([{ code: "sat_below_minimum", have: 1300, target: 1350 }]);
  });

  it("a diploma the university does not accept → Not Yet", () => {
    const strict = program({ requirements: [{ type: "diploma", policy: "required", acceptedDiplomas: ["a_level", "ib"] }], applicationDeadlines: [{ entryYear: 2027, date: "2027-01-15" }] });
    expect(classifyProgram(demo, strict, TODAY)).toMatchObject({ list: "not_yet", blockers: [{ code: "diploma_not_accepted" }] });
  });
});

describe("Test scales (spec F3)", () => {
  it("TOEFL 5 on the new 1-6 scale is compared with 4.5, never read as 5 out of 120 (test 8)", () => {
    const toeflOnly: StudentProfile = { ...demo, tests: { sat: 1480, toefl: { score: 5, scale: "1-6" } } };
    expect(classifyProgram(toeflOnly, mbzuai, TODAY).list).toBe("match");
  });
});

describe("Not a Fit: cannot be fixed this year", () => {
  it("a country the student avoids → Not a Fit (test 29)", () => {
    const result = classifyProgram({ ...demo, avoidedCountries: ["SA"] }, kfupm, TODAY);
    expect(result).toMatchObject({ list: "not_fit", blockers: [{ code: "country_avoided" }] });
  });

  it("no Bachelor's program → Not a Fit", () => {
    expect(classifyProgram(demo, program({ degreeLevel: "master" }), TODAY).list).toBe("not_fit");
  });

  it("every 2027 deadline has passed → Not a Fit, show next year (spec 5.5)", () => {
    const result = classifyProgram(demo, mit, "2027-01-05");
    expect(result).toMatchObject({ list: "not_fit", blockers: [{ code: "deadline_passed" }] });
  });

  it("one round closed but a later one open → still a match (NYU Abu Dhabi on 2 January)", () => {
    expect(classifyProgram(demo, nyuad, "2027-01-02").list).toBe("match");
  });

  it("finished school too long ago for KFUPM → Not a Fit", () => {
    const result = classifyProgram({ ...withSaudi, graduationYear: 2024 }, kfupm, TODAY);
    expect(result).toMatchObject({ list: "not_fit", blockers: [{ code: "graduation_window" }] });
  });

  it("citizenship not accepted → Not a Fit", () => {
    const result = classifyProgram(demo, program({ acceptedCitizenships: ["AE"], applicationDeadlines: [{ entryYear: 2027, date: "2027-01-15" }] }), TODAY);
    expect(result).toMatchObject({ list: "not_fit", blockers: [{ code: "citizenship_not_accepted" }] });
  });
});

describe("Unknown is not a failure (spec 4.1, rule 2 of 1.6)", () => {
  it("English required with an unknown minimum stays in Matches, with a Not confirmed warning", () => {
    const result = classifyProgram(demo, hkust, TODAY);
    expect(result.list).toBe("match");
    expect(result.warnings).toContainEqual({ code: "english_minimum_not_confirmed" });
  });

  it("no deadline for the start year stays in Matches, with a warning", () => {
    const result = classifyProgram(demo, program({ applicationDeadlines: [] }), TODAY);
    expect(result.list).toBe("match");
    expect(result.warnings).toContainEqual({ code: "deadline_not_confirmed" });
  });

  it("a test scale with no published minimum is not compared, and says so", () => {
    const legacyOnly = program({ requirements: [{ type: "toefl_ibt_legacy", policy: "required", minimum: 90 }], applicationDeadlines: [{ entryYear: 2027, date: "2027-02-01" }] });
    const result = classifyProgram({ ...demo, tests: { sat: 1480, toefl: { score: 5, scale: "1-6" } } }, legacyOnly, TODAY);
    expect(result.list).toBe("match");
    expect(result.warnings).toContainEqual({ code: "english_scale_not_comparable" });
  });
});
