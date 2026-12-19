// The rich text of an essay (owner decision, 20 Dec 2026: a rich text editor instead of the plain box of spec 2.6).
// A small JSON shape that ProseMirror / Tiptap editors use: paragraphs of text with bold, italic and underline.
// The app draws it with React elements, never as HTML (spec 7.5). Unknown fields are dropped when it is parsed.
// Every check reads the plain text, where paragraphs are joined by "\n". One character of plain text is one position
// in the doc, so a range from a check maps straight to the editor (docPosition).
import { z } from "zod";
import { STUDIO } from "@/config/settings";
import { answerCount, type EssayKind } from "./essay-kinds";

export const MARKS = ["bold", "italic", "underline"] as const;

const TextNode = z.object({
  type: z.literal("text"),
  text: z.string().min(1).max(STUDIO.draftMaxChars),
  marks: z.array(z.object({ type: z.enum(MARKS) })).max(MARKS.length).optional(),
});
const Paragraph = z.object({
  type: z.literal("paragraph"),
  content: z.array(TextNode).max(2000).optional(),
});

export const RichDocSchema = z
  .object({ type: z.literal("doc"), content: z.array(Paragraph).max(1000) })
  .refine((doc) => docToText(doc).length <= STUDIO.draftMaxChars, { message: "The text is too long." });
export type RichDoc = z.infer<typeof RichDocSchema>;

/** Line breaks inside a text node would break the one-character-one-position rule, so they read as spaces. */
const flat = (text: string) => text.replace(/[\r\n\u2028\u2029]/g, " ");

/** The plain text the checks read: paragraphs joined by "\n". */
export function docToText(doc: { content: { content?: { text: string }[] }[] }): string {
  return doc.content.map((p) => (p.content ?? []).map((t) => flat(t.text)).join("")).join("\n");
}

/** A doc without marks from plain text: one paragraph for each line. */
export function textToDoc(text: string): RichDoc {
  return {
    type: "doc",
    content: text.split("\n").map((line) =>
      line ? { type: "paragraph" as const, content: [{ type: "text" as const, text: flat(line) }] } : { type: "paragraph" as const },
    ),
  };
}

/**
 * The editor position of a plain-text offset. A doc position counts one for each paragraph opening and closing,
 * so offset o in paragraph k (counted from 0) is at o + k + 1.
 */
export function docPosition(text: string, offset: number): number {
  const at = Math.max(0, Math.min(offset, text.length));
  let paragraph = 0;
  for (let i = 0; i < at; i++) if (text[i] === "\n") paragraph += 1;
  return at + paragraph + 1;
}

/** A saved or checked draft: one answer, or three for UCAS (spec 2.6). Each has its pasted question and its text. */
export const DraftSchema = z.object({
  answers: z
    .array(z.object({ question: z.string().trim().max(2000), doc: RichDocSchema }))
    .min(1)
    .max(3),
});
export type Draft = z.infer<typeof DraftSchema>;

/** true = the draft has the number of answers its kind needs. */
export function draftFitsKind(draft: Draft, kind: EssayKind): boolean {
  return draft.answers.length === answerCount(kind);
}
