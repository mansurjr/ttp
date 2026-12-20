// Paste and drop into the essay editor: paragraphs stay, every other format goes (owner decision, 20 Dec 2026).
// Text from Word or Google Docs brings fonts, colors, headings and tables; the essay keeps only its paragraphs, so
// what the student sees is what an application form gets. Line breaks inside a paragraph become spaces.
import { Fragment, Slice, type Schema } from "@tiptap/pm/model";

const clean = (text: string) => text.replace(/[\r\n\t\p{Zl}\p{Zp}]+/gu, " ");

/** The pasted content as plain paragraphs. Empty paragraphs are left out. */
export function plainSlice(slice: Slice, schema: Schema): Slice {
  const blocks: string[] = [];
  slice.content.descendants((node) => {
    if (!node.isTextblock) return true;
    blocks.push(clean(node.textContent));
    return false;
  });
  // Only inline content (part of one line): its text, without bold or italic.
  if (!blocks.length) {
    const text = clean(slice.content.textBetween(0, slice.content.size, " "));
    return text ? new Slice(Fragment.from(schema.text(text)), 0, 0) : Slice.empty;
  }
  const paragraphs = blocks.filter((b) => b.trim()).map((b) => schema.nodes.paragraph.create(null, schema.text(b)));
  if (!paragraphs.length) return Slice.empty;
  // Open on both sides: the first and the last paragraph join the text around the cursor, as in any editor.
  return new Slice(Fragment.from(paragraphs), 1, 1);
}
