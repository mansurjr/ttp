import { describe, expect, it } from "vitest";
import { DraftSchema, RichDocSchema, docBlocks, docPosition, docPositionIn, docToText, draftFitsKind, textToDoc } from "./essay-doc";

const doc = {
  type: "doc",
  content: [
    { type: "paragraph", attrs: { textAlign: "left" }, content: [{ type: "text", text: "I built " }, { type: "text", text: "a robot", marks: [{ type: "bold" }] }] },
    { type: "paragraph" },
    { type: "paragraph", content: [{ type: "text", text: "It failed." }] },
  ],
};

describe("RichDocSchema", () => {
  it("keeps paragraphs, text and marks and drops unknown fields", () => {
    const parsed = RichDocSchema.parse(doc);
    expect(parsed.content[0]).toEqual({ type: "paragraph", content: [{ type: "text", text: "I built " }, { type: "text", text: "a robot", marks: [{ type: "bold" }] }] });
  });

  it("refuses HTML-like nodes and unknown marks", () => {
    expect(RichDocSchema.safeParse({ type: "doc", content: [{ type: "html", content: [] }] }).success).toBe(false);
    expect(RichDocSchema.safeParse({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x", marks: [{ type: "link" }] }] }] }).success).toBe(false);
  });
});

describe("docToText and docPosition", () => {
  it("joins paragraphs with a line break", () => {
    expect(docToText(RichDocSchema.parse(doc))).toBe("I built a robot\n\nIt failed.");
  });

  it("reads a line break inside a text node as a space, so places still match", () => {
    expect(docToText({ content: [{ content: [{ text: "a\nb" }] }] })).toBe("a b");
    const separators = `a${String.fromCharCode(0x2028)}b${String.fromCharCode(0x2029)}c 2028`;
    expect(docToText({ content: [{ content: [{ text: separators }] }] })).toBe("a b c 2028");
  });

  it("maps a plain-text offset to the editor position", () => {
    const text = "I built a robot\n\nIt failed.";
    // "I" is at position 1 (inside the first paragraph); "It" is in the third paragraph.
    expect(docPosition(text, 0)).toBe(1);
    expect(docPosition(text, text.indexOf("It"))).toBe(text.indexOf("It") + 2 + 1);
  });

  it("round-trips plain text", () => {
    expect(docToText(textToDoc("One\n\nTwo"))).toBe("One\n\nTwo");
  });
});

// A paragraph, a bullet list of two items, and a paragraph: the shape the editor sends.
const listDoc = {
  type: "doc",
  content: [
    { type: "paragraph", content: [{ type: "text", text: "Goals:" }] },
    {
      type: "bulletList",
      content: [
        { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Build" }] }] },
        { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Teach", marks: [{ type: "italic" }] }] }] },
      ],
    },
    { type: "paragraph", content: [{ type: "text", text: "End." }] },
  ],
};

describe("bullet lists", () => {
  it("are kept by the schema, one paragraph for each item", () => {
    expect(RichDocSchema.safeParse(listDoc).success).toBe(true);
    const nested = { type: "doc", content: [{ type: "bulletList", content: [{ type: "listItem", content: [{ type: "bulletList", content: [] }] }] }] };
    expect(RichDocSchema.safeParse(nested).success).toBe(false);
    expect(RichDocSchema.safeParse({ type: "doc", content: [{ type: "orderedList", content: [] }] }).success).toBe(false);
  });

  it("read as one line for each item", () => {
    expect(docToText(listDoc)).toBe("Goals:\nBuild\nTeach\nEnd.");
  });

  it("map plain-text offsets to editor positions inside the list", () => {
    // <p>Goals:</p> takes 0 to 8; the list opens at 8, its first item at 9 and that item's paragraph at 10.
    expect(docBlocks(listDoc).map((b) => [b.text, b.offset, b.pos])).toEqual([
      ["Goals:", 0, 1],
      ["Build", 7, 11],
      ["Teach", 13, 20],
      ["End.", 19, 29],
    ]);
    const text = docToText(listDoc);
    expect(docPositionIn(listDoc, text.indexOf("Teach"))).toBe(20);
    // The end of a range is the position after its last character.
    expect(docPositionIn(listDoc, text.indexOf("Teach") + "Teach".length)).toBe(25);
    expect(docPositionIn(listDoc, text.length)).toBe(33);
  });

  it("gives the same positions as docPosition for paragraphs only", () => {
    const text = "I built a robot\n\nIt failed.";
    const plain = textToDoc(text);
    for (const offset of [0, 5, text.indexOf("It"), text.length]) expect(docPositionIn(plain, offset)).toBe(docPosition(text, offset));
  });
});

describe("DraftSchema", () => {
  it("has one answer, or three for UCAS", () => {
    const one = DraftSchema.parse({ answers: [{ question: " Why us? ", doc: textToDoc("Because.") }] });
    expect(one.answers[0].question).toBe("Why us?");
    expect(draftFitsKind(one, "supplemental")).toBe(true);
    expect(draftFitsKind(one, "ucas")).toBe(false);
    expect(DraftSchema.safeParse({ answers: [] }).success).toBe(false);
  });
});
