// Technical settings of the essay check (spec 6.9). The product limits (10 checks a day, 1,200 words) are in
// src/config/settings.ts. Model names come from the environment, because names change.

export const ESSAY_AI = {
  /** Part of the stored-result key: a new prompt version checks a draft again once. */
  promptVersion: "essay-check-v2",
  // Reasoning models think before they answer, so they need room for both. Temperature: the lowest (spec 6.9).
  /** Each job's own deadline: under the 60 s proxy read timeout, above the advisor's 45 s (AI_LIMITS.timeoutMs). */
  timeoutMs: 55_000,
  scorer: { maxCompletionTokens: 4000, temperature: 0 },
  coach: { maxCompletionTokens: 8000, temperature: 0 },
} as const;

export interface EssayModels {
  /** AI_MODEL_ESSAY_SCORER, or null for the advisor model. */
  scorer: string | null;
  /** AI_MODEL_ESSAY_COACH, or null for the advisor model. */
  coach: string | null;
}

/** spec 6.9: one model for the Scorer and one for the Coach, so the Scorer can later be a fine-tuned model. */
export function essayModels(env: Record<string, string | undefined> = process.env): EssayModels {
  return { scorer: env.AI_MODEL_ESSAY_SCORER?.trim() || null, coach: env.AI_MODEL_ESSAY_COACH?.trim() || null };
}

/** The model version in the stored-result key (spec 6.9): the configured models, not the one that answered. */
export function essayModelVersion(models: EssayModels, advisorModel: string): string {
  return `scorer=${models.scorer ?? advisorModel};coach=${models.coach ?? advisorModel}`;
}
