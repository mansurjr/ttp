// Fictional drafts with precomputed, checked Scorer and Coach output. Never cache student text here.
import "server-only";
import { z } from "zod";
import { EssayAiResultSchema, type EssayAiResult } from "@/ai/essay-schemas";
import examples from "@/content/essay-examples.json";
import { DraftSchema, textToDoc } from "@/logic/essay-doc";
import { ESSAY_FOCUSES, type EssayKind } from "@/logic/essay-kinds";
import { ownEssayRow } from "@/logic/studio-row";

/** Sample links open unsaved drafts. Their practice limits are separate from published requirements. */
export function practiceEssay(kind: EssayKind) {
  const { title, focus, university, words, answers } = examples[kind];
  const row = ownEssayRow(kind, university?.id ?? null);
  row.focus = z.enum(ESSAY_FOCUSES).parse(focus);
  row.title = title;
  if (words) row.limit = { value: words, unit: "words", origin: "student" };
  const draft = DraftSchema.parse({ answers: answers.map(({ question, text }) => ({ question, doc: textToDoc(text) })) });
  return { row, draft, university };
}

export function practiceReview(kind: EssayKind, texts: readonly string[]): EssayAiResult | null {
  const sample = examples[kind];
  // No trimming or fuzzy matching: comments point to exact character offsets in each answer.
  if (texts.length !== sample.answers.length || texts.some((text, i) => text !== sample.answers[i].text)) return null;
  const parsed = EssayAiResultSchema.safeParse(sample.result);
  return parsed.success ? parsed.data : null;
}
