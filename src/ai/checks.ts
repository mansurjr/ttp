// Server checks before anything from the AI is shown (spec 6.5). Pure: data in, result out.
// Code calculates, AI explains (spec 1.6 rule 1): the AI must not write prices, dates, percentages or links,
// because the app draws those from the database (spec 6.2 "key safety idea", 6.4 rule 3).
import {
  AdvisorAnswerSchema, MAX_CARDS, MAX_FOLLOW_UPS, ProfileReportSchema, REPORT_NEXT_STEPS,
} from "./schemas";
import type { z } from "zod";

export type AdvisorAnswer = z.infer<typeof AdvisorAnswerSchema>;
export type SuggestedTask = AdvisorAnswer["suggested_tasks"][number];
export type ProfileReport = z.infer<typeof ProfileReportSchema>;
export type ReportItem = ProfileReport["strengths"][number];

// ---- Written facts: money, dates, percentages, links ----

export type FactKind = "money" | "date" | "percent" | "link";
export interface WrittenFact {
  kind: FactKind;
  text: string;
}

const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
// Not after a digit or a decimal point, so "IELTS 7.5 May" is not the 5th of May.
const DAY = "(?<![\\d.,])\\d{1,2}(?:st|nd|rd|th)?";
const UNITS = "first|second|third|fourth|fifth|sixth|seventh|eighth|ninth";
const ORDINAL = `(?:(?:twenty|thirty)[- ]?(?:${UNITS})|${UNITS}|tenth|eleventh|twelfth|thirteenth|fourteenth|fifteenth|sixteenth|seventeenth|eighteenth|nineteenth|twentieth|thirtieth)`;
const NUMBER_WORD =
  "(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)";
const NUMBER_WORDS = `${NUMBER_WORD}(?:[\\s-]+(?:and\\s+)?${NUMBER_WORD})*`;
const SCALE = "(?:k|m|bn|thousand|million|billion)";
// Currency codes are matched in capitals only, so plain words like "try" are not money.
const CODES = "USD|HKD|AED|SAR|QAR|KWD|BHD|OMR|EUR|GBP|UZS|KZT|KGS|TJS|TMT|CNY|RMB|JPY|KRW|SGD|CAD|AUD|NZD|CHF|TRY|RUB|MYR|INR";
const WORDS = "dollars?|euros?|pounds?|dirhams?|riyals?|so['’]?ms?|soums?|tenge|yuan|rupees?|francs?|liras?|rubles?|roubles?|ringgits?|yen|bucks";
const COUNTRY = "(?:US|U\\.S\\.|American|HK|Hong Kong|Canadian|Australian|Singapore|New Zealand)\\s";
const PERIOD = "(?:per|a|an|each)\\s+(?:year|month|semester|term)\\b(?!\\s+(?:ago|later|earlier|before|after|from))";
const PERCENT = "(?:percent|per cent)\\b";

// Only SAT scores have 4 digits (up to 1600). Any other number of 4 or more digits reads as money.
const SAT_MAX = 1600;
const SCORE_WORDS = /\b(?:P?SAT|scores?|scored)\b/i;
const GPA_BEFORE = /\b(?:GPA|grades?|scores?|scored|rated|rating)\b[^.!?\n]{0,12}$/i;

/** The text of the sentence before `index`. */
function sentenceBefore(text: string, index: number): string {
  return text.slice(0, index).split(/[.!?](?:\s|$)|\n/).pop() ?? "";
}

/** true = this match is allowed text, not a written fact. */
type Allow = (match: RegExpExecArray, text: string) => boolean;

// "you may 2 ..." or "may first ..." is the verb, not a date. A date says "May", with a capital.
const verbMay: Allow = (m) => /\bmay\b/.test(m[0]);

/** A year (1900 to 2100), or an SAT score in a sentence about scores. */
const yearOrScore: Allow = (m, text) => {
  const value = Number(m[0].replace(/,/g, ""));
  if (/^\d{4}$/.test(m[0]) && value >= 1900 && value <= 2100) return true;
  if (value > SAT_MAX) return false;
  return SCORE_WORDS.test(sentenceBefore(text, m.index)) || /^\s*(?:on\s+the\s+)?P?SAT\b/i.test(text.slice(m.index + m[0].length));
};

/** "4/5" after GPA is a grade, not the 4th of May. Otherwise a real month and day. */
const notGrade: Allow = (m, text) => {
  const [a, b] = m[0].split("/").map(Number);
  const isDate = a >= 1 && b >= 1 && ((a <= 12 && b <= 31) || (a <= 31 && b <= 12));
  return !isDate || GPA_BEFORE.test(text.slice(0, m.index));
};

const PATTERNS: { kind: FactKind; re: RegExp; allow?: Allow }[] = [
  // Money: symbols, codes, currency words, scales, periods, and any number of 4 or more digits.
  { kind: "money", re: /[$€£¥₹]\s?\d/g },
  { kind: "money", re: /\d\s?[$€£¥₹]/g },
  { kind: "money", re: new RegExp(`\\b(?:${CODES})\\s?\\d`, "g") },
  { kind: "money", re: new RegExp(`\\d[\\d,.]*\\s?${SCALE}?\\s?(?:${CODES})\\b`, "g") },
  { kind: "money", re: new RegExp(`\\d[\\d,.]*\\s?${SCALE}?\\s(?:${COUNTRY})?(?:${WORDS})\\b`, "gi") },
  { kind: "money", re: new RegExp(`\\b\\d[\\d,.]*\\s?${SCALE}?\\s+${PERIOD}`, "gi") },
  { kind: "money", re: /\b\d(?:[\d,.]*\d)?\s?(?:k|bn)\b|\b\d(?:[\d,.]*\d)?\s?(?:thousand|million|billion)\b/gi },
  { kind: "money", re: new RegExp(`\\b(?:${NUMBER_WORDS}|a|a few|several)[\\s-]+(?:thousand|million|billion)\\b`, "gi") },
  { kind: "money", re: new RegExp(`\\b${NUMBER_WORDS}\\s+(?:${COUNTRY})?(?:${WORDS})\\b`, "gi") },
  { kind: "money", re: /(?<![\d.,])(?:\d{1,3}(?:,\d{3})+|\d{4,})(?:\.\d+)?(?!\d)/g, allow: yearOrScore },
  // Dates: numeric, day-month, month-day, month-year and ordinal words.
  { kind: "date", re: /\b\d{4}-\d{1,2}-\d{1,2}\b/g },
  { kind: "date", re: /\b\d{1,2}[./]\d{1,2}[./]\d{2,4}\b/g },
  { kind: "date", re: /(?<![\d.,/])\d{1,2}\/\d{1,2}(?![\d/]|[.,]\d)/g, allow: notGrade },
  { kind: "date", re: new RegExp(`\\b${DAY}\\s+(?:of\\s+)?${MONTH}\\b`, "gi"), allow: verbMay },
  { kind: "date", re: new RegExp(`\\b${ORDINAL}\\s+(?:day\\s+)?of\\s+${MONTH}\\b`, "gi"), allow: verbMay },
  { kind: "date", re: new RegExp(`\\b${MONTH}\\.?\\s+${DAY}\\b(?![.,]\\d)`, "gi"), allow: verbMay },
  { kind: "date", re: new RegExp(`\\b${MONTH}\\.?\\s+(?:the\\s+)?${ORDINAL}\\b`, "gi"), allow: verbMay },
  { kind: "date", re: new RegExp(`\\b${MONTH}\\.?\\s+\\d{4}\\b`, "gi"), allow: verbMay },
  // Percentages, in digits or in words.
  { kind: "percent", re: /%|\b\d[\d,.]*\s?(?:percent|per cent)\b/gi },
  { kind: "percent", re: new RegExp(`\\b(?:${NUMBER_WORDS}|a few|several|half a)\\s+${PERCENT}`, "gi") },
  { kind: "link", re: /\bhttps?:\/\/\S+|\bwww\.\S+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|org|edu|net|gov|ac\.[a-z]{2}|edu\.[a-z]{2})\b/gi },
];

/**
 * Prices, money amounts, dates, percentages and links written in AI text.
 * Test scores ("SAT 1350", "IELTS 6.5"), GPAs, counts and years on their own are allowed.
 */
export function findWrittenFacts(text: string): WrittenFact[] {
  const found: WrittenFact[] = [];
  for (const { kind, re, allow } of PATTERNS) {
    for (const match of text.matchAll(re)) {
      if (!allow || !allow(match as RegExpExecArray, text)) found.push({ kind, text: match[0] });
    }
  }
  return found;
}

export function hasWrittenFacts(text: string): boolean {
  return findWrittenFacts(text).length > 0;
}

// ---- University IDs ----

/** Keeps IDs that appeared in a tool result in this conversation, in order, without repeats (spec 6.5). */
export function keepSeenIds(ids: readonly string[], seen: ReadonlySet<string>): { kept: string[]; dropped: string[] } {
  const unique = [...new Set(ids)];
  return { kept: unique.filter((id) => seen.has(id)), dropped: unique.filter((id) => !seen.has(id)) };
}

// ---- Format ----

function tryJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * Models sometimes wrap JSON in a code fence even with structured outputs, and without the schema (tool turns)
 * some write a line before or after it. The object from the first "{" to the last "}" is tried then.
 * The shape is still checked by the Zod schema.
 */
function readJson(raw: string | null | undefined): unknown {
  if (!raw) return null;
  const text = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const whole = tryJson(text);
  if (whole != null) return whole;
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  return start >= 0 && end > start ? tryJson(text.slice(start, end + 1)) : null;
}

/** null = wrong format: the caller tries once more, then shows a friendly error (spec 6.5). */
export function parseAdvisorAnswer(raw: string | null | undefined): AdvisorAnswer | null {
  const parsed = AdvisorAnswerSchema.safeParse(readJson(raw));
  return parsed.success ? parsed.data : null;
}

/**
 * A plain-text reply (no JSON in it) as an answer. Free models sometimes answer in words on a turn that may still
 * call tools, where no schema can be forced. The text is the message, the cards are the universities the tools
 * looked at one by one (code picks them, from tool results), and nothing else. The caller runs the same checks on it
 * and uses it only when the JSON retry cannot run in time or fails (spec 6.5). null = empty, or broken JSON.
 */
export function proseAnswer(raw: string | null | undefined, focusIds: readonly string[]): AdvisorAnswer | null {
  const text = (raw ?? "").trim();
  if (!text || text.includes("{")) return null;
  // The chat shows plain text, so bold marks and heading marks would show as symbols.
  const message = text.replace(/\*\*(.+?)\*\*/g, "$1").replace(/^#{1,6}\s+/gm, "");
  const parsed = AdvisorAnswerSchema.safeParse({ message, university_ids: focusIds.slice(0, MAX_CARDS), warnings: [], follow_up_questions: [], suggested_tasks: [] });
  return parsed.success ? parsed.data : null;
}

export function parseProfileReport(raw: string | null | undefined): ProfileReport | null {
  const parsed = ProfileReportSchema.safeParse(readJson(raw));
  return parsed.success ? parsed.data : null;
}

// ---- Advisor answer ----

/** A task made by the suggest_tasks tool. Code wrote its title and counted its due date back from the deadline. */
export interface TaskProposal {
  university_id: string;
  title: string;
  description: string;
  due_date: string | null;
}

const clean = (list: readonly string[]) => list.map((s) => s.trim()).filter((s) => s && !hasWrittenFacts(s));
const sameText = (a: string, b: string) => a.trim().replace(/\s+/g, " ").toLowerCase() === b.trim().replace(/\s+/g, " ").toLowerCase();

/**
 * Only code makes tasks and dates (spec F10). A task is kept only when it matches a suggest_tasks proposal from this
 * conversation by university and title. Title, university and due date then come from the proposal; the AI gives only
 * the description, and only if it writes no facts.
 */
function tasksFromProposals(tasks: readonly SuggestedTask[], proposals: readonly TaskProposal[]): SuggestedTask[] {
  const used = new Set<TaskProposal>();
  return tasks.flatMap((task) => {
    const proposal = proposals.find((p) => !used.has(p) && p.university_id === task.university_id && sameText(p.title, task.title));
    if (!proposal) return [];
    used.add(proposal);
    const description = task.description.trim() && !hasWrittenFacts(task.description) ? task.description.trim() : proposal.description;
    return [{ title: proposal.title, description, university_id: proposal.university_id, due_date: proposal.due_date }];
  });
}

export function checkAdvisorAnswer(
  answer: AdvisorAnswer,
  ctx: { seenIds: ReadonlySet<string>; proposals: readonly TaskProposal[] },
): { answer: AdvisorAnswer; messageHasFacts: boolean; droppedIds: string[] } {
  const { kept, dropped } = keepSeenIds(answer.university_ids, ctx.seenIds);

  return {
    answer: {
      message: answer.message.trim(),
      university_ids: kept,
      warnings: clean(answer.warnings),
      follow_up_questions: clean(answer.follow_up_questions).slice(0, MAX_FOLLOW_UPS),
      suggested_tasks: tasksFromProposals(answer.suggested_tasks, ctx.proposals),
    },
    messageHasFacts: hasWrittenFacts(answer.message),
    droppedIds: dropped,
  };
}

// ---- A reply that only announces a lookup ----

// "Let me pull up your result", "I will check the costs": the model says what it will do instead of doing it, and
// the student gets no answer (seen with free models, spec 8.4 test 9). The verb must follow right after, so
// "let me explain" or "let me know if I should check" is not an announcement.
const LOOKUP =
  /\b(?:let me|i will|i['’]ll|i am going to|i['’]m going to|i need to)\s+(?:now\s+|first\s+|quickly\s+|also\s+)?(?:check|look|pull|fetch|get|find|search|see|review|open|load|read|gather)\b/i;
/** A message longer than this is a real answer, even with such a phrase in it. */
const LOOKUP_MAX_CHARS = 240;

/**
 * true = a short message, with no tasks, that only says the model will look something up. Cards may come with it:
 * the caller decides whether they are enough to show.
 */
export function announcesLookup(answer: AdvisorAnswer): boolean {
  const message = answer.message.trim();
  if (!message || message.length > LOOKUP_MAX_CHARS || answer.suggested_tasks.length) return false;
  return LOOKUP.test(message);
}

// ---- Profile report ----

// A "fact" only restates the profile ("You have SAT 1480."). A point that judges it is the AI's opinion and must be
// labelled as one (spec 6.4 rule 5, F8), so these words turn a "fact" into an "opinion". Never the other way.
const JUDGMENT =
  /\b(?:strong(?:er|est)?|weak(?:er|est)?|high(?:er|est)?(?!\s+school)|low(?:er|est)?|good|great|excellent|impressive|outstanding|competitive|solid|promising|fits?|suits?|(?<!as\s)well|very|too|enough|limited|best|ideal|perfect|ready)\b/i;

const labelled = (item: ReportItem): ReportItem => (item.type === "fact" && JUDGMENT.test(item.text) ? { ...item, type: "opinion" } : item);

const ENGLISH_RETAKE_CLAIM = /\b(?:retak\w*|below\s+(?:the\s+)?minimum|not\s+meet|doesn['’]t\s+meet|does\s+not\s+meet|too\s+low|low\s+score|raise\s+your\s+(?:toefl|ielts)|improve\s+your\s+(?:toefl|ielts))\b/i;

export function checkProfileReport(
  report: ProfileReport,
  ctx: {
    filled: ReadonlySet<string>;
    missing: readonly string[];
    fallbackSteps: readonly string[];
    /** True when the student's English test meets all published minimums at checked universities (no English blocker). */
    englishMeetsAllPublished?: boolean;
  },
): { report: ProfileReport; textHasFacts: boolean } {
  // Spec 6.5: a point must be based on a field the student really filled in. Missing data is not a weakness.
  const keep = (items: readonly ReportItem[]) => items.filter((item) => ctx.filled.has(item.based_on) && !hasWrittenFacts(item.text)).map(labelled);
  const improvements = keep(report.improvements).filter((item) => {
    if (!ctx.englishMeetsAllPublished) return true;
    if (item.based_on !== "toefl" && item.based_on !== "ielts") return true;
    // Never urge retaking an English test that already meets every published minimum (e.g. TOEFL 5.0 on the 1-6 scale).
    return !ENGLISH_RETAKE_CLAIM.test(item.text);
  });
  const steps = clean(report.next_steps);
  for (const step of ctx.fallbackSteps) {
    if (steps.length >= REPORT_NEXT_STEPS) break;
    if (!steps.includes(step)) steps.push(step);
  }

  return {
    report: {
      summary: report.summary.trim(),
      strengths: keep(report.strengths),
      improvements,
      money_note: report.money_note.trim(),
      // Code knows which fields are empty, so the AI cannot invent or hide missing information (spec F8).
      missing_information: [...ctx.missing],
      next_steps: steps.slice(0, REPORT_NEXT_STEPS),
    },
    textHasFacts: hasWrittenFacts(report.summary) || hasWrittenFacts(report.money_note),
  };
}

/** The checked report, with a summary or money note that still writes facts replaced by code text (spec 6.5). */
export function withSafeSentences(report: ProfileReport, fallback: { summary: string; moneyNote: string }): ProfileReport {
  return {
    ...report,
    summary: hasWrittenFacts(report.summary) ? fallback.summary : report.summary,
    money_note: hasWrittenFacts(report.money_note) ? fallback.moneyNote : report.money_note,
  };
}
