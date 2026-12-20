// End-to-end check of the demo table in spec 5.2, using the real hand-checked seed data.
import { describe, expect, it } from "vitest";
import { buildChecked } from "../../scripts/data/checked";
import { evaluateUniversity, groupRecords, isRequestedMatch, type StudentInput } from "./evaluate";

const TODAY = "2026-12-20";
const RATES = { HKD: 7.8 }; // the example rate in spec 5.2

// The demo student (spec 9.1).
const demo: StudentInput = {
  citizenship: "UZ", residenceCountry: "UZ", birthYear: 2009, graduationYear: 2027, entryYear: 2027,
  diplomaType: "national", majorGroup: "computer_science", secondMajorGroup: "computer_science",
  tests: { sat: 1480, ielts: 7.5 }, wantedCountries: ["US", "HK", "AE"], avoidedCountries: [],
  fundingNeed: "nearly_full", budget: { amount: 3000, currency: "USD" },
};

// MIT's Bachelor's programs and SAT rule come from College Scorecard in the real database (mergeDatasets).
// Here they are added by hand, with the Scorecard values (SAT required, 1520-1580).
const seed = buildChecked();
const mitId = seed.universities.find((u) => u.slug === "massachusetts-institute-of-technology")!.id;
const rows = {
  ...seed,
  programs: [...seed.programs, { id: "mit-cs", university_id: mitId, name: "Computer Science", degree_level: "bachelor", major_group: "computer_science", cip_code: "1107", language: null, duration_years: null, source_id: null }],
  requirements: [...seed.requirements, { id: "mit-sat", university_id: mitId, program_id: null, type: "sat_total", policy: "required" as const, minimum: null, range_low: 1520, range_high: 1580, range_is_derived: true, accepted_diplomas: null, rule: null, source_id: null }],
};
const records = groupRecords(rows);
const card = (slug: string, student: StudentInput = demo) => {
  const record = records.find((r) => r.university.slug === slug);
  if (!record) throw new Error(`no record ${slug}`);
  return evaluateUniversity(student, record, RATES, TODAY);
};

describe("Demo student (spec 5.2)", () => {
  it("MIT: gap today $89,760, the university decides the family share, money 90, Ambitious", () => {
    const mit = card("massachusetts-institute-of-technology");
    expect(mit.xray.gapToday).toEqual({ low: 8976000, high: 8976000 });
    expect(mit.xray.gapIfFunded).toEqual({ decidedByUniversity: true, certainty: "policy" });
    expect(mit.money).toEqual({ score: 90, provisional: false });
    expect(mit.level.level).toBe("ambitious");
    expect(mit.list).toBe("match");
  });

  it("NYU Abu Dhabi: depends on the aid offer, money 52, Ambitious", () => {
    const nyuad = card("nyu-abu-dhabi");
    expect(nyuad.xray.gapIfFunded).toEqual({ decidedByUniversity: true, certainty: "competitive" });
    expect(nyuad.money.score).toBe(52);
    expect(nyuad.level.level).toBe("ambitious");
  });

  it("MBZUAI: at least $42,000 today, $0 with the top award, money 53 provisional", () => {
    const mbzuai = card("mbzuai");
    expect(mbzuai.xray.gapToday).toEqual({ low: 4200000, high: 4200000 });
    expect(mbzuai.xray.costsComplete).toBe(false); // "at least"
    expect(mbzuai.xray.gapIfFunded).toEqual({ low: 0, high: 0 });
    expect(mbzuai.money).toEqual({ score: 53, provisional: true });
    expect(mbzuai.level.level).toBe("ambitious");
  });

  it("HKUST: about $41,400 to $45,200 today, $8,000 to $11,900 with full tuition, money 41", () => {
    const hkust = card("hkust");
    expect(hkust.xray.gapToday).toEqual({ low: 4135897, high: 4520512 }); // each line converted separately
    expect(hkust.xray.gapIfFunded).toEqual({ low: 802564, high: 1187179 });
    expect(hkust.money.score).toBe(41);
    expect(hkust.level.level).toBe("ambitious");
    // Future Leaders closed on 2 December 2026; Global Learners is possibly eligible (spec 5.1).
    expect(hkust.awards.map((a) => [a.name, a.check.result])).toEqual([
      ["Global Learners Scholarship", "possibly_eligible"],
      ["Future Leaders Award", "closed"],
      ["Beyond Academic Admissions Scholarship", "closed"],
    ]);
  });

  it("KFUPM: tuition waived, other costs not confirmed, money 80 provisional, Target, not chosen yet", () => {
    const kfupm = card("kfupm");
    expect(kfupm.xray.tuitionWaived).toBe(true);
    expect(kfupm.xray.gapToday).toBeNull(); // Not confirmed, never $0
    expect(kfupm.money).toEqual({ score: 80, provisional: true });
    expect(kfupm.level.level).toBe("target");
    expect(kfupm.list).toBe("not_chosen");
  });

  it("with Saudi Arabia chosen, KFUPM is a match (the Hidden Gem path)", () => {
    expect(card("kfupm", { ...demo, wantedCountries: [...demo.wantedCountries, "SA"] }).list).toBe("match");
  });
});

describe("Cards", () => {
  it("show the next open deadline with days left: MIT closes in 15 days on 20 December", () => {
    expect(card("massachusetts-institute-of-technology").nextDeadline).toMatchObject({ date: "2027-01-04", daysLeft: 15 });
  });

  it("put a student without SAT into Not Yet for MIT, with the reason", () => {
    const noSat = card("massachusetts-institute-of-technology", { ...demo, tests: { ielts: 7.5 } });
    expect(noSat.list).toBe("not_yet");
    expect(noSat.blockers[0].code).toBe("sat_missing");
  });

  it("give a match score from 0 to 100 and a data confidence label", () => {
    const mit = card("massachusetts-institute-of-technology");
    expect(mit.match.shown).toBeGreaterThanOrEqual(0);
    expect(mit.match.shown).toBeLessThanOrEqual(100);
    expect(["high", "medium", "low"]).toContain(mit.confidence);
  });
});

describe("A budget in a currency without a saved rate", () => {
  const noRate: StudentInput = { ...demo, citizenship: "BR", residenceCountry: "BR", budget: { amount: 20000, currency: "BRL" } };

  it("never crashes: the gaps are Not confirmed and the card says why", () => {
    const hkust = card("hkust", noRate);
    expect(hkust.xray.gapToday).toBeNull();
    expect(hkust.xray.gapIfFunded).toBeNull();
    expect(hkust.xray.yearlyCost).not.toBeNull();
    expect(hkust.warnings).toContainEqual({ code: "budget_rate_missing" });
  });

  it("keeps the university's own decision when it decides the family share", () => {
    expect(card("massachusetts-institute-of-technology", noRate).xray.gapIfFunded).toEqual({ decidedByUniversity: true, certainty: "policy" });
  });
});

describe("Unrelated major fallback and TOEFL 1-6 scoring", () => {
  const lawStudent: StudentInput = { ...demo, majorGroup: "law", secondMajorGroup: null };

  it("marks unrelated bachelor's programs as alternatives and excludes them from requested-major matches", () => {
    for (const slug of ["massachusetts-institute-of-technology", "mbzuai", "hkust", "nyu-abu-dhabi"]) {
      const result = card(slug, lawStudent);
      expect(result.programMatch.isAlternative).toBe(true);
      expect(result.programMatch.kind).toBe("other");
      expect(isRequestedMatch(result)).toBe(false);
      expect(result.warnings).toContainEqual(expect.objectContaining({ code: "major_not_confirmed", requested: "law" }));
    }
  });

  it("scores new TOEFL 1-6 (e.g. 5.0 vs MBZUAI 4.5) in studiesScore", () => {
    const withToefl = card("mbzuai", { ...demo, tests: { toefl: { score: 5, scale: "1-6" } } });
    const withoutTests = card("mbzuai", { ...demo, tests: {} });
    expect(withToefl.list).toBe("match");
    expect(withToefl.match.exact).toBeGreaterThan(withoutTests.match.exact);
  });
});
