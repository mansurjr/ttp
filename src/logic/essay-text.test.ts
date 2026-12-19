import { describe, expect, it } from "vitest";
import { countCharacters, countWords, findQuote, sentenceKey, sentenceSpans, wordSpans } from "./essay-text";

describe("countWords", () => {
  it("counts words between spaces that have a letter or a digit", () => {
    // The dash alone is not a word.
    expect(countWords("I built a robot — in 2025, with 3 friends.")).toBe(9);
    expect(countWords("  well-known   don't  ")).toBe(2);
    expect(countWords("")).toBe(0);
    expect(countWords("— ...")).toBe(0);
  });
});

describe("countCharacters", () => {
  it("counts spaces and line breaks, and an emoji as one", () => {
    expect(countCharacters("ab c\nd")).toBe(6);
    expect(countCharacters("hi 👋")).toBe(4);
  });
});

describe("wordSpans", () => {
  it("gives each word with its place", () => {
    const text = "Hi, it's me.";
    expect(wordSpans(text).map((w) => [w.word, text.slice(w.start, w.end)])).toEqual([["Hi", "Hi"], ["it's", "it's"], ["me", "me"]]);
  });
});

describe("sentenceSpans", () => {
  it("splits at . ! ? and line breaks, with the right places", () => {
    const text = "I love maths. Do you?\nYes!";
    const spans = sentenceSpans(text);
    expect(spans.map((s) => s.text)).toEqual(["I love maths.", "Do you?", "Yes!"]);
    expect(spans.map((s) => text.slice(s.start, s.end))).toEqual(["I love maths.", "Do you?", "Yes!"]);
  });

  it("does not split at abbreviations, initials or decimals", () => {
    const text = "Dr. Lee met J. K. Rowling in the U.S. last year. My GPA is 3.8 now.";
    expect(sentenceSpans(text).map((s) => s.text)).toEqual(["Dr. Lee met J. K. Rowling in the U.S. last year.", "My GPA is 3.8 now."]);
  });

  it("ends a sentence after \"I.\" and keeps closing quotes", () => {
    expect(sentenceSpans("She was faster than I. Then \"we won.\" Next.").map((s) => s.text)).toEqual(["She was faster than I.", "Then \"we won.\"", "Next."]);
  });
});

describe("findQuote", () => {
  const text = "In 2024 I founded the “Code Club” — and nobody came.";

  it("finds words copied from the draft, ignoring case, quotes, dashes and spaces", () => {
    const span = findQuote(text, 'I founded the "code club" - and');
    expect(span && text.slice(span.start, span.end)).toBe("I founded the “Code Club” — and");
  });

  it("ignores quotation marks and ellipses the AI adds around a quote", () => {
    const span = findQuote(text, "“…nobody came.”");
    expect(span && text.slice(span.start, span.end)).toBe("nobody came");
  });

  it("returns null for words that are not in the draft", () => {
    expect(findQuote(text, "I started a robotics club")).toBeNull();
    expect(findQuote(text, "  ")).toBeNull();
  });
});

describe("sentenceKey", () => {
  it("compares sentences by their words only", () => {
    expect(sentenceKey("I love MATHS!")).toBe(sentenceKey("i love maths"));
  });
});
