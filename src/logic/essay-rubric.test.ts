import { describe, expect, it } from "vitest";
import { BASE_POINTS, LEVELS, RUBRIC_VERSION, isShortAnswer, levelChanges, levelFromNumber, levelNumber, rubricPoints } from "./essay-rubric";

const base = { kind: "supplemental" as const, focus: "other" as const, limit: { value: 650, unit: "words" as const }, words: 400 };

describe("rubricPoints (spec 6.8)", () => {
  it("has the 6 points for a personal essay", () => {
    expect(rubricPoints({ ...base, kind: "personal_statement" })).toEqual([...BASE_POINTS]);
    expect(BASE_POINTS).toHaveLength(6);
  });

  it("adds a specific, true fit for why this university and why this major", () => {
    expect(rubricPoints({ ...base, focus: "why_us" })).toEqual([...BASE_POINTS, "specific_fit"]);
    expect(rubricPoints({ ...base, focus: "why_major" })).toContain("specific_fit");
  });

  it("adds your role and the result for an activity or challenge essay", () => {
    expect(rubricPoints({ ...base, focus: "activity" })).toEqual([...BASE_POINTS, "role_and_result"]);
    expect(rubricPoints({ ...base, focus: "challenge" })).toContain("role_and_result");
  });

  it("checks a short answer of 100 words or less on points 1, 2 and 6 plus the use of space", () => {
    const short = { ...base, kind: "short_answer" as const, limit: { value: 100, unit: "words" as const } };
    expect(rubricPoints(short)).toEqual(["answers_question", "specific_details", "clear_language", "uses_space"]);
    // A short answer about why us is still checked as a short answer.
    expect(rubricPoints({ ...short, focus: "why_us" })).toEqual(["answers_question", "specific_details", "clear_language", "uses_space"]);
  });

  it("adds evidence for the course to each UCAS answer", () => {
    expect(rubricPoints({ ...base, kind: "ucas", limit: null })).toEqual([...BASE_POINTS, "evidence_for_course"]);
  });
});

describe("isShortAnswer", () => {
  it("uses a word limit when there is one, otherwise the draft of a short answer", () => {
    expect(isShortAnswer({ ...base, limit: { value: 250, unit: "words" } })).toBe(false);
    expect(isShortAnswer({ ...base, kind: "short_answer", limit: null, words: 80 })).toBe(true);
    expect(isShortAnswer({ ...base, kind: "short_answer", limit: null, words: 150 })).toBe(false);
    expect(isShortAnswer({ ...base, limit: null, words: 80 })).toBe(false);
  });
});

describe("levels", () => {
  it("has four words, from 1 to 4, and the version is stored", () => {
    expect(LEVELS).toEqual(["needs_work", "getting_there", "solid", "strong"]);
    expect(levelFromNumber(2)).toBe("getting_there");
    expect(levelFromNumber(0)).toBeNull();
    expect(levelFromNumber(2.5)).toBeNull();
    expect(levelNumber("strong")).toBe(4);
    expect(RUBRIC_VERSION).toBe("essay-rubric-v1");
  });

  it("lists what changed between two versions, the biggest change first", () => {
    const before = { specific_details: "getting_there", structure: "needs_work", own_voice: "solid" } as const;
    const after = { specific_details: "solid", structure: "strong", own_voice: "solid" } as const;
    expect(levelChanges(before, after)).toEqual([
      { point: "structure", from: "needs_work", to: "strong" },
      { point: "specific_details", from: "getting_there", to: "solid" },
    ]);
  });
});
