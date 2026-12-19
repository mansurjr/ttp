import { describe, expect, it } from "vitest";
import { DraftSchema, RichDocSchema, docPosition, docToText, draftFitsKind, textToDoc } from "./essay-doc";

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

describe("DraftSchema", () => {
  it("has one answer, or three for UCAS", () => {
    const one = DraftSchema.parse({ answers: [{ question: " Why us? ", doc: textToDoc("Because.") }] });
    expect(one.answers[0].question).toBe("Why us?");
    expect(draftFitsKind(one, "supplemental")).toBe(true);
    expect(draftFitsKind(one, "ucas")).toBe(false);
    expect(DraftSchema.safeParse({ answers: [] }).success).toBe(false);
  });
});
