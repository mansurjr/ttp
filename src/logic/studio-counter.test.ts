import { describe, expect, it } from "vitest";
import { instantChecks } from "./essay-checks";
import { buildNameIndex } from "./essay-names";
import { counterState } from "./studio-counter";

const words = (count: number) => Array.from({ length: count }, () => "robot").join(" ");

describe("counterState (spec 2.6 live counter)", () => {
  it("counts 702 words against 650 and says 52 over", () => {
    expect(counterState("personal_statement", [words(702)], { value: 650, unit: "words" })).toEqual({
      unit: "words", count: 702, limit: 650, over: 52, share: 1, answers: null,
    });
  });

  it("shows the share of the limit inside it", () => {
    const state = counterState("supplemental", [words(125)], { value: 250, unit: "words" });
    expect(state).toMatchObject({ count: 125, over: 0, share: 0.5 });
  });

  it("counts characters when the limit is in characters", () => {
    expect(counterState("short_answer", ["a".repeat(160)], { value: 150, unit: "characters" })).toMatchObject({ unit: "characters", count: 160, over: 10 });
  });

  it("has no limit and no bar when the limit is not confirmed", () => {
    expect(counterState("statement_of_purpose", [words(300)], null)).toEqual({ unit: "words", count: 300, limit: null, over: 0, share: null, answers: null });
  });

  it("checks each UCAS answer against 350 characters and the total against 4,000", () => {
    const state = counterState("ucas", ["a".repeat(300), "b".repeat(1900), "c".repeat(1900)], null);
    expect(state).toMatchObject({ unit: "characters", count: 4100, limit: 4000, over: 100 });
    expect(state.answers).toEqual([
      { count: 300, minimum: 350, short: 50 },
      { count: 1900, minimum: 350, short: 0 },
      { count: 1900, minimum: 350, short: 0 },
    ]);
  });

  it("agrees with the instant length check", () => {
    const texts = ["First line here.\nSecond line, with more words."];
    const check = instantChecks({ kind: "supplemental", answers: texts, limit: { value: 5, unit: "words" }, forUniversity: null, names: buildNameIndex([]), otherEssays: [] })[0];
    const state = counterState("supplemental", texts, { value: 5, unit: "words" });
    expect(check).toMatchObject({ code: "length", count: state.count, over: state.over });
  });
});
