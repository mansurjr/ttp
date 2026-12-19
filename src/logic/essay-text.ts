// Counting and finding things in the plain text of a draft (spec 2.6 Step 1, 6.5 server checks). Pure.
// Offsets are JavaScript string indexes into the plain text (essay-doc.ts), so the editor can underline them.

export interface Span {
  start: number;
  end: number;
}
export interface WordSpan extends Span {
  word: string;
}
export interface SentenceSpan extends Span {
  text: string;
  words: WordSpan[];
}

// A word: letters or digits, with inner apostrophes or hyphens ("don't", "well-known", "3.5" is two).
const WORD = /[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu;

export function wordSpans(text: string, offset = 0): WordSpan[] {
  return [...text.matchAll(WORD)].map((m) => ({ word: m[0], start: m.index + offset, end: m.index + m[0].length + offset }));
}

/** Words as application forms count them: each run of characters between spaces that has a letter or a digit. */
export function countWords(text: string): number {
  return (text.match(/\S+/g) ?? []).filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
}

/** Characters with spaces, as UCAS counts them. A line break counts as one. Emoji count as one. */
export function countCharacters(text: string): number {
  return Array.from(text).length;
}

// Words before a full stop that do not end a sentence.
const ABBREVIATIONS = new Set(["mr", "mrs", "ms", "dr", "prof", "st", "jr", "sr", "vs", "etc", "e.g", "i.e", "no", "u.s", "u.k", "approx", "dept"]);

function endsSentence(text: string, dot: number): boolean {
  if (text[dot] !== ".") return true;
  const before = text.slice(0, dot).match(/([\p{L}.]+)$/u)?.[1]?.toLowerCase() ?? "";
  if (ABBREVIATIONS.has(before)) return false;
  // One capital letter before the dot is an initial ("J. K. Rowling"), but "than I." ends a sentence.
  const last = text.slice(0, dot).match(/(\p{L}+)$/u)?.[1] ?? "";
  return !(/^\p{Lu}$/u.test(last) && last !== "I");
}

/** Sentences with their ranges. A sentence ends at . ! ? or … before a space, or at a line break. */
export function sentenceSpans(text: string): SentenceSpan[] {
  const out: SentenceSpan[] = [];
  const push = (start: number, end: number) => {
    const raw = text.slice(start, end);
    const lead = raw.length - raw.trimStart().length;
    const body = raw.trim();
    if (!body) return;
    const s = start + lead;
    out.push({ start: s, end: s + body.length, text: body, words: wordSpans(body, s) });
  };
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "\n") {
      push(start, i);
      start = i + 1;
      continue;
    }
    if (!/[.!?…]/.test(ch) || !endsSentence(text, i)) continue;
    // Take the rest of "?!", "...", and closing quotes or brackets.
    let end = i + 1;
    while (end < text.length && /[.!?…"'”’)\]]/.test(text[end])) end += 1;
    if (end < text.length && !/\s/.test(text[end])) continue;
    push(start, end);
    start = end;
    i = end - 1;
  }
  push(start, text.length);
  return out;
}

// ---- Finding words the AI copied from the draft (spec 6.5: `where`, `evidence`, `wrong`) ----

const FOLD: Record<string, string> = { "’": "'", "‘": "'", "`": "'", "“": '"', "”": '"', "–": "-", "—": "-", " ": " " };

/** The text folded for matching (lower case, plain quotes and dashes, one space), and where each character came from. */
function fold(text: string): { folded: string; from: number[] } {
  let folded = "";
  const from: number[] = [];
  let space = false;
  for (let i = 0; i < text.length; i++) {
    const ch = FOLD[text[i]] ?? text[i];
    if (/\s/.test(ch)) {
      if (!space && folded) {
        folded += " ";
        from.push(i);
      }
      space = true;
      continue;
    }
    space = false;
    for (const part of ch.toLowerCase()) {
      folded += part;
      from.push(i);
    }
  }
  return { folded: folded.trimEnd(), from };
}

/** The quote without wrapping quotation marks, ellipses or end punctuation the AI may add. */
function cleanQuote(quote: string): string {
  return quote.trim().replace(/^["'“”‘’«»(\[…\s.]+|["'“”‘’«»)\]…\s.,;:!?]+$/g, "");
}

/**
 * Where the quote is in the text, ignoring case, curly quotes, dashes and extra spaces. null = not in the text.
 * The first place is used when the words appear more than once.
 */
export function findQuote(text: string, quote: string): Span | null {
  const q = fold(cleanQuote(quote)).folded;
  if (!q) return null;
  const { folded, from } = fold(text);
  const at = folded.indexOf(q);
  if (at < 0) return null;
  return { start: from[at], end: from[at + q.length - 1] + 1 };
}

/** A sentence folded for comparing two essays: lower case, words only. */
export function sentenceKey(sentence: string): string {
  return wordSpans(sentence).map((w) => w.word.toLowerCase().replace(/’/g, "'")).join(" ");
}
