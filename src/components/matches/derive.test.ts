// Tests for the Matches screen helpers (spec F5). Numbers follow the demo records (spec 5.1, 5.2).
import { describe, expect, it } from "vitest";
import type { RequirementRow } from "@/logic/evaluate";
import type { FundingBlock } from "@/logic/funding";
import {
  englishStand, fundingStand, groupByList, listHealth, pickProgram, reasonsFor, satStand, scoreTarget, shortName, warningFor,
} from "./derive";

const req = (r: Partial<RequirementRow> & { type: string }): RequirementRow => ({
  id: r.type, university_id: "u", policy: "required", minimum: null, range_low: null, range_high: null,
  range_is_derived: false, accepted_diplomas: null, rule: null, source_id: null, ...r,
});

const block = (b: Partial<FundingBlock>): FundingBlock => ({
  id: "x", name: "Award", status: "potential", certainty: "competitive", covers: "any",
  amount: { kind: "full_tuition" }, renewal: "unknown", switchedOn: true, ...b,
});

const family = block({ id: "family", status: "assumed", certainty: "policy", amount: { kind: "fixed", cents: 300_000 } });

describe("satStand", () => {
  it("compares with the published middle range", () => {
    const record = { requirements: [req({ type: "sat_total", range_low: 1500, range_high: 1570 })] };
    expect(satStand(1580, record)).toBe("above_range");
    expect(satStand(1520, record)).toBe("inside_range");
    expect(satStand(1480, record)).toBe("below_range");
  });

  it("compares with a published minimum (KFUPM SAT 1350)", () => {
    const record = { requirements: [req({ type: "sat_total", minimum: 1350 })] };
    expect(satStand(1480, record)).toBe("above_minimum");
    expect(satStand(1300, record)).toBe("below_minimum");
  });

  it("says Not published when there is no number, and never treats a missing score as 0", () => {
    expect(satStand(1480, { requirements: [req({ type: "sat_total", policy: "optional" })] })).toBe("not_published");
    expect(satStand(1480, { requirements: [] })).toBe("not_published");
    expect(satStand(undefined, { requirements: [req({ type: "sat_total", minimum: 1350 })] })).toBe("no_score");
  });
});

describe("englishStand", () => {
  const mbzuai = { requirements: [req({ type: "ielts", minimum: 6.5 }), req({ type: "toefl_ibt_legacy", minimum: 90 })] };

  it("compares the same test and scale", () => {
    expect(englishStand({ ielts: 7.5 }, mbzuai)).toBe("above");
    expect(englishStand({ ielts: 6.5 }, mbzuai)).toBe("meets");
    expect(englishStand({ ielts: 6.0 }, mbzuai)).toBe("below");
    expect(englishStand({ toefl: { score: 95, scale: "0-120" } }, mbzuai)).toBe("above");
  });

  it("says Not published when the minimum is missing (HKUST) or the scale does not match", () => {
    expect(englishStand({ ielts: 7.5 }, { requirements: [req({ type: "ielts" })] })).toBe("not_published");
    expect(englishStand({ duolingo: 120 }, mbzuai)).toBe("not_published");
    expect(englishStand({}, mbzuai)).toBe("no_score");
  });
});

describe("fundingStand", () => {
  it("ignores the family budget and closed awards", () => {
    expect(fundingStand({ fundingBlocks: [family] })).toBe("none");
    expect(fundingStand({ fundingBlocks: [family, block({ certainty: "policy", status: "unavailable" })] })).toBe("none");
  });

  it("picks the most certain open award", () => {
    expect(fundingStand({ fundingBlocks: [family, block({ certainty: "unclear" })] })).toBe("unclear");
    expect(fundingStand({ fundingBlocks: [family, block({ certainty: "competitive" })] })).toBe("competitive");
    expect(fundingStand({ fundingBlocks: [family, block({ certainty: "competitive" }), block({ id: "y", certainty: "policy" })] })).toBe("policy");
  });
});

describe("reasonsFor and warningFor", () => {
  const program = { program: { id: "p", university_id: "u", name: "Computer Science", degree_level: "bachelor", major_group: "computer_science", source_id: null }, fit: "same" as const };

  it("gives at most three reasons, money first", () => {
    const reasons = reasonsFor(
      { money: { score: 90, provisional: false }, nextDeadline: { date: "2027-02-01", round: "regular", daysLeft: 44, yearConfirmed: true, sourceId: null } },
      { sat: "above_minimum", english: "above", funding: "policy" },
      program,
    );
    expect(reasons.map((r) => r.code)).toEqual(["funding_policy", "sat_above_minimum", "english_above"]);
  });

  it("uses the matching warning first, then what the card shows", () => {
    const known = (code: string) => code === "deadline_not_confirmed";
    const base = { money: { score: 53, provisional: true }, nextDeadline: null };
    expect(warningFor({ ...base, warnings: [{ code: "deadline_not_confirmed" }] }, known)).toEqual({ kind: "logic", code: "deadline_not_confirmed" });
    expect(warningFor({ ...base, warnings: [] }, known)).toEqual({ kind: "costs_incomplete" });
    expect(warningFor({ money: { score: 90, provisional: false }, nextDeadline: null, warnings: [] }, known)).toBeNull();
  });
});

describe("pickProgram", () => {
  it("prefers the same major, then the second major", () => {
    const programs = [
      { id: "1", university_id: "u", name: "Physics", degree_level: "bachelor", major_group: "physics", source_id: null },
      { id: "2", university_id: "u", name: "Computer Science", degree_level: "bachelor", major_group: "computer_science", source_id: null },
    ];
    expect(pickProgram({ majorGroup: "computer_science", secondMajorGroup: null }, programs)).toMatchObject({ fit: "same", program: { id: "2" } });
    expect(pickProgram({ majorGroup: "biology", secondMajorGroup: "physics" }, programs)).toMatchObject({ fit: "related", program: { id: "1" } });
    expect(pickProgram({ majorGroup: "biology", secondMajorGroup: null }, [])).toEqual({ program: null, fit: "other" });
  });
});

describe("lists and the health check (spec F5)", () => {
  const item = (list: "match" | "not_yet" | "not_fit" | "not_chosen", lvl: "ambitious" | "target" | "more_accessible") => ({ card: { list, level: { level: lvl, lowData: false } } });

  it("keeps every university in one list, nothing disappears", () => {
    const items = [item("match", "ambitious"), item("not_yet", "target"), item("not_fit", "target"), item("not_chosen", "target")];
    const lists = groupByList(items);
    expect(Object.values(lists).flat()).toHaveLength(items.length);
  });

  it("asks for 2 safer options when there is no More Accessible match", () => {
    const health = listHealth([item("match", "ambitious"), item("match", "ambitious"), item("match", "ambitious"), item("match", "ambitious"), item("match", "target")]);
    expect(health.counts).toEqual({ ambitious: 4, target: 1, more_accessible: 0 });
    expect(health.saferNeeded).toBe(2);
    expect(listHealth([item("match", "more_accessible"), item("match", "more_accessible")]).saferNeeded).toBe(0);
  });
});

describe("scoreTarget and shortName", () => {
  it("turns a Not Yet blocker into a goal", () => {
    expect(scoreTarget({ code: "english_below_minimum", test: "ielts", have: 6, target: 6.5 })).toEqual({ test: "ielts", target: 6.5, have: 6, prep: "english" });
    expect(scoreTarget({ code: "sat_missing", target: 1350 })).toEqual({ test: "sat", target: 1350, have: null, prep: "sat" });
    expect(scoreTarget({ code: "english_missing" })).toEqual({ test: "english", target: null, have: null, prep: "english" });
    expect(scoreTarget({ code: "diploma_not_accepted", accepted: ["a_level"] })).toBeNull();
  });

  it("uses the short name in brackets", () => {
    expect(shortName("Mohamed bin Zayed University of Artificial Intelligence (MBZUAI)")).toBe("MBZUAI");
    expect(shortName("NYU Abu Dhabi")).toBe("NYU Abu Dhabi");
  });
});
