// Technical settings of the AI calls. Product limits (questions per day, tool calls, timeout) stay in
// AI_LIMITS in src/config/settings.ts (spec 6.6). Model names come from the environment, because names change.
import { parseModelList } from "./fallback";

export const ADVISOR = {
  /** spec F9 body rules: one question of at most this many characters. */
  questionMaxChars: 500,
  /** The chat sends at most this many earlier turns, each cut to this length. */
  historyTurns: 6,
  historyTurnMaxChars: 2000,
  maxCompletionTokens: 1800,
  /** After this long, the model must answer with what it has, inside the 25-second limit (AI_LIMITS.timeoutMs). */
  finalAnswerAfterMs: 18_000,
  /**
   * A plain-text answer is sent back once for the JSON format only when at least this much time is left (about one
   * free-model answer). With less, the checked text is shown, so the student does not wait for a retry that cannot end.
   */
  formatRetryMinMs: 10_000,
  temperature: 0.2,
  promptVersion: "advisor-v4",
} as const;

export const REPORT = {
  // The fast model thinks before it answers, so it needs room for both.
  maxCompletionTokens: 4000,
  temperature: 0.2,
  /** Part of the profile hash: a new prompt version builds a new report once. */
  promptVersion: "report-v2",
  /** After a failed build, opening My Profile shows the busy state for this long instead of calling the AI again. */
  retryAfterFailureMs: 3 * 60_000,
} as const;

/** The model fallback chain (fallback.ts). */
export const FALLBACK = {
  /**
   * One model call may take at most this long while another model is left to try, so one slow model cannot use
   * the whole 45 seconds (AI_LIMITS.timeoutMs), while giving large Studio JSON rubrics time to finish cleanly.
   */
  attemptTimeoutMs: 28_000,
  /**
   * Free fallback models think at length by default (measured: about 20 seconds for one answer), so they are asked
   * for low effort to answer inside the 25 seconds. The configured model keeps its own setting.
   */
  reasoningEffort: "low",
} as const;

export interface AiEnv {
  baseURL: string;
  apiKey: string;
  advisorModel: string;
  fastModel: string;
  /** AI_MODEL_FALLBACK: tried in this order after the configured model fails (no credit, rate limit, outage). */
  fallbackModels: string[];
}

/** null = the AI is not set up (spec 8.4 test 14: the rest of the app still works). */
export function readAiEnv(): AiEnv | null {
  const { AI_BASE_URL, AI_API_KEY, AI_MODEL_ADVISOR, AI_MODEL_FAST, AI_MODEL_FALLBACK } = process.env;
  if (!AI_BASE_URL || !AI_API_KEY || !AI_MODEL_ADVISOR) return null;
  return {
    baseURL: AI_BASE_URL,
    apiKey: AI_API_KEY,
    advisorModel: AI_MODEL_ADVISOR,
    fastModel: AI_MODEL_FAST || AI_MODEL_ADVISOR,
    fallbackModels: parseModelList(AI_MODEL_FALLBACK),
  };
}
