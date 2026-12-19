// The draft boundary and the stored-result key (spec 6.9): no database, no AI.
import { describe, expect, it, vi } from "vitest";
import type { EssayAiResult } from "@/ai/essay-schemas";
import { textToDoc } from "@/logic/essay-doc";

vi.mock("server-only", () => ({}));
const { EssayDraftInput, essayInputKey, recallCheck, rememberCheck, resolveDraft } = await import("./essays-draft");

const target = {
  university: { id: "11111111-1111-4111-8111-111111111111", name: "NYU Abu Dhabi", countryCode: "AE", country: "United Arab Emirates", programs: [] },
  part: { id: "22222222-2222-4222-8222-222222222222", universityId: "11111111-1111-4111-8111-111111111111", kind: "personal_statement" as const, limitValue: 650, limitUnit: "words", requiredTopics: [] },
};
const input = (over: Record<string, unknown> = {}) =>
  EssayDraftInput.parse({ partId: target.part.id, kind: "personal_statement", draft: { answers: [{ question: "Share your story.", doc: textToDoc("I built a robot.") }] }, ...over });

describe("EssayDraftInput", () => {
  it("refuses a student ID or HTML in the body, and unknown kinds", () => {
    expect(EssayDraftInput.safeParse({ kind: "novel", draft: { answers: [{ question: "", doc: textToDoc("x") }] } }).success).toBe(false);
    const parsed = EssayDraftInput.parse({ profileId: "someone-else", kind: "scholarship", draft: { answers: [{ question: "", doc: textToDoc("x") }] } });
    expect("profileId" in parsed).toBe(false);
  });
});

describe("resolveDraft", () => {
  it("uses the published limit, not the one the student sent (spec 5.6)", () => {
    expect(resolveDraft(input({ limit: { value: 900, unit: "words" } }), target)?.limit).toEqual({ value: 650, unit: "words", origin: "published" });
  });

  it("uses the student's limit when none is published", () => {
    const noLimit = { ...target, part: { ...target.part, limitValue: null, limitUnit: null } };
    expect(resolveDraft(input({ limit: { value: 500, unit: "words" } }), noLimit)?.limit).toEqual({ value: 500, unit: "words", origin: "student" });
  });

  it("refuses a kind the part does not allow, and a UCAS draft without 3 answers", () => {
    expect(resolveDraft(input({ kind: "supplemental" }), target)).toBeNull();
    expect(resolveDraft(input({ kind: "statement_of_purpose" }), target)).not.toBeNull();
    expect(resolveDraft(input({ kind: "ucas", partId: null }), { university: null, part: null })).toBeNull();
  });
});

describe("essayInputKey (spec 2.6: the same draft gives the same result)", () => {
  const key = (over: Record<string, unknown> = {}, model = "m1") => essayInputKey(resolveDraft(input(over), target)!, model);
  const bold = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "I built " }, { type: "text", text: "a robot.", marks: [{ type: "bold" }] }] }] };

  it("is the same for the same text, also when only the formatting changed", () => {
    expect(key()).toBe(key());
    expect(key({ draft: { answers: [{ question: "Share your story.", doc: bold }] } })).toBe(key());
  });

  it("changes with the text, the question, the model and the focus", () => {
    expect(key({ draft: { answers: [{ question: "Share your story.", doc: textToDoc("I built two robots.") }] } })).not.toBe(key());
    expect(key({ draft: { answers: [{ question: "Another question.", doc: textToDoc("I built a robot.") }] } })).not.toBe(key());
    expect(key({}, "m2")).not.toBe(key());
    expect(key({ focus: "challenge" })).not.toBe(key());
  });
});

describe("checks of unsaved drafts", () => {
  it("are remembered per student, never for another student", () => {
    const result = { rubricVersion: "essay-rubric-v1", promptVersion: "p", scorer: [], coach: null, sensitive: false } as unknown as EssayAiResult;
    rememberCheck("student-a", "k1", { result, instant: [] });
    expect(recallCheck("student-a", "k1")?.result).toBe(result);
    expect(recallCheck("student-b", "k1")).toBeNull();
  });
});
