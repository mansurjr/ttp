// Kinds of essays in the Essay Studio (spec 2.6 Part 1) and the form rules we know from spec 5.6.
// Pure: data in, result out.

export const ESSAY_KINDS = ["personal_statement", "supplemental", "short_answer", "statement_of_purpose", "scholarship", "ucas"] as const;
export type EssayKind = (typeof ESSAY_KINDS)[number];

/** What the question is about. It picks the rubric's extra point (spec 6.8). The student chooses it. */
export const ESSAY_FOCUSES = ["why_us", "why_major", "community", "activity", "challenge", "other"] as const;
export type EssayFocus = (typeof ESSAY_FOCUSES)[number];

export type LimitUnit = "words" | "characters";

/** The "What you must send" parts that are essays (application_parts.part, migration 0001). */
export const ESSAY_PARTS = ["personal_statement", "supplemental", "short_answers"] as const;
export type EssayPart = (typeof ESSAY_PARTS)[number];

export const isEssayPart = (part: string): part is EssayPart => (ESSAY_PARTS as readonly string[]).includes(part);

/**
 * UCAS personal statement for UK universities (spec 5.6, checked 18 December 2026): 3 questions, 4,000 characters in
 * total with spaces, each answer at least 350 characters. The 4,000 is from UCAS; the 350 is from university pages.
 */
export const UCAS_RULES = {
  answers: 3,
  totalMaxCharacters: 4000,
  answerMinCharacters: 350,
  totalSource: "https://ucas.com/node/457586",
  minimumSource: "https://www.dundee.ac.uk/feature/how-answer-ucas-personal-statement-questions",
  checkedOn: "2026-12-18",
} as const;

/** UK undergraduate applications go through UCAS, so a UK personal statement is a UCAS statement. */
const UCAS_COUNTRY = "GB";

/** The kind of essay a part asks for, or null when the part is not an essay (resume, video and so on). */
export function kindForPart(part: string, countryCode: string | null): EssayKind | null {
  if (!isEssayPart(part)) return null;
  if (part === "short_answers") return "short_answer";
  if (part === "supplemental") return "supplemental";
  return countryCode === UCAS_COUNTRY ? "ucas" : "personal_statement";
}

/**
 * The kinds a student may give an essay for this part. Our data has one "personal_statement" part, which some
 * universities call a statement of purpose (KFUPM, spec 5.6), so the student may choose that name. Own essays
 * (no part) may be any kind.
 */
export function kindAllowedForPart(partKind: EssayKind | null, kind: EssayKind): boolean {
  if (!partKind) return true;
  if (partKind === "personal_statement") return kind === "personal_statement" || kind === "statement_of_purpose";
  return kind === partKind;
}

/** A UCAS statement has 3 answers. Every other kind has one. */
export function answerCount(kind: EssayKind): number {
  return kind === "ucas" ? UCAS_RULES.answers : 1;
}
