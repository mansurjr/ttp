// Technical settings of the AI calls. Product limits (questions per day, tool calls, timeout) stay in
// AI_LIMITS in src/config/settings.ts (spec 6.6). Model names come from the environment, because names change.

export const ADVISOR = {
  /** spec F9 body rules: one question of at most this many characters. */
  questionMaxChars: 500,
  /** The chat sends at most this many earlier turns, each cut to this length. */
  historyTurns: 6,
  historyTurnMaxChars: 2000,
  maxCompletionTokens: 1800,
  /** After this long, the model must answer with what it has, inside the 25-second limit (AI_LIMITS.timeoutMs). */
  finalAnswerAfterMs: 15_000,
  temperature: 0.2,
  promptVersion: "advisor-v2",
} as const;

export const REPORT = {
  // The fast model thinks before it answers, so it needs room for both.
  maxCompletionTokens: 4000,
  temperature: 0.2,
  /** Part of the profile hash: a new prompt version builds a new report once. */
  promptVersion: "report-v1",
  /** After a failed build, opening My Profile shows the busy state for this long instead of calling the AI again. */
  retryAfterFailureMs: 3 * 60_000,
} as const;

export interface AiEnv {
  baseURL: string;
  apiKey: string;
  advisorModel: string;
  fastModel: string;
}

/** null = the AI is not set up (spec 8.4 test 14: the rest of the app still works). */
export function readAiEnv(): AiEnv | null {
  const { AI_BASE_URL, AI_API_KEY, AI_MODEL_ADVISOR, AI_MODEL_FAST } = process.env;
  if (!AI_BASE_URL || !AI_API_KEY || !AI_MODEL_ADVISOR) return null;
  return { baseURL: AI_BASE_URL, apiKey: AI_API_KEY, advisorModel: AI_MODEL_ADVISOR, fastModel: AI_MODEL_FAST || AI_MODEL_ADVISOR };
}
