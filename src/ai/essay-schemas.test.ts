import { describe, expect, it } from "vitest";
import { EssayAiResultSchema, findResultItem, type EssayAiResult } from "./essay-schemas";

const range = { answer: 0, start: 0, end: 10 };
const result: EssayAiResult = EssayAiResultSchema.parse({
  rubricVersion: "essay-rubric-v1",
  promptVersion: "essay-check-v1",
  sensitive: false,
  scorer: [{
    answer: 0,
    answersQuestion: "partly",
    missing: [{ id: "a0-m1", text: "What you will study" }],
    points: [{ id: "a0-p-specific_details", point: "specific_details", level: "getting_there", reason: "One real moment only.", evidence: { quote: "my secret draft", range } }],
    topFixes: [{ id: "a0-f1", point: "specific_details", fix: "Add one real moment.", question: "What happened first?" }],
    flags: [],
  }],
  coach: {
    comments: [{ id: "c1", quote: "my secret draft", range, kind: "question", text: "What exactly did you build?" }],
    language: [{ id: "l1", wrong: "secretly drafed", right: "secretly drafted", rule: "Past tense ends in -ed.", range }],
    facts: [],
    topics: [],
    anyUniversity: [{ id: "u1", quote: "my secret draft", range }],
  },
});

describe("findResultItem (\"This comment is wrong\", spec 2.6)", () => {
  it("finds every kind of item by its ID, with the AI's words", () => {
    expect(findResultItem(result, "a0-p-specific_details")).toEqual({ section: "point", text: "One real moment only." });
    expect(findResultItem(result, "a0-f1")).toEqual({ section: "fix", text: "Add one real moment. What happened first?" });
    expect(findResultItem(result, "c1")).toEqual({ section: "comment", text: "What exactly did you build?" });
    expect(findResultItem(result, "nope")).toBeNull();
  });

  it("keeps no words copied from the draft (spec 7.5)", () => {
    for (const id of ["a0-p-specific_details", "c1", "l1", "u1"]) {
      expect(findResultItem(result, id)?.text).not.toContain("drafed");
      expect(findResultItem(result, id)?.text).not.toContain("my secret draft");
    }
  });
});
