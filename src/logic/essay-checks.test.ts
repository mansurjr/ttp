import { describe, expect, it } from "vitest";
import { instantCheckText } from "@/content/studio";
import { instantChecks, readyForAiCheck, type InstantCheck, type InstantCheckInput } from "./essay-checks";
import { buildNameIndex } from "./essay-names";

const HKUST = { id: "u-hkust", name: "The Hong Kong University of Science and Technology (HKUST)" };
const NYUAD = { id: "u-nyuad", name: "NYU Abu Dhabi" };
const names = buildNameIndex([HKUST, NYUAD]);
const words = (count: number, word = "robot") => Array.from({ length: count }, () => word).join(" ");

function run(overrides: Partial<InstantCheckInput>): InstantCheck[] {
  return instantChecks({ kind: "personal_statement", answers: ["A short draft."], limit: null, forUniversity: null, names, otherEssays: [], ...overrides });
}
const find = <C extends InstantCheck["code"]>(checks: InstantCheck[], code: C) => checks.find((c): c is Extract<InstantCheck, { code: C }> => c.code === code);

describe("length (spec 2.6 Step 1)", () => {
  it("says how many words to cut: 702 words, limit 650", () => {
    const check = find(run({ answers: [words(702)], limit: { value: 650, unit: "words" } }), "length");
    expect(check).toMatchObject({ severity: "fix", count: 702, limit: 650, over: 52 });
    expect(instantCheckText(check!)).toBe("702 words. The limit is 650. Cut 52 words.");
  });

  it("is fine inside the limit", () => {
    const check = find(run({ answers: [words(512)], limit: { value: 650, unit: "words" } }), "length");
    expect(check).toMatchObject({ severity: "ok", over: 0 });
    expect(instantCheckText(check!)).toBe("512 words. The limit is 650.");
  });

  it("counts characters when the limit is in characters", () => {
    const check = find(run({ answers: ["a".repeat(160)], limit: { value: 150, unit: "characters" } }), "length");
    expect(instantCheckText(check!)).toBe("160 characters. The limit is 150. Cut 10 characters.");
  });

  it("says Not confirmed when no limit is published, never 0", () => {
    const check = find(run({ answers: [words(300)] }), "length");
    expect(check).toMatchObject({ severity: "check", limit: null });
    expect(instantCheckText(check!)).toBe("300 words. Limit: Not confirmed. Enter the limit you see in your application.");
  });

  it("marks a draft longer than 1,200 words as too long for the AI check", () => {
    expect(find(run({ answers: [words(1201)] }), "too_long_for_ai")).toMatchObject({ words: 1201, max: 1200 });
    expect(readyForAiCheck([words(1201)])).toBe(false);
    expect(readyForAiCheck([words(1200)])).toBe(true);
    expect(readyForAiCheck(["  "])).toBe(false);
  });

  it("returns only 'empty' for an empty draft", () => {
    expect(run({ answers: [" \n "] }).map((c) => c.code)).toEqual(["empty"]);
  });
});

describe("UCAS rules (spec 2.6, 5.6)", () => {
  const answer = (chars: number) => "a".repeat(chars);

  it("asks for 350 characters in each answer", () => {
    const checks = run({ kind: "ucas", answers: [answer(400), answer(300), answer(400)] });
    const short = find(checks, "ucas_answer_short");
    expect(short).toMatchObject({ answer: 2, count: 300, minimum: 350 });
    expect(instantCheckText(short!)).toBe("Answer 2 has 300 characters. The minimum is 350.");
  });

  it("counts all three answers against 4,000 characters", () => {
    const check = find(run({ kind: "ucas", answers: [answer(1500), answer(1500), answer(1210)] }), "length");
    expect(check).toMatchObject({ unit: "characters", count: 4210, limit: 4000, over: 210, total: true });
    expect(instantCheckText(check!)).toBe("4,210 characters in total. The limit is 4,000. Cut 210 characters.");
  });

  it("does not allow any university name", () => {
    const check = find(run({ kind: "ucas", answers: ["I want to study at HKUST.", answer(400), answer(400)] }), "ucas_names_university");
    expect(check?.ranges).toEqual([{ answer: 0, start: 19, end: 24 }]);
    expect(instantCheckText(check!)).toBe("One statement goes to all your choices. Do not name a university.");
  });
});

describe("other university names", () => {
  it("says the essay is for one university but names another (spec 2.6 example)", () => {
    const text = "HKUST is my dream, unlike NYU Abu Dhabi.";
    const check = find(run({ answers: [text], forUniversity: HKUST }), "other_university");
    expect(instantCheckText(check!)).toBe("This essay is for HKUST, but it names NYU Abu Dhabi.");
    expect(check!.ranges.map((r) => text.slice(r.start, r.end))).toEqual(["NYU Abu Dhabi"]);
  });

  it("says nothing when only the own university is named", () => {
    expect(find(run({ answers: ["HKUST is my dream."], forUniversity: HKUST }), "other_university")).toBeUndefined();
  });
});

describe("same sentences in two essays", () => {
  it("counts sentences that are also in another saved essay (spec 2.6 example)", () => {
    const shared = ["I built a small robot that sorts plastic.", "It took me three months to finish.", "My sister tested every version of it."];
    const draft = `${shared.join(" ")} This part is new for this question.`;
    const other = { id: "e-mit", universityName: "MIT", kind: "short_answer" as const, title: null, texts: [`${shared.join(" ")} Something else.`] };
    const check = find(run({ answers: [draft], otherEssays: [other] }), "same_sentences");
    expect(check).toMatchObject({ count: 3, essay: { id: "e-mit", universityName: "MIT" } });
    expect(instantCheckText(check!)).toBe("3 sentences are the same as in your MIT answer. That is allowed. Check that they fit this question.");
  });

  it("ignores short sentences that every essay may share", () => {
    const other = { id: "e1", universityName: null, kind: "personal_statement" as const, title: null, texts: ["Thank you. I agree."] };
    expect(find(run({ answers: ["Thank you. I agree."], otherEssays: [other] }), "same_sentences")).toBeUndefined();
  });
});

describe("style numbers", () => {
  it("marks very long sentences", () => {
    const long = `${words(36, "word")}.`;
    const check = find(run({ answers: [`${long} Short one.`] }), "long_sentences");
    expect(check).toMatchObject({ count: 1, maxWords: 35 });
    expect(instantCheckText(check!)).toBe("1 sentence has more than 35 words.");
  });

  it("lists repeated words, but not common words or the university's name", () => {
    const text = "Passion drives me. My passion grew. This passion is real. Passion matters. Hong Kong. Hong Kong. Hong Kong. Hong Kong.";
    const checks = run({ answers: [text], forUniversity: HKUST });
    const repeated = checks.filter((c) => c.code === "repeated_word");
    expect(repeated).toHaveLength(1);
    expect(instantCheckText(repeated[0])).toBe('You use "passion" 4 times.');
  });

  it("counts sentences that start with I", () => {
    const check = find(run({ answers: ["I ran. I'm tired. I slept. We won."] }), "i_starts");
    expect(check).toMatchObject({ count: 3, sentences: 4, severity: "check" });
    expect(instantCheckText(check!)).toBe('3 of 4 sentences start with "I".');
    expect(check!.ranges[1]).toEqual({ answer: 0, start: 7, end: 10 });
  });
});
