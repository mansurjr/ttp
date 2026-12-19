// Answer formats of the essay check (spec 6.5 formats A and B, 6.9): a strict JSON schema for the model, the same
// shape in Zod for the server check, and the checked result the screen and the database get. Pure.
// There is no field for replacement sentences (spec 6.5).
import { z } from "zod";
import { LEVELS, RUBRIC_POINTS, type RubricPointId } from "@/logic/essay-rubric";

/** Field limits of spec 6.5. The prompt asks for a little less, so a model that is close still passes. */
export const ESSAY_FORMAT = {
  reasonWords: 30,
  evidenceWords: 8,
  whereWords: 8,
  commentWords: 35,
  wrongWords: 6,
  rightWords: 6,
  ruleWords: 20,
  fixWords: 30,
  questionWords: 25,
  missingWords: 20,
  factWords: 30,
  /** A quoted passage that is not in the draft may have at most this many words: more is new essay text (spec 2.6). */
  newQuoteWords: 4,
  maxMissing: 3,
  topFixes: 3,
  maxComments: 12,
  maxLanguage: 15,
  maxFacts: 8,
  maxAnyUniversity: 6,
} as const;

export const ANSWERS_QUESTION = ["yes", "partly", "no"] as const;
export const SCORER_FLAGS = ["generic_sentences", "cliche", "lists_achievements", "sensitive", "write_request"] as const;
export const COMMENT_KINDS = ["question", "problem", "strength", "cliche", "generic", "unclear"] as const;
export const TOPIC_STATUSES = ["covered", "partly", "missing"] as const;

// ---- What the model sends (checked again by essay-guards.ts) ----

const text = z.string().max(2000);

export const ScorerRawSchema = z.object({
  answers_question: z.enum(ANSWERS_QUESTION),
  missing: z.array(text).max(10),
  levels: z.array(z.object({ point: z.string(), level: z.number(), reason: text, evidence: text })).max(20),
  top_fixes: z.array(z.object({ point: z.string(), fix: text, question: text })).max(10),
  flags: z.array(z.string()).max(10),
});
export type ScorerRaw = z.infer<typeof ScorerRawSchema>;

const quoted = z.object({ where: text, text });
export const CoachRawSchema = z.object({
  comments: z.array(z.object({ where: text, kind: z.string(), text })).max(40),
  language: z.array(z.object({ wrong: text, right: text, rule: text })).max(40),
  profile_differences: z.array(quoted).max(20),
  cannot_verify: z.array(quoted).max(20),
  topics: z.array(z.object({ topic: text, status: z.enum(TOPIC_STATUSES), where: text })).max(20),
  any_university: z.array(z.object({ where: text })).max(20),
});
export type CoachRaw = z.infer<typeof CoachRawSchema>;

/** Models sometimes wrap JSON in a code fence. The object from the first "{" to the last "}" is tried then. */
export function readJson(raw: string | null | undefined): unknown {
  if (!raw) return null;
  const tryParse = (s: string) => {
    try {
      return JSON.parse(s) as unknown;
    } catch {
      return null;
    }
  };
  const direct = tryParse(raw.trim());
  if (direct != null) return direct;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  return start >= 0 && end > start ? tryParse(raw.slice(start, end + 1)) : null;
}

export function parseScorer(raw: string | null | undefined): ScorerRaw | null {
  const parsed = ScorerRawSchema.safeParse(readJson(raw));
  return parsed.success ? parsed.data : null;
}

export function parseCoach(raw: string | null | undefined): CoachRaw | null {
  const parsed = CoachRawSchema.safeParse(readJson(raw));
  return parsed.success ? parsed.data : null;
}

// ---- Strict JSON schemas for the model ----

const str = (description: string) => ({ type: "string", description });
const obj = (properties: Record<string, unknown>) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });
const list = (items: unknown, description: string) => ({ type: "array", items, description });

export function scorerJsonSchema(points: readonly RubricPointId[]): Record<string, unknown> {
  const point = { type: "string", enum: [...points] };
  return obj({
    answers_question: { type: "string", enum: [...ANSWERS_QUESTION] },
    missing: list({ type: "string" }, "Parts of the question the draft does not answer. Empty if none."),
    levels: list(
      obj({ point, level: { type: "integer", enum: [1, 2, 3, 4] }, reason: str("One reason, addressed to the student."), evidence: str("Up to 8 words copied exactly from the draft, or empty.") }),
      "One item for each rubric point.",
    ),
    top_fixes: list(obj({ point, fix: str("What to change. No new essay text."), question: str("One question that helps the student find a real detail.") }), "Exactly 3, most important first."),
    flags: list({ type: "string", enum: [...SCORER_FLAGS] }, "Flags, often empty."),
  });
}

export function coachJsonSchema(topics: readonly string[]): Record<string, unknown> {
  const where = str("2 to 8 words copied exactly from the draft.");
  return obj({
    comments: list(obj({ where, kind: { type: "string", enum: [...COMMENT_KINDS] }, text: str("The comment.") }), "Up to 12 comments."),
    language: list(obj({ wrong: str("The wrong word or words, copied exactly from the draft."), right: str("The corrected word or words, at most 6."), rule: str("The rule, short.") }), "Spelling and grammar mistakes only."),
    profile_differences: list(obj({ where, text: str("What differs from the profile.") }), "Places where the draft and the profile disagree."),
    cannot_verify: list(obj({ where, text: str("What we cannot confirm.") }), "Claims about the university that are not in the university facts."),
    topics: list(obj({ topic: topics.length ? { type: "string", enum: [...topics] } : str("A required topic."), status: { type: "string", enum: [...TOPIC_STATUSES] }, where: str("Words copied from the draft, or empty when missing.") }), "One item for each required topic. Empty if there are none."),
    any_university: list(obj({ where }), "Only for 'why_us': sentences that would be true for any university."),
  });
}

// ---- The checked result (what the screen shows and a saved version keeps) ----

const Range = z.object({ answer: z.number().int().min(0).max(2), start: z.number().int().min(0), end: z.number().int().min(0) });
const Point = z.enum(RUBRIC_POINTS as [RubricPointId, ...RubricPointId[]]);

export const ScorerResultSchema = z.object({
  answer: z.number().int().min(0).max(2),
  answersQuestion: z.enum(ANSWERS_QUESTION),
  missing: z.array(z.object({ id: z.string(), text: z.string() })),
  points: z.array(z.object({ id: z.string(), point: Point, level: z.enum(LEVELS), reason: z.string(), evidence: z.object({ quote: z.string(), range: Range }).nullable() })),
  topFixes: z.array(z.object({ id: z.string(), point: Point, fix: z.string(), question: z.string() })),
  flags: z.array(z.enum(SCORER_FLAGS)),
});
export type ScorerResult = z.infer<typeof ScorerResultSchema>;

const Quoted = z.object({ id: z.string(), quote: z.string(), range: Range, text: z.string() });
export const CoachResultSchema = z.object({
  comments: z.array(Quoted.extend({ kind: z.enum(COMMENT_KINDS) })),
  language: z.array(z.object({ id: z.string(), wrong: z.string(), right: z.string(), rule: z.string(), range: Range })),
  facts: z.array(Quoted.extend({ kind: z.enum(["profile", "cannot_verify"]) })),
  topics: z.array(z.object({ id: z.string(), topic: z.string(), status: z.enum(TOPIC_STATUSES), quote: z.string().nullable(), range: Range.nullable() })),
  anyUniversity: z.array(z.object({ id: z.string(), quote: z.string(), range: Range })),
});
export type CoachResult = z.infer<typeof CoachResultSchema>;

export const EssayAiResultSchema = z.object({
  rubricVersion: z.string(),
  promptVersion: z.string(),
  /** One for each answer: a UCAS statement is scored answer by answer (spec 6.8). */
  scorer: z.array(ScorerResultSchema).min(1).max(3),
  /** null = the Coach could not answer; the levels and fixes still show (spec 6.9). */
  coach: CoachResultSchema.nullable(),
  /** The draft describes serious harm: the screen adds one kind sentence (spec 6.8). */
  sensitive: z.boolean(),
});
export type EssayAiResult = z.infer<typeof EssayAiResultSchema>;

/** Where a "This comment is wrong" report points (check_reports.section, migration 0013). */
export type ReportSection = "point" | "fix" | "comment" | "language" | "fact" | "topic" | "any_university";

/**
 * The item with this ID in a checked result, with the AI's words for the report and no words of the draft: a report
 * on a draft that was never saved must not keep any of it (migration 0013, spec 7.5). null = no such item.
 */
export function findResultItem(result: EssayAiResult, id: string): { section: ReportSection; text: string } | null {
  for (const s of result.scorer) {
    const point = s.points.find((p) => p.id === id);
    if (point) return { section: "point", text: point.reason };
    const missing = s.missing.find((m) => m.id === id);
    if (missing) return { section: "point", text: missing.text };
    const fix = s.topFixes.find((f) => f.id === id);
    if (fix) return { section: "fix", text: `${fix.fix} ${fix.question}` };
  }
  const c = result.coach;
  if (!c) return null;
  const comment = c.comments.find((x) => x.id === id);
  if (comment) return { section: "comment", text: comment.text };
  const lang = c.language.find((x) => x.id === id);
  if (lang) return { section: "language", text: `→ ${lang.right}. ${lang.rule}` };
  const fact = c.facts.find((x) => x.id === id);
  if (fact) return { section: "fact", text: fact.text };
  const topic = c.topics.find((x) => x.id === id);
  if (topic) return { section: "topic", text: `${topic.topic}: ${topic.status}` };
  const any = c.anyUniversity.find((x) => x.id === id);
  if (any) return { section: "any_university", text: "True for any university" };
  return null;
}
