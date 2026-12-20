import { describe, expect, it, vi } from "vitest";
import { ESSAY_KINDS, answerCount } from "@/logic/essay-kinds";
import { docToText } from "@/logic/essay-doc";
import { ESSAY_AI } from "@/ai/essay-config";
import { RUBRIC_VERSION } from "@/logic/essay-rubric";
import { practiceEssay, practiceReview } from "./essay-examples";

vi.mock("server-only", () => ({}));

describe("presentation drafts", () => {
  it.each(ESSAY_KINDS)("opens a checked %s example with working marks and exactly three fixes per answer", (kind) => {
    const sample = practiceEssay(kind);
    const texts = sample.draft.answers.map((a) => docToText(a.doc));
    expect(texts).toHaveLength(answerCount(kind));
    const result = practiceReview(kind, texts);
    expect(result?.promptVersion).toBe(ESSAY_AI.promptVersion);
    expect(result?.rubricVersion).toBe(RUBRIC_VERSION);
    expect(result?.scorer).toHaveLength(texts.length);
    for (const score of result!.scorer) expect(score.topFixes).toHaveLength(3);
    expect(result?.coach?.comments.length).toBeGreaterThan(0);
    for (const { range, quote } of result!.coach!.comments) {
      expect(texts[range.answer].slice(range.start, range.end)).toBe(quote);
    }
  });

  it.each(ESSAY_KINDS)("never returns the %s example for another kind or even a one-character change", (kind) => {
    const texts = practiceEssay(kind).draft.answers.map((a) => docToText(a.doc));
    for (const other of ESSAY_KINDS) if (other !== kind) expect(practiceReview(other, texts)).toBeNull();
    for (let i = 0; i < texts.length; i++) {
      expect(practiceReview(kind, texts.map((text, n) => i === n ? text + " " : text))).toBeNull();
    }
    expect(practiceReview(kind, texts.slice(1))).toBeNull();
    expect(practiceReview(kind, [...texts, ""])).toBeNull();
    if (kind === "ucas") expect(practiceReview(kind, texts.toReversed())).toBeNull();
  });
});
