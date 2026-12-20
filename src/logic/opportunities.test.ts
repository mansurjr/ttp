// Opportunity Engine (spec 2.4, tests 26 to 30 in spec 8.4), on the real hand-checked seed data.
import { describe, expect, it } from "vitest";
import { buildChecked } from "../../scripts/data/checked";
import { evaluateUniversity, groupRecords, type StudentInput } from "./evaluate";
import { findOpportunities, fundingGroup, type OpportunityPath } from "./opportunities";

const TODAY = "2026-12-20";
const RATES = { HKD: 7.8 }; // the example rate in spec 5.2

// The demo student (spec 9.1).
const demo: StudentInput = {
  citizenship: "UZ", residenceCountry: "UZ", birthYear: 2009, graduationYear: 2027, entryYear: 2027,
  diplomaType: "national", majorGroup: "computer_science", secondMajorGroup: "computer_science",
  tests: { sat: 1480, ielts: 7.5 }, wantedCountries: ["US", "HK", "AE"], avoidedCountries: [],
  fundingNeed: "nearly_full", budget: { amount: 3000, currency: "USD" },
};
// Spec 8.4 test 27: the same student with lower scores.
const lower: StudentInput = { ...demo, tests: { sat: 1300, ielts: 6.0 } };

// MIT's Bachelor's programs and SAT rule come from College Scorecard in the real database (as in evaluate.test.ts).
const seed = buildChecked();
const mitId = seed.universities.find((u) => u.slug === "massachusetts-institute-of-technology")!.id;
const rows = {
  ...seed,
  programs: [...seed.programs, { id: "mit-cs", university_id: mitId, name: "Computer Science", degree_level: "bachelor", major_group: "computer_science", cip_code: "1107", language: null, duration_years: null, source_id: null }],
  requirements: [...seed.requirements, { id: "mit-sat", university_id: mitId, program_id: null, type: "sat_total", policy: "required" as const, minimum: null, range_low: 1520, range_high: 1580, range_is_derived: true, accepted_diplomas: null, rule: null, source_id: null }],
};
const records = groupRecords(rows);

const run = (student: StudentInput, today = TODAY) => findOpportunities({ student, records, rates: RATES, today });
const byId = (paths: OpportunityPath[], id: string) => {
  const path = paths.find((p) => p.id === id);
  if (!path) throw new Error(`no path ${id}`);
  return path;
};
const slugs = (path: OpportunityPath) => path.opened.map((o) => o.slug);

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

describe("Funding groups (spec 2.4)", () => {
  const group = (slug: string) => fundingGroup(evaluateUniversity(demo, records.find((r) => r.university.slug === slug)!, RATES, TODAY));

  it("MIT: full need by policy is group 1, NYU Abu Dhabi: need-based but competitive is group 2", () => {
    expect(group("massachusetts-institute-of-technology")).toBe(1);
    expect(group("nyu-abu-dhabi")).toBe(2);
  });

  it("HKUST: a gap remains even with full tuition (group 3)", () => {
    expect(group("hkust")).toBe(3);
  });

  it("MBZUAI and KFUPM: some costs are not published (group 4), never called affordable", () => {
    expect(group("mbzuai")).toBe(4);
    expect(group("kfupm")).toBe(4);
  });

  it("the situation today counts Matches, Not Yet and the funding groups", () => {
    expect(run(demo).today).toEqual({ matches: 4, notYet: 0, groups: { 1: 1, 2: 1, 3: 1, 4: 1 } });
  });
});

describe("Demo student (spec 8.4 test 26)", () => {
  const { paths } = run(demo);

  it("best move: add Saudi Arabia, which opens KFUPM", () => {
    expect(paths[0].id).toBe("country_SA");
    expect(paths[0].change).toEqual({ kind: "country", add: "SA", name: "Saudi Arabia" });
    expect(slugs(paths[0])).toEqual(["kfupm"]);
    expect(paths[0].opened[0]).toMatchObject({ from: "not_chosen", group: 4, tuitionWaived: true });
    expect(paths[0].opened[0].deadline).toMatchObject({ date: "2027-02-11", daysLeft: 53 });
  });

  it("KFUPM card: confirmed minimum SAT 1350 against 1480; living costs and the English rule not confirmed", () => {
    const kfupm = paths[0].opened[0];
    expect(kfupm.confirmed).toContainEqual(expect.objectContaining({ code: "sat_minimum", minimum: 1350, have: 1480 }));
    expect(kfupm.notConfirmed.map((n) => n.code)).toEqual(expect.arrayContaining(["living_costs", "english_rule"]));
    expect(kfupm.funding).toContainEqual(expect.objectContaining({ kind: "waiver", certainty: "policy" }));
  });

  it("SAT +100 opens no new program, and is kept at the bottom part", () => {
    const sat100 = byId(paths, "sat_100");
    expect(sat100.change).toEqual({ kind: "sat", from: 1480, to: 1580 });
    expect(sat100.opened).toEqual([]);
    expect(sat100.opensNothing).toBe(true);
    expect(paths.indexOf(sat100)).toBeGreaterThan(0);
  });

  it("tests SAT +25, +50, +100 and IELTS +0.5, but no program path when the second major is the same", () => {
    expect(paths.map((p) => p.id).sort()).toEqual(["country_SA", "ielts_05", "sat_100", "sat_25", "sat_50", "year_next"]);
  });

  it("every path that opens nothing comes after every path that opens something", () => {
    const firstNothing = paths.findIndex((p) => p.opensNothing);
    expect(paths.slice(firstNothing).every((p) => p.opensNothing)).toBe(true);
  });
});

describe("Lower scores (spec 8.4 test 27)", () => {
  const { paths } = run(lower);

  it("best move: IELTS +0.5 opens MBZUAI (43 days left, the IELTS rule needs 30)", () => {
    expect(paths[0].id).toBe("ielts_05");
    expect(paths[0].change).toEqual({ kind: "ielts", from: 6, to: 6.5 });
    expect(slugs(paths[0])).toEqual(["mbzuai"]);
    expect(paths[0].opened[0]).toMatchObject({ from: "not_yet", group: 4 });
    expect(paths[0].opened[0].deadline).toMatchObject({ date: "2027-02-01", daysLeft: 43 });
    expect(paths[0].tooLate).toEqual([]);
  });

  it("SAT +50 alone opens nothing, because KFUPM is in a country she has not chosen yet", () => {
    const sat50 = byId(paths, "sat_50");
    expect(sat50.opened).toEqual([]);
    expect(sat50.opensNothing).toBe(true);
    expect(sat50.blockedByCountry).toEqual([expect.objectContaining({ slug: "kfupm", countryCode: "SA", country: "Saudi Arabia" })]);
  });

  it("adding Saudi Arabia shows KFUPM as new in Not Yet (needs SAT 1350), not as a Match", () => {
    const sa = byId(paths, "country_SA");
    expect(sa.opened).toEqual([]);
    expect(sa.newNotYet).toEqual([expect.objectContaining({ slug: "kfupm", blockers: [expect.objectContaining({ code: "sat_below_minimum", target: 1350 })] })]);
  });

  it("time check: with 20 days left, the IELTS path is not enough time for this start year", () => {
    const late = run(lower, "2027-01-12");
    const ielts = byId(late.paths, "ielts_05");
    expect(ielts.opened).toEqual([]);
    expect(ielts.tooLate.map((o) => o.slug)).toEqual(["mbzuai"]);
    expect(ielts.opensNothing).toBe(false);
  });
});

describe("Safety and stability (spec 8.4 tests 28 to 30)", () => {
  it("never changes the saved profile (test 28)", () => {
    const student = deepFreeze(structuredClone(demo));
    expect(() => run(student)).not.toThrow();
    expect(student).toEqual(demo);
  });

  it("never suggests an avoided country (test 29)", () => {
    const { paths } = run({ ...demo, avoidedCountries: ["SA"] });
    expect(paths.some((p) => p.change.kind === "country" && p.change.add === "SA")).toBe(false);
    expect(paths.some((p) => slugs(p).includes("kfupm"))).toBe(false);
  });

  it("gives the same paths in the same order every time, whatever the record order (test 30)", () => {
    const ids = run(lower).paths.map((p) => p.id);
    expect(run(lower).paths.map((p) => p.id)).toEqual(ids);
    expect(findOpportunities({ student: lower, records: [...records].reverse(), rates: RATES, today: TODAY }).paths.map((p) => p.id)).toEqual(ids);
  });
});

describe("Scenarios (spec 2.4)", () => {
  it("SAT targets stop at 1600, and the same target is tested once", () => {
    const ids = run({ ...demo, tests: { sat: 1560, ielts: 7.5 } }).paths.filter((p) => p.change.kind === "sat").map((p) => p.change);
    expect(ids).toEqual(expect.arrayContaining([{ kind: "sat", from: 1560, to: 1585 }, { kind: "sat", from: 1560, to: 1600 }]));
    expect(ids).toHaveLength(2);
  });

  it("no score path for a test the student has not taken, and no IELTS above 9.0", () => {
    const kinds = run({ ...demo, tests: { ielts: 9 } }).paths.map((p) => p.change.kind);
    expect(kinds).not.toContain("sat");
    expect(kinds).not.toContain("ielts");
  });

  it("tests the second-choice major when it is different", () => {
    const { paths } = run({ ...demo, secondMajorGroup: "engineering" });
    expect(byId(paths, "major_engineering").change).toEqual({ kind: "major", from: "computer_science", to: "engineering" });
  });

  it("no country path when every country is already open (no wanted list)", () => {
    expect(run({ ...demo, wantedCountries: [] }).paths.some((p) => p.change.kind === "country")).toBe(false);
  });

  it("next start year is tested with effort 3", () => {
    expect(byId(run(demo).paths, "year_next")).toMatchObject({ change: { kind: "year", from: 2027, to: 2028 }, effort: 3 });
  });

  it("records real programIds on opened programs for chosen_paths persistence", () => {
    const kfupm = byId(run(demo).paths, "country_SA").opened[0];
    expect(kfupm.programId).toBeTruthy();
  });

  it("does not count unrelated CS/Architecture programs as Law matches or newly opened Law paths", () => {
    const lawStudent: StudentInput = { ...demo, majorGroup: "law", secondMajorGroup: null };
    const lawResult = run(lawStudent);
    expect(lawResult.today.matches).toBe(0);
    expect(lawResult.paths.every((p) => p.opened.length === 0)).toBe(true);

    // Germany alone, planned tests (no scores yet), zero budget: adding UAE must NOT count NYUAD CS as a Law opening.
    const germanyLaw: StudentInput = {
      ...lawStudent,
      tests: {},
      wantedCountries: ["DE"],
      budget: { amount: 0, currency: "USD" },
    };
    const deResult = run(germanyLaw);
    expect(deResult.today.matches).toBe(0);
    expect(deResult.paths.every((p) => p.opened.length === 0)).toBe(true);
  });
});
