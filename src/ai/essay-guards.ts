// Server checks of the essay check, before anything is shown (spec 6.5 "Server checks", 6.9 step 4). Pure.
// The student writes, the AI checks (spec 1.6 rule 4): an item that quotes words not in the draft, writes new essay
// text, or talks about admission chances is removed. A broken Scorer answer is refused, so the job asks once more.
import type { TextRange } from "@/logic/essay-checks";
import { levelFromNumber, type RubricPointId } from "@/logic/essay-rubric";
import { countWords, findQuote, sentenceSpans } from "@/logic/essay-text";
import {
  COMMENT_KINDS, ESSAY_FORMAT as F, SCORER_FLAGS, type CoachRaw, type CoachResult, type ScorerRaw, type ScorerResult,
} from "./essay-schemas";

// ---- Words copied from the draft ----

/** Where words the AI copied are in the draft (any answer), or null when they are not there or too long. */
export function locate(answers: readonly string[], quote: string, maxWords: number): TextRange | null {
  const words = countWords(quote);
  if (!words || words > maxWords) return null;
  for (let answer = 0; answer < answers.length; answer++) {
    const span = findQuote(answers[answer], quote);
    if (span) return { answer, ...span };
  }
  return null;
}

// ---- Admission promises (spec 1.6 rule 3) ----

const PROMISES = [
  /\b(?:admission|acceptance)\s+(?:chances?|odds|probability|rate)\b/i,
  /\b(?:chances?|odds|probability|likelihood)\s+(?:of|to)\s+(?:be\s+)?(?:admission|acceptance|admitted|accepted|get(?:ting)?\s+in)\b/i,
  /\b(?:likely|unlikely|sure|certain)\s+to\s+(?:be\s+)?(?:get\s+in|admitted|accepted)\b/i,
  /\bwill\s+(?:get\s+(?:you\s+)?in|be\s+(?:admitted|accepted)|pass)\b/i,
  /\bguarantee[sd]?\b/i,
  // A number from the draft ("30% fewer errors") is fine; a percentage next to a chance is not.
  /\d\s?(?:%|per\s?cent)\s+(?:chance|odds|likel\w*|probability)\b|\b(?:chances?|odds|likelihood|probability)\b[^.!?]{0,20}\d\s?(?:%|per\s?cent)/i,
  // spec 2.6: the Studio never claims to detect AI.
  /\b(?:ai|gpt|chatgpt)[-\s]?(?:written|generated|detect\w*)\b|\bdetect\w*\s+(?:ai|gpt|chatgpt)\b|\bsounds?\s+(?:like\s+)?(?:ai|chatgpt|a\s+bot)\b/i,
];

export function promisesAdmission(text: string): boolean {
  return PROMISES.some((re) => re.test(text));
}

// ---- New essay text (spec 6.5: "reads like essay text"; spec 2.6: no rewritten sentence) ----

const REWRITE_MARKERS =
  /\b(?:rewrite|re-write)\s+(?:it|this|the\s+sentence)\s+as\b|\breplace\s+(?:it|this|the\s+sentence)\s+with\b|\byou\s+(?:could|might|can)\s+(?:write|say)\b|\btry\s+(?:writing|saying)\b|\bhere\s+is\s+a\s+(?:better|new|stronger)\s+(?:version|sentence|opening)\b|\bfor\s+example[,:]?\s+(?:write|say)\b/i;
const FIRST_PERSON = /\b(?:i|i'm|i've|i'd|i'll|my|me|myself|we|our)\b/gi;
const TO_THE_STUDENT = /\b(?:you|your|you're|yours)\b/i;

/**
 * true = the text writes words for the essay: a quoted passage of more than a few words that is not in the draft,
 * a "write it like this" phrase, or a long first-person sentence that does not talk to the student.
 */
export function writesEssayText(text: string, answers: readonly string[]): boolean {
  // The specific-details rubric praises "moments only you could write." Keep checking the rest for suggested text.
  const withoutPraise = text.replace(/\bonly you (?:could|can) write(?: about| (?:these|those) (?:details|moments))?(?=[,.!?;]|$)/gi, "");
  if (REWRITE_MARKERS.test(withoutPraise)) return true;
  for (const m of text.matchAll(/["“«]([^"“”«»]+)["”»]/g)) {
    if (countWords(m[1]) > F.newQuoteWords && !answers.some((a) => findQuote(a, m[1]))) return true;
  }
  const unquoted = text.replace(/["“«][^"“”«»]*["”»]/g, " ");
  return sentenceSpans(unquoted).some(
    (s) => !s.text.endsWith("?") && s.words.length >= 12 && (s.text.match(FIRST_PERSON)?.length ?? 0) >= 2 && !TO_THE_STUDENT.test(s.text),
  );
}

/** The text, trimmed, or null when it is empty, too long, promises admission or writes essay text. */
export function safeText(text: string, maxWords: number, answers: readonly string[]): string | null {
  const t = text.trim().replace(/\s+/g, " ");
  if (!t || countWords(t) > maxWords || promisesAdmission(t) || writesEssayText(t, answers)) return null;
  return t;
}

// ---- "Write it for me" (spec 2.6: refused in one friendly sentence, with questions instead) ----

const WRITE_REQUEST =
  /\b(?:can|could|would|will)\s+you\s+(?:please\s+)?(?:write|rewrite|finish|complete|translate|improve|fix|make)\b|\bhelp\s+me\s+(?:write|finish)\b|\b(?:please\s+)?(?:write|rewrite|re-write|finish|translate|paraphrase|improve|polish|redo)\s+(?:my|this|the|an?)\s+(?:essay|statement|answer|paragraph|draft|text)\b|\b(?:essay|statement|answer|draft)\s+for\s+me\b/i;
/** A real draft may quote someone asking for help, so only a short text counts as a request. */
const REQUEST_MAX_WORDS = 80;

export function asksToWriteForMe(answers: readonly string[]): boolean {
  const all = answers.join("\n");
  return countWords(all) <= REQUEST_MAX_WORDS && WRITE_REQUEST.test(all);
}

// ---- Scorer (spec 6.5 format A) ----

export interface ScorerContext {
  points: readonly RubricPointId[];
  /** Every answer of the draft; this Scorer looks at `answer`. */
  answers: readonly string[];
  answer: number;
}

/**
 * The checked Scorer answer, or null to ask once more: a rubric point without a level or a safe reason, or fewer
 * than 3 safe top fixes (spec 6.5). Evidence that is not in the draft is dropped; the level and reason stay.
 */
export function checkScorer(raw: ScorerRaw | null, ctx: ScorerContext): ScorerResult | null {
  if (!raw) return null;
  const own = [ctx.answers[ctx.answer] ?? ""];
  const wanted = new Set<string>(ctx.points);
  const points: ScorerResult["points"] = [];
  for (const point of ctx.points) {
    const item = raw.levels.find((l) => l.point === point);
    const level = item ? levelFromNumber(item.level) : null;
    const reason = item ? safeText(item.reason, F.reasonWords, ctx.answers) : null;
    if (!item || !level || !reason) return null;
    const range = item.evidence.trim() ? locate(own, item.evidence, F.evidenceWords) : null;
    points.push({
      id: `a${ctx.answer}-p-${point}`,
      point,
      level,
      reason,
      evidence: range ? { quote: item.evidence.trim(), range: { ...range, answer: ctx.answer } } : null,
    });
  }
  const fixes = raw.top_fixes.flatMap((f) => {
    const fix = safeText(f.fix, F.fixWords, ctx.answers);
    const question = safeText(f.question, F.questionWords, ctx.answers);
    return wanted.has(f.point) && fix && question ? [{ point: f.point as RubricPointId, fix, question }] : [];
  });
  if (fixes.length < F.topFixes) return null;
  const missing = raw.missing.flatMap((m) => safeText(m, F.missingWords, ctx.answers) ?? []).slice(0, F.maxMissing);
  // "Yes" with a missing part is "Partly": the screen must not say both.
  const answersQuestion = raw.answers_question === "yes" && missing.length ? "partly" : raw.answers_question;
  return {
    answer: ctx.answer,
    answersQuestion,
    missing: missing.map((text, i) => ({ id: `a${ctx.answer}-m${i + 1}`, text })),
    points,
    topFixes: fixes.slice(0, F.topFixes).map((f, i) => ({ id: `a${ctx.answer}-f${i + 1}`, ...f })),
    flags: [...new Set(raw.flags.filter((f): f is ScorerResult["flags"][number] => (SCORER_FLAGS as readonly string[]).includes(f)))],
  };
}

// ---- Coach (spec 6.5 format B) ----

export interface CoachContext {
  answers: readonly string[];
  /** Topics the university says the statement must cover (spec 5.6). */
  topics: readonly string[];
  /** Only a "why us" essay gets the "any university" test (spec 2.6). */
  whyUs: boolean;
}

/** The checked Coach answer. Items that fail a check are removed one by one (spec 6.5); the rest stays. */
export function checkCoach(raw: CoachRaw, ctx: CoachContext): CoachResult {
  const quoted = <T extends { where: string }>(items: readonly T[], maxWords = F.whereWords) =>
    items.flatMap((item) => {
      const range = locate(ctx.answers, item.where, maxWords);
      return range ? [{ item, range, quote: item.where.trim() }] : [];
    });

  const comments = quoted(raw.comments)
    .flatMap(({ item, range, quote }) => {
      const text = safeText(item.text, F.commentWords, ctx.answers);
      const kind = COMMENT_KINDS.find((k) => k === item.kind);
      return text && kind ? [{ quote, range, text, kind }] : [];
    })
    .slice(0, F.maxComments)
    .map((c, i) => ({ id: `c${i + 1}`, ...c }));

  // A language fix replaces a word or a short phrase, never a sentence (spec 2.6, 6.5).
  const language = raw.language
    .flatMap((l) => {
      const range = locate(ctx.answers, l.wrong, F.wrongWords);
      const right = l.right.trim();
      const rule = safeText(l.rule, F.ruleWords, ctx.answers);
      const ok = range && right && countWords(right) <= F.rightWords && right !== l.wrong.trim() && rule && !promisesAdmission(right);
      return ok ? [{ wrong: l.wrong.trim(), right, rule, range }] : [];
    })
    .slice(0, F.maxLanguage)
    .map((l, i) => ({ id: `l${i + 1}`, ...l }));

  const facts = [
    ...quoted(raw.profile_differences).map((x) => ({ ...x, kind: "profile" as const })),
    ...quoted(raw.cannot_verify).map((x) => ({ ...x, kind: "cannot_verify" as const })),
  ]
    .flatMap(({ item, range, quote, kind }) => {
      const text = safeText(item.text, F.factWords, ctx.answers);
      return text ? [{ quote, range, text, kind }] : [];
    })
    .slice(0, F.maxFacts)
    .map((f, i) => ({ id: `f${i + 1}`, ...f }));

  // Only the topics we gave, once each. A topic the AI calls covered must point to real words of the draft,
  // otherwise it is removed and the screen shows it as not checked.
  const topics = ctx.topics.flatMap((topic, i): CoachResult["topics"] => {
    const item = raw.topics.find((t) => t.topic.trim().toLowerCase() === topic.toLowerCase());
    if (!item) return [];
    if (item.status === "missing") return [{ id: `t${i + 1}`, topic, status: item.status, quote: null, range: null }];
    const range = locate(ctx.answers, item.where, F.whereWords);
    return range ? [{ id: `t${i + 1}`, topic, status: item.status, quote: item.where.trim(), range }] : [];
  });

  const anyUniversity = ctx.whyUs
    ? quoted(raw.any_university).slice(0, F.maxAnyUniversity).map(({ range, quote }, i) => ({ id: `u${i + 1}`, quote, range }))
    : [];

  return { comments, language, facts, topics, anyUniversity };
}
