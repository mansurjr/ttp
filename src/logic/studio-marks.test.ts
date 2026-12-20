import { describe, expect, it } from "vitest";
import type { InstantCheck } from "./essay-checks";
import { aiMarks, instantItem, instantMarks, pickMark, tabForItem, type AiMarksInput } from "./studio-marks";

const range = (start: number, end: number, answer = 0) => ({ answer, start, end });

describe("instantMarks", () => {
  const checks: InstantCheck[] = [
    { code: "length", severity: "fix", unit: "words", count: 702, limit: 650, over: 52, total: false, ranges: [] },
    { code: "other_university", severity: "check", forName: "HKUST", names: ["NYU Abu Dhabi"], ranges: [range(10, 23), range(40, 53)] },
    { code: "repeated_word", severity: "info", word: "robot", count: 4, ranges: [range(1, 6)] },
  ];

  it("draws problems and keeps style numbers quiet until opened", () => {
    expect(instantMarks(checks)).toEqual([
      { id: "i1-0", item: "i1", answer: 0, start: 10, end: 23, tone: "check", quiet: false },
      { id: "i1-1", item: "i1", answer: 0, start: 40, end: 53, tone: "check", quiet: false },
      { id: "i2-0", item: "i2", answer: 0, start: 1, end: 6, tone: "style", quiet: true },
    ]);
    expect(instantItem(1)).toBe("i1");
  });

  it("skips empty ranges", () => {
    expect(instantMarks([{ code: "ucas_names_university", severity: "fix", names: ["MIT"], ranges: [range(5, 5)] }])).toEqual([]);
  });
});

describe("aiMarks", () => {
  const result: AiMarksInput = {
    scorer: [{ points: [{ id: "a0-p-specific_details", evidence: { range: range(0, 9) } }, { id: "a0-p-structure", evidence: null }] }],
    coach: {
      comments: [{ id: "c1", kind: "cliche", range: range(20, 35) }, { id: "c2", kind: "strength", range: range(50, 70) }],
      language: [{ id: "l1", range: range(80, 85) }],
      facts: [{ id: "f1", range: range(90, 98, 1) }],
      topics: [{ id: "t1", range: null }],
      anyUniversity: [{ id: "u1", range: range(100, 140) }],
    },
  };

  it("marks comments, language fixes and facts on their words; evidence stays quiet", () => {
    const marks = aiMarks(result);
    expect(marks.map((m) => [m.item, m.tone, m.quiet, m.answer])).toEqual([
      ["a0-p-specific_details", "evidence", true, 0],
      ["c1", "comment", false, 0],
      ["c2", "strength", false, 0],
      ["u1", "comment", false, 0],
      ["l1", "language", false, 0],
      ["f1", "fact", false, 1],
    ]);
  });

  it("leaves out accepted or ignored items", () => {
    expect(aiMarks(result, new Set(["l1", "c1"])).map((m) => m.item)).not.toContain("l1");
  });

  it("has only evidence marks when the Coach did not answer", () => {
    expect(aiMarks({ ...result, coach: null }).map((m) => m.item)).toEqual(["a0-p-specific_details"]);
  });
});

describe("pickMark", () => {
  const sentence = { item: "i3", from: 1, to: 60, quiet: false };
  const word = { item: "l1", from: 10, to: 15, quiet: false };
  const evidence = { item: "a0-p-reflection", from: 9, to: 16, quiet: true };

  it("opens the shortest drawn mark", () => {
    expect(pickMark([sentence, word, evidence], null)).toBe(word);
  });

  it("can open a quiet mark only while its item is open", () => {
    expect(pickMark([sentence, evidence], null)).toBe(sentence);
    expect(pickMark([evidence], "a0-p-reflection")).toBe(evidence);
    expect(pickMark([evidence], null)).toBeNull();
  });
});

describe("tabForItem (spec 2.6 four tabs)", () => {
  it("finds the tab of each kind of item", () => {
    expect(tabForItem("c4")).toBe("comments");
    expect(tabForItem("u1")).toBe("comments");
    expect(tabForItem("l2")).toBe("language");
    expect(tabForItem("f1")).toBe("facts");
    expect(tabForItem("t3")).toBe("facts");
    expect(tabForItem("a0-p-specific_details")).toBe("overview");
    expect(tabForItem("a1-f2")).toBe("overview");
    expect(tabForItem("i0")).toBe("overview");
  });
});
