// The public essay rubric, version 1 (spec 6.8). Which points apply to a draft, the four levels, and how levels
// changed between two saved versions ("Version 3: Specific details went from Getting there to Solid", spec 2.6).
// Pure. The names and descriptions of the points are in src/content/studio.ts.
import { STUDIO } from "@/config/settings";
import type { EssayFocus, EssayKind, LimitUnit } from "./essay-kinds";

/** Every check stores the rubric version it used (spec 6.8). A change to the points needs a new version. */
export const RUBRIC_VERSION = "essay-rubric-v1";

/** Words, not numbers, on the screen (spec 2.6). The AI answers 1 to 4. */
export const LEVELS = ["needs_work", "getting_there", "solid", "strong"] as const;
export type Level = (typeof LEVELS)[number];

export const BASE_POINTS = ["answers_question", "specific_details", "reflection", "structure", "own_voice", "clear_language"] as const;
export const EXTRA_POINTS = ["specific_fit", "role_and_result", "uses_space", "evidence_for_course"] as const;
export type RubricPointId = (typeof BASE_POINTS)[number] | (typeof EXTRA_POINTS)[number];
export const RUBRIC_POINTS: readonly RubricPointId[] = [...BASE_POINTS, ...EXTRA_POINTS];

export interface RubricInput {
  kind: EssayKind;
  focus: EssayFocus;
  /** The limit of this essay, or null when it is not confirmed. */
  limit: { value: number; unit: LimitUnit } | null;
  /** Words in the draft (for one UCAS answer: in that answer). */
  words: number;
}

/**
 * A short answer of 100 words or less (spec 6.8). With a word limit, the limit decides. Without one, a short
 * answer whose draft has 100 words or less counts as one.
 */
export function isShortAnswer(input: RubricInput): boolean {
  if (input.limit?.unit === "words") return input.limit.value <= STUDIO.shortAnswerMaxWords;
  return input.kind === "short_answer" && input.words <= STUDIO.shortAnswerMaxWords;
}

/** The points one draft is checked on. A UCAS statement is checked answer by answer, each with these points. */
export function rubricPoints(input: RubricInput): RubricPointId[] {
  if (input.kind === "ucas") return [...BASE_POINTS, "evidence_for_course"];
  if (isShortAnswer(input)) return ["answers_question", "specific_details", "clear_language", "uses_space"];
  if (input.focus === "why_us" || input.focus === "why_major") return [...BASE_POINTS, "specific_fit"];
  if (input.focus === "activity" || input.focus === "challenge") return [...BASE_POINTS, "role_and_result"];
  return [...BASE_POINTS];
}

/** 1 → Needs work ... 4 → Strong. null for anything else. */
export function levelFromNumber(value: number): Level | null {
  return Number.isInteger(value) && value >= 1 && value <= LEVELS.length ? LEVELS[value - 1] : null;
}

export function levelNumber(level: Level): number {
  return LEVELS.indexOf(level) + 1;
}

export interface LevelChange {
  point: RubricPointId;
  from: Level;
  to: Level;
}

/** Points whose level changed from one saved version to the next, the biggest change first. */
export function levelChanges(before: Partial<Record<RubricPointId, Level>>, after: Partial<Record<RubricPointId, Level>>): LevelChange[] {
  return RUBRIC_POINTS.flatMap((point) => {
    const from = before[point];
    const to = after[point];
    return from && to && from !== to ? [{ point, from, to }] : [];
  }).sort((a, b) => Math.abs(levelNumber(b.to) - levelNumber(b.from)) - Math.abs(levelNumber(a.to) - levelNumber(a.from)));
}
