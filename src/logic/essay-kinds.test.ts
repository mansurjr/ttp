import { describe, expect, it } from "vitest";
import { UCAS_RULES, answerCount, isEssayPart, kindAllowedForPart, kindForPart } from "./essay-kinds";

describe("kindForPart", () => {
  it("maps the essay parts of 'What you must send' to a kind", () => {
    expect(kindForPart("personal_statement", "AE")).toBe("personal_statement");
    expect(kindForPart("supplemental", "AE")).toBe("supplemental");
    expect(kindForPart("short_answers", "US")).toBe("short_answer");
  });

  it("makes a UK personal statement a UCAS statement", () => {
    expect(kindForPart("personal_statement", "GB")).toBe("ucas");
  });

  it("returns null for parts that are not essays", () => {
    expect(kindForPart("resume", "AE")).toBeNull();
    expect(kindForPart("recommendation", "US")).toBeNull();
    expect(isEssayPart("video")).toBe(false);
  });
});

describe("kindAllowedForPart", () => {
  it("lets a personal statement be called a statement of purpose, and keeps other parts as they are", () => {
    expect(kindAllowedForPart("personal_statement", "statement_of_purpose")).toBe(true);
    expect(kindAllowedForPart("personal_statement", "supplemental")).toBe(false);
    expect(kindAllowedForPart("short_answer", "short_answer")).toBe(true);
    expect(kindAllowedForPart("ucas", "personal_statement")).toBe(false);
    expect(kindAllowedForPart(null, "scholarship")).toBe(true);
  });
});

describe("answerCount and UCAS rules (spec 5.6)", () => {
  it("has 3 UCAS answers, 4,000 characters in total, 350 each", () => {
    expect(answerCount("ucas")).toBe(3);
    expect(answerCount("supplemental")).toBe(1);
    expect([UCAS_RULES.totalMaxCharacters, UCAS_RULES.answerMinCharacters]).toEqual([4000, 350]);
  });
});
