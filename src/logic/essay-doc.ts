// The rich text of an essay (owner decision, 20 Dec 2026: a rich text editor instead of the plain box of spec 2.6).
// A small JSON shape that ProseMirror / Tiptap editors use: paragraphs and bullet lists of text with bold, italic and
// underline. The app draws it with React elements, never as HTML (spec 7.5). Unknown fields are dropped when it is
// parsed. Every check reads the plain text, where text blocks (paragraphs, list items) are joined by "\n". One
// character of plain text is one position in the doc, so a range from a check maps straight to the editor
// (docPositionIn).
import { z } from "zod";
import { STUDIO } from "@/config/settings";
import { answerCount, type EssayKind } from "./essay-kinds";

export const MARKS = ["bold", "italic", "underline"] as const;

/** A list has at most this many items, and a doc this many text blocks: far more than any essay needs. */
const MAX_BLOCKS = 2000;

const TextNode = z.object({
  type: z.literal("text"),
  text: z.string().min(1).max(STUDIO.draftMaxChars),
  marks: z.array(z.object({ type: z.enum(MARKS) })).max(MARKS.length).optional(),
});
const Paragraph = z.object({
  type: z.literal("paragraph"),
  content: z.array(TextNode).max(MAX_BLOCKS).optional(),
});
// A list item holds one paragraph: the editor has no nested lists, so Tab always leaves the editor (WCAG 2.1.2).
const ListItem = z.object({ type: z.literal("listItem"), content: z.array(Paragraph).length(1) });
const BulletList = z.object({ type: z.literal("bulletList"), content: z.array(ListItem).min(1).max(MAX_BLOCKS) });
const Block = z.discriminatedUnion("type", [Paragraph, BulletList]);

export const RichDocSchema = z
  .object({ type: z.literal("doc"), content: z.array(Block).max(MAX_BLOCKS) })
  .refine((doc) => docBlocks(doc).length <= MAX_BLOCKS, { message: "The text has too many paragraphs." })
  .refine((doc) => docToText(doc).length <= STUDIO.draftMaxChars, { message: "The text is too long." });
export type RichDoc = z.infer<typeof RichDocSchema>;

/** Any doc-like node: the parsed RichDoc, the editor's own JSON, or a test object. */
interface DocNode {
  type?: string;
  text?: string;
  content?: readonly DocNode[];
}

/** Line breaks inside a text node would break the one-character-one-position rule, so they read as spaces. */
const flat = (text: string) => text.replace(/[\r\n\p{Zl}\p{Zp}]/gu, " ");

/** Nodes that hold text blocks instead of text. */
const CONTAINERS = new Set(["bulletList", "listItem"]);

export interface DocBlock {
  /** The plain text of the block. */
  text: string;
  /** Where the block starts in the plain text of the doc. */
  offset: number;
  /** The editor position of the block's first character (ProseMirror counts one for each node opening). */
  pos: number;
}

/**
 * The text blocks of a doc in reading order, with their place in the plain text and in the editor. A node takes
 * its content size plus 2 (opening and closing); text takes its length. The doc's own content starts at 0.
 */
export function docBlocks(doc: { content?: readonly DocNode[] }): DocBlock[] {
  const out: DocBlock[] = [];
  let offset = 0;
  const walk = (nodes: readonly DocNode[], start: number): number => {
    let pos = start;
    for (const node of nodes) {
      if (node.type && CONTAINERS.has(node.type)) {
        pos = walk(node.content ?? [], pos + 1) + 1;
        continue;
      }
      const text = (node.content ?? []).map((t) => flat(t.text ?? "")).join("");
      if (out.length) offset += 1;
      out.push({ text, offset, pos: pos + 1 });
      offset += text.length;
      pos += text.length + 2;
    }
    return pos;
  };
  walk(doc.content ?? [], 0);
  return out;
}

/** The plain text the checks read: text blocks joined by "\n". */
export function docToText(doc: { content?: readonly DocNode[] }): string {
  return docBlocks(doc).map((b) => b.text).join("\n");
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
 * The editor position of a plain-text offset in a doc of paragraphs only. A doc position counts one for each
 * paragraph opening and closing, so offset o in paragraph k (counted from 0) is at o + k + 1.
 */
export function docPosition(text: string, offset: number): number {
  const at = Math.max(0, Math.min(offset, text.length));
  let paragraph = 0;
  for (let i = 0; i < at; i++) if (text[i] === "\n") paragraph += 1;
  return at + paragraph + 1;
}

/** The editor position of a plain-text offset in any doc (paragraphs and bullet lists). */
export function docPositionIn(doc: { content?: readonly DocNode[] }, offset: number): number {
  const blocks = docBlocks(doc);
  if (!blocks.length) return 1;
  const at = Math.max(0, offset);
  const block = blocks.find((b) => at <= b.offset + b.text.length) ?? blocks[blocks.length - 1];
  return block.pos + Math.min(Math.max(0, at - block.offset), block.text.length);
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
