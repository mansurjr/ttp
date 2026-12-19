// Instant checks of a draft (spec 2.6 Part 1, Step 1): code only, no AI. They run on the plain text of each answer
// and say where in the text they point, so the editor can underline those words. The words of each message are in
// src/content/studio.ts; this file returns only codes and numbers.
import { STUDIO } from "@/config/settings";
import { UCAS_RULES, type EssayKind, type LimitUnit } from "./essay-kinds";
import { findUniversityNames, shortUniversityName, type NameIndex, type NamedUniversity } from "./essay-names";
import { countCharacters, countWords, sentenceKey, sentenceSpans, type Span } from "./essay-text";

/** A place in the draft. `answer` is 0 for most essays, 0 to 2 for the three UCAS answers. */
export interface TextRange extends Span {
  answer: number;
}

export interface EssayLimit {
  value: number;
  unit: LimitUnit;
}

/** Another essay the student saved, for "the same sentences" (spec 2.6). Only the student's own essays. */
export interface OtherEssay {
  id: string;
  universityName: string | null;
  kind: EssayKind;
  title: string | null;
  /** The plain text of each answer of its latest saved version. */
  texts: string[];
}

export interface InstantCheckInput {
  kind: EssayKind;
  /** The plain text of each answer (essay-doc.ts docToText). */
  answers: readonly string[];
  /** null = Not confirmed. A UCAS statement always uses UCAS_RULES. */
  limit: EssayLimit | null;
  /** The university the essay is for, or null (a scholarship essay, UCAS). */
  forUniversity: NamedUniversity | null;
  names: NameIndex;
  otherEssays: readonly OtherEssay[];
}

/** fix = must change before sending. check = look at it yourself. info = a number to know. ok = fine. */
export type Severity = "fix" | "check" | "info" | "ok";

export type InstantCheck =
  | { code: "empty"; severity: "info"; ranges: TextRange[] }
  | { code: "length"; severity: Severity; unit: LimitUnit; count: number; limit: number | null; over: number; total: boolean; ranges: TextRange[] }
  | { code: "too_long_for_ai"; severity: "check"; words: number; max: number; ranges: TextRange[] }
  | { code: "ucas_answer_short"; severity: "fix"; answer: number; count: number; minimum: number; ranges: TextRange[] }
  | { code: "ucas_names_university"; severity: "fix"; names: string[]; ranges: TextRange[] }
  | { code: "other_university"; severity: "check"; forName: string; names: string[]; ranges: TextRange[] }
  | { code: "same_sentences"; severity: "check"; count: number; essay: Omit<OtherEssay, "texts">; ranges: TextRange[] }
  | { code: "long_sentences"; severity: "info"; count: number; maxWords: number; ranges: TextRange[] }
  | { code: "repeated_word"; severity: "info"; word: string; count: number; ranges: TextRange[] }
  | { code: "i_starts"; severity: "info" | "check"; count: number; sentences: number; ranges: TextRange[] };

const inAnswer = (answer: number) => (s: Span): TextRange => ({ answer, start: s.start, end: s.end });

function lengthChecks(input: InstantCheckInput): InstantCheck[] {
  const out: InstantCheck[] = [];
  if (input.kind === "ucas") {
    // Each answer is at least 350 characters, all three at most 4,000 (spec 5.6).
    input.answers.forEach((text, i) => {
      const count = countCharacters(text);
      if (count < UCAS_RULES.answerMinCharacters) {
        out.push({ code: "ucas_answer_short", severity: "fix", answer: i + 1, count, minimum: UCAS_RULES.answerMinCharacters, ranges: [] });
      }
    });
    const total = input.answers.reduce((sum, text) => sum + countCharacters(text), 0);
    const over = Math.max(0, total - UCAS_RULES.totalMaxCharacters);
    out.unshift({ code: "length", severity: over ? "fix" : "ok", unit: "characters", count: total, limit: UCAS_RULES.totalMaxCharacters, over, total: true, ranges: [] });
    return out;
  }
  const text = input.answers.join("\n");
  const unit = input.limit?.unit ?? "words";
  const count = unit === "words" ? countWords(text) : countCharacters(text);
  if (!input.limit) return [{ code: "length", severity: "check", unit, count, limit: null, over: 0, total: false, ranges: [] }];
  const over = Math.max(0, count - input.limit.value);
  return [{ code: "length", severity: over ? "fix" : "ok", unit, count, limit: input.limit.value, over, total: false, ranges: [] }];
}

function nameChecks(input: InstantCheckInput): InstantCheck[] {
  const hits = input.answers.flatMap((text, i) => findUniversityNames(text, input.names, input.forUniversity).map((hit) => ({ hit, answer: i })));
  if (!hits.length) return [];
  const names = [...new Set(hits.map(({ hit }) => shortUniversityName(hit.name)))];
  const ranges = hits.flatMap(({ hit, answer }) => hit.spans.map(inAnswer(answer)));
  // One UCAS statement goes to every choice, so any university name is a problem (spec 2.6).
  if (input.kind === "ucas") return [{ code: "ucas_names_university", severity: "fix", names, ranges }];
  if (!input.forUniversity) return [];
  return [{ code: "other_university", severity: "check", forName: shortUniversityName(input.forUniversity.name), names, ranges }];
}

const ranked = (check: InstantCheck) => (check.code === "same_sentences" ? check.count : 0);

function sameSentenceChecks(input: InstantCheckInput): InstantCheck[] {
  const mine = input.answers.flatMap((text, answer) =>
    sentenceSpans(text)
      .filter((s) => s.words.length >= STUDIO.sameSentenceMinWords)
      .map((s) => ({ answer, span: s, key: sentenceKey(s.text) })),
  );
  const out: InstantCheck[] = [];
  for (const other of input.otherEssays) {
    const keys = new Set(other.texts.flatMap((t) => sentenceSpans(t).map((s) => sentenceKey(s.text))));
    const same = mine.filter((s) => keys.has(s.key));
    if (!same.length) continue;
    const essay = { id: other.id, universityName: other.universityName, kind: other.kind, title: other.title };
    out.push({ code: "same_sentences", severity: "check", count: same.length, essay, ranges: same.map((s) => inAnswer(s.answer)(s.span)) });
  }
  return out.sort((a, b) => ranked(b) - ranked(a));
}

// Short words that every essay repeats. Only words of 4 or more letters are counted, so shorter ones are not listed.
const COMMON_WORDS = new Set(
  ("about after again also always because been before being could does doing during each even every from have having here " +
    "into just like many more most much myself never once only other over some still such than that their them then there " +
    "these they this those through under until were what when where which while will with would your yours ourselves").split(" "),
);

function styleChecks(input: InstantCheckInput): InstantCheck[] {
  const sentences = input.answers.flatMap((text, answer) => sentenceSpans(text).map((s) => ({ answer, s })));
  const out: InstantCheck[] = [];

  const long = sentences.filter(({ s }) => s.words.length > STUDIO.longSentenceWords);
  if (long.length) out.push({ code: "long_sentences", severity: "info", count: long.length, maxWords: STUDIO.longSentenceWords, ranges: long.map(({ answer, s }) => inAnswer(answer)(s)) });

  // The university's own name is not a repeated word in an essay about it.
  const nameWords = new Set((input.forUniversity?.name ?? "").toLowerCase().split(/[^\p{L}]+/u));
  const counts = new Map<string, TextRange[]>();
  for (const { answer, s } of sentences) {
    for (const w of s.words) {
      const word = w.word.toLowerCase().replace(/’/g, "'");
      if (word.length < 4 || COMMON_WORDS.has(word) || nameWords.has(word) || /^\d+$/.test(word)) continue;
      counts.set(word, [...(counts.get(word) ?? []), inAnswer(answer)(w)]);
    }
  }
  [...counts.entries()]
    .filter(([, ranges]) => ranges.length >= STUDIO.repeatedWordMin)
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .slice(0, 3)
    .forEach(([word, ranges]) => out.push({ code: "repeated_word", severity: "info", word, count: ranges.length, ranges }));

  const starts = sentences.filter(({ s }) => /^I(?:['’](?:m|ve|d|ll))?$/.test(s.words[0]?.word ?? ""));
  if (sentences.length && starts.length) {
    const many = starts.length >= 3 && starts.length / sentences.length >= STUDIO.iStartShare;
    out.push({ code: "i_starts", severity: many ? "check" : "info", count: starts.length, sentences: sentences.length, ranges: starts.map(({ answer, s }) => inAnswer(answer)(s.words[0])) });
  }
  return out;
}

/** All instant checks, in the order the check panel lists them. */
export function instantChecks(input: InstantCheckInput): InstantCheck[] {
  if (input.answers.every((text) => !text.trim())) return [{ code: "empty", severity: "info", ranges: [] }];
  const words = input.answers.reduce((sum, text) => sum + countWords(text), 0);
  const tooLong: InstantCheck[] = words > STUDIO.draftMaxWords ? [{ code: "too_long_for_ai", severity: "check", words, max: STUDIO.draftMaxWords, ranges: [] }] : [];
  return [...lengthChecks(input), ...tooLong, ...nameChecks(input), ...sameSentenceChecks(input), ...styleChecks(input)];
}

/** true = the AI may check this draft: it has text and is not longer than the product limit (spec 2.6). */
export function readyForAiCheck(answers: readonly string[]): boolean {
  const words = answers.reduce((sum, text) => sum + countWords(text), 0);
  return words > 0 && words <= STUDIO.draftMaxWords;
}
