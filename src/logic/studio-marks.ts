// What the editor draws on the draft (owner decision, 20 Dec 2026: checks are drawn on the exact words). Pure: a
// check in, a list of marks out. A mark only points at words of the draft; it never changes the text (spec 1.6
// rule 4). Plain-text ranges come from the checks; the editor turns them into its own positions (essay-doc.ts).
import type { InstantCheck, TextRange } from "./essay-checks";

/** How a mark looks. Each look differs in more than color: wavy, dashed, dotted or a tint (WCAG 1.4.1). */
export type MarkTone = "fix" | "check" | "style" | "comment" | "strength" | "language" | "fact" | "evidence";

export interface TextMark {
  /** Unique for each range. */
  id: string;
  /** The item of the check panel it belongs to: one item may mark several places. */
  item: string;
  answer: number;
  start: number;
  end: number;
  tone: MarkTone;
  /** true = drawn only while its item is open (style numbers, evidence for a level). */
  quiet: boolean;
}

/** The panel tab that shows an item (spec 2.6: Overview, Comments, Language, Facts). */
export type PanelTab = "overview" | "comments" | "language" | "facts";

interface Ranged {
  id: string;
  range: TextRange;
}

/** The parts of an AI result that point at the draft (src/ai/essay-schemas.ts EssayAiResult has this shape). */
export interface AiMarksInput {
  scorer: readonly { points: readonly { id: string; evidence: { range: TextRange } | null }[] }[];
  coach: {
    comments: readonly (Ranged & { kind: string })[];
    language: readonly Ranged[];
    facts: readonly Ranged[];
    topics: readonly { id: string; range: TextRange | null }[];
    anyUniversity: readonly Ranged[];
  } | null;
}

/** The panel item of an instant check: its place in the list of instant checks. */
export const instantItem = (index: number) => `i${index}`;

const valid = (r: TextRange) => r.end > r.start && r.start >= 0;

/** Marks for the instant checks. Problems to fix or check are always drawn; style numbers only when opened. */
export function instantMarks(checks: readonly InstantCheck[]): TextMark[] {
  return checks.flatMap((check, index) => {
    const tone: MarkTone = check.severity === "fix" ? "fix" : check.severity === "check" ? "check" : "style";
    return check.ranges.filter(valid).map((r, i) => ({
      id: `${instantItem(index)}-${i}`, item: instantItem(index), answer: r.answer, start: r.start, end: r.end, tone, quiet: tone === "style",
    }));
  });
}

/** Marks for the AI check. Items the student accepted or ignored are left out. */
export function aiMarks(result: AiMarksInput, hidden: ReadonlySet<string> = new Set()): TextMark[] {
  const out: TextMark[] = [];
  const add = (item: string, range: TextRange | null, tone: MarkTone, quiet = false) => {
    if (!range || !valid(range) || hidden.has(item)) return;
    out.push({ id: `${item}-0`, item, answer: range.answer, start: range.start, end: range.end, tone, quiet });
  };
  for (const s of result.scorer) for (const p of s.points) add(p.id, p.evidence?.range ?? null, "evidence", true);
  const c = result.coach;
  if (!c) return out;
  for (const x of c.comments) add(x.id, x.range, x.kind === "strength" ? "strength" : "comment");
  for (const x of c.anyUniversity) add(x.id, x.range, "comment");
  for (const x of c.language) add(x.id, x.range, "language");
  for (const x of c.facts) add(x.id, x.range, "fact");
  for (const x of c.topics) add(x.id, x.range, "evidence", true);
  return out;
}

/**
 * The one mark to open from several at the same place: one that is drawn (or open) first, then the shortest,
 * because a word inside a long sentence is more specific than the sentence. null when none is drawn.
 */
export function pickMark<T extends { from: number; to: number; quiet: boolean; item: string }>(candidates: readonly T[], openItem: string | null): T | null {
  const shown = candidates.filter((m) => !m.quiet || m.item === openItem);
  return [...shown].sort((a, b) => a.to - a.from - (b.to - b.from))[0] ?? null;
}

/** Which tab holds an item: c (comment) and u (true for any university) are comments, l language, f and t facts. */
export function tabForItem(item: string): PanelTab {
  if (/^[cu]\d+$/.test(item)) return "comments";
  if (/^l\d+$/.test(item)) return "language";
  if (/^[ft]\d+$/.test(item)) return "facts";
  return "overview";
}
