// The AI part of one essay check (spec 6.9 steps 2 to 4): the Scorer (format A) and the Coach (format B), each one
// JSON job with a fixed format, then the server checks of essay-guards.ts. Code checks run before this (step 1), and
// nothing here stores anything (step 5 is "Save version", in src/services/essays.ts).
// The Scorer and the Coach have separate jobs and models, so the Scorer can later be a fine-tuned model (spec 6.11).
// They do not depend on each other, so they run at the same time and the student waits for one, not two.
import { countWords } from "@/logic/essay-text";
import { RUBRIC_VERSION, rubricPoints } from "@/logic/essay-rubric";
import { ESSAY_AI, type EssayModels } from "./essay-config";
import { asksToWriteForMe, checkCoach, checkScorer } from "./essay-guards";
import type { JobUsage, JsonJobResult, JsonJobRunner } from "./essay-job";
import { COACH_REMINDER, SCORER_REMINDER, coachSystemPrompt, coachUserMessage, scorerSystemPrompt, scorerUserMessage, type EssayAiContext } from "./essay-prompts";
import { coachJsonSchema, parseCoach, parseScorer, scorerJsonSchema, type CoachResult, type EssayAiResult, type ScorerResult } from "./essay-schemas";

export type EssayAiOutcome =
  | ({ status: "ready"; result: EssayAiResult } & JobUsage)
  /** "Write it for me": the screen says no in one friendly sentence and asks questions instead (spec 2.6). */
  | ({ status: "refused" } & JobUsage)
  | ({ status: "not_configured" | "busy" | "format" } & JobUsage);

const FAILURE_ORDER = ["not_configured", "busy", "format"] as const;

function usage(results: readonly JsonJobResult<unknown>[]): JobUsage {
  return { tokens: results.reduce((sum, r) => sum + r.tokens, 0), model: results.find((r) => r.model)?.model ?? null };
}

export async function runEssayAi(ctx: EssayAiContext, runner: JsonJobRunner, options: { models: EssayModels; signal?: AbortSignal }): Promise<EssayAiOutcome> {
  const texts = ctx.answers.map((a) => a.text);
  // A short "please write my essay" needs no AI call (spec 2.6, 6.10 refusal tests).
  if (asksToWriteForMe(texts)) return { status: "refused", tokens: 0, model: null };

  const scorers = ctx.answers.map((answer, i) => {
    // A UCAS statement is checked answer by answer, each against its own question (spec 6.8).
    const points = rubricPoints({ kind: ctx.kind, focus: ctx.focus, limit: ctx.kind === "ucas" ? null : ctx.limit, words: countWords(answer.text) });
    return runner<ScorerResult>({
      job: "essay-scorer",
      model: options.models.scorer,
      system: scorerSystemPrompt(points),
      user: scorerUserMessage(ctx, i),
      schema: { name: "essay_scorer", schema: scorerJsonSchema(points) },
      ...ESSAY_AI.scorer,
      reminder: SCORER_REMINDER,
      accept: (content) => checkScorer(parseScorer(content), { points, answers: texts, answer: i }),
      signal: options.signal,
      timeoutMs: ESSAY_AI.timeoutMs,
    });
  });

  const topics = ctx.university?.requiredTopics ?? [];
  const whyUs = ctx.focus === "why_us";
  const coach = runner<CoachResult>({
    job: "essay-coach",
    model: options.models.coach,
    system: coachSystemPrompt({ whyUs, hasTopics: topics.length > 0 }),
    user: coachUserMessage(ctx),
    schema: { name: "essay_coach", schema: coachJsonSchema(topics) },
    ...ESSAY_AI.coach,
    reminder: COACH_REMINDER,
    accept: (content) => {
      const raw = parseCoach(content);
      return raw ? checkCoach(raw, { answers: texts, topics, whyUs }) : null;
    },
    signal: options.signal,
    timeoutMs: ESSAY_AI.timeoutMs,
  });

  const [scored, coached] = await Promise.all([Promise.all(scorers), coach]);
  const used = usage([...scored, coached]);
  const failed = scored.filter((s) => !s.ok);
  if (failed.length) {
    // Levels and fixes are the heart of the check: without them, the screen shows only the code checks (spec 6.5).
    const reasons = new Set(failed.map((f) => (f.ok ? "busy" : f.reason)));
    return { status: FAILURE_ORDER.find((r) => reasons.has(r)) ?? "busy", ...used };
  }
  const values = scored.flatMap((s) => (s.ok ? [s.value] : []));
  if (values.some((v) => v.flags.includes("write_request"))) return { status: "refused", ...used };

  return {
    status: "ready",
    result: {
      rubricVersion: RUBRIC_VERSION,
      promptVersion: ESSAY_AI.promptVersion,
      scorer: values,
      coach: coached.ok ? coached.value : null,
      sensitive: values.some((v) => v.flags.includes("sensitive")),
    },
    ...used,
  };
}
