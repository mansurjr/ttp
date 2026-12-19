// The one place that calls the AI (spec 6.6), so the provider can be changed in one file.
// Provider: any OpenAI-compatible Chat Completions API (OpenRouter today), set in the environment.
// Code calculates, AI explains (spec 1.6): the tools hand the model results from src/logic, and every
// answer goes through the server checks in checks.ts before anything is shown (spec 6.5).
import "server-only";
import OpenAI from "openai";
import type { ChatCompletion, ChatCompletionCreateParamsNonStreaming, ChatCompletionMessageParam } from "openai/resources/chat/completions";
import { AI_LIMITS } from "@/config/settings";
import {
  checkAdvisorAnswer, checkProfileReport, parseAdvisorAnswer, parseProfileReport, withSafeSentences,
  type AdvisorAnswer, type ProfileReport, type TaskProposal,
} from "./checks";
import { ADVISOR, REPORT, readAiEnv, type AiEnv } from "./config";
import {
  ADVISOR_SYSTEM_PROMPT, FACTS_REMINDER, FORMAT_REMINDER, questionWithHistory, REPORT_FACTS_REMINDER, REPORT_FORMAT_REMINDER,
  REPORT_SYSTEM_PROMPT, reportUserMessage,
} from "./prompts";
import { ADVISOR_ANSWER_JSON_SCHEMA, PROFILE_REPORT_JSON_SCHEMA } from "./schemas";
import type { ToolContext } from "./tool-context";
import { runTool, stepText, TOOL_DEFINITIONS } from "./tools";

/** What the service needs from the provider. Tests pass a scripted one instead of the real client. */
export interface AiClient {
  env: AiEnv;
  create: (body: ChatCompletionCreateParamsNonStreaming, options: { signal: AbortSignal }) => Promise<ChatCompletion>;
}

let cached: { env: AiEnv; client: AiClient } | null = null;

function defaultClient(): AiClient | null {
  const env = readAiEnv();
  if (!env) return null;
  if (!cached || cached.env.baseURL !== env.baseURL || cached.env.apiKey !== env.apiKey) {
    // Our own loop retries once on a bad answer; one network retry is enough on top of that.
    const openai = new OpenAI({ baseURL: env.baseURL, apiKey: env.apiKey, maxRetries: 1, timeout: AI_LIMITS.timeoutMs, defaultHeaders: { "X-Title": "TopTierPrep AI" } });
    cached = { env, client: { env, create: (body, options) => openai.chat.completions.create(body, options) } };
  }
  return cached.client;
}

/** Writes the real error to the server log only. Never the key, never to the student (spec 7.5). */
function logError(job: string, error: unknown): void {
  const status = error instanceof OpenAI.APIError ? ` ${error.status ?? ""}` : "";
  const name = error instanceof Error ? error.name : "Error";
  const message = error instanceof Error ? error.message.slice(0, 300) : String(error).slice(0, 300);
  console.error(`[ai:${job}]${status} ${name}: ${message}`);
}

/** One timeout for the whole job (spec 6.6: 25 seconds), also stopped when the student leaves. */
function deadline(outer?: AbortSignal): { signal: AbortSignal; done: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_LIMITS.timeoutMs);
  const stop = () => controller.abort();
  outer?.addEventListener("abort", stop);
  return {
    signal: controller.signal,
    done: () => {
      clearTimeout(timer);
      outer?.removeEventListener("abort", stop);
    },
  };
}

/** The model's last reply (if any) and a reminder, for one retry. Empty assistant turns are not sent. */
function replyAgain(previous: string | null | undefined, reminder: string): ChatCompletionMessageParam[] {
  const turns: ChatCompletionMessageParam[] = previous ? [{ role: "assistant", content: previous }] : [];
  return [...turns, { role: "user", content: reminder }];
}

export function aiConfigured(): boolean {
  return readAiEnv() != null;
}

// ---- Advisor (spec F9, 6.2) ----

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export type AdvisorResult =
  | {
      ok: true;
      answer: AdvisorAnswer;
      /** true = the message still wrote prices, dates or percentages after one retry: show only the cards (spec 6.5). */
      messageRemoved: boolean;
      tokens: number;
    }
  | { ok: false; reason: "not_configured" | "busy" | "format"; tokens: number };

export async function runAdvisor(
  input: {
    question: string;
    history: readonly ChatTurn[];
    ctx: ToolContext;
    onStep?: (text: string) => void;
    signal?: AbortSignal;
  },
  client: AiClient | null = defaultClient(),
): Promise<AdvisorResult> {
  if (!client) return { ok: false, reason: "not_configured", tokens: 0 };
  const { signal, done } = deadline(input.signal);
  let tokens = 0;

  // The earlier chat comes from the browser, so it goes in as data inside the student's message (spec 6.4 rule 7).
  const messages: ChatCompletionMessageParam[] = [
    { role: "system", content: ADVISOR_SYSTEM_PROMPT },
    { role: "user", content: questionWithHistory(input.question, input.history) },
  ];
  const seenIds = new Set<string>();
  const proposals: TaskProposal[] = [];
  const cache = {};
  const calledBefore = new Set<string>();
  const started = Date.now();
  let toolCalls = 0;
  let formatRetried = false;
  let factsRetried = false;
  // The answer before the "no prices or dates" retry: its cards can still be shown (spec 6.5).
  let withoutMessage: AdvisorAnswer | null = null;
  const cardsOnly = (answer: AdvisorAnswer): AdvisorResult => ({ ok: true, answer: { ...answer, message: "" }, messageRemoved: true, tokens });

  try {
    // Each turn is either tool calls or the final answer. Retries add at most two more turns.
    for (let turn = 0; turn < AI_LIMITS.toolCallsPerQuestion + 3; turn++) {
      // Ask for the answer once the tool budget or most of the time is used, so the student gets one (spec 6.6).
      const finalOnly = toolCalls >= AI_LIMITS.toolCallsPerQuestion || formatRetried || factsRetried || Date.now() - started > ADVISOR.finalAnswerAfterMs;
      const response = await client.create(
        {
          model: client.env.advisorModel,
          messages,
          tools: TOOL_DEFINITIONS,
          tool_choice: finalOnly ? "none" : "auto",
          response_format: { type: "json_schema", json_schema: { name: "advisor_answer", strict: true, schema: ADVISOR_ANSWER_JSON_SCHEMA } },
          max_completion_tokens: ADVISOR.maxCompletionTokens,
          temperature: ADVISOR.temperature,
        },
        { signal },
      );
      tokens += response.usage?.total_tokens ?? 0;
      const message = response.choices[0]?.message;
      if (!message) return withoutMessage ? cardsOnly(withoutMessage) : { ok: false, reason: "busy", tokens };

      const calls = (message.tool_calls ?? []).filter((call) => call.type === "function");
      if (calls.length && !finalOnly) {
        messages.push({ role: "assistant", content: message.content || null, tool_calls: calls });
        for (const call of calls) {
          let content: string;
          const key = `${call.function.name}:${call.function.arguments}`;
          if (toolCalls >= AI_LIMITS.toolCallsPerQuestion) {
            content = JSON.stringify({ error: "tool_limit_reached", message: "Answer now with the data you have." });
          } else if (calledBefore.has(key)) {
            toolCalls += 1;
            content = JSON.stringify({ error: "already_called", message: "You already have this result above. Use it and answer now." });
          } else {
            calledBefore.add(key);
            toolCalls += 1;
            input.onStep?.(stepText(call.function.name, call.function.arguments, input.ctx));
            const output = runTool(call.function.name, call.function.arguments, input.ctx, cache);
            output.ids.forEach((id) => seenIds.add(id));
            proposals.push(...output.proposals);
            content = JSON.stringify(output.data);
          }
          messages.push({ role: "tool", tool_call_id: call.id, content });
        }
        continue;
      }

      const parsed = parseAdvisorAnswer(message.content);
      if (!parsed) {
        if (withoutMessage) return cardsOnly(withoutMessage);
        if (formatRetried) return { ok: false, reason: "format", tokens };
        formatRetried = true;
        messages.push(...replyAgain(message.content, FORMAT_REMINDER));
        continue;
      }

      const checked = checkAdvisorAnswer(parsed, { seenIds, proposals });
      if (!checked.messageHasFacts) return { ok: true, answer: checked.answer, messageRemoved: false, tokens };
      if (factsRetried) return cardsOnly(checked.answer);
      factsRetried = true;
      withoutMessage = checked.answer;
      messages.push(...replyAgain(message.content, FACTS_REMINDER));
    }
    return withoutMessage ? cardsOnly(withoutMessage) : { ok: false, reason: "busy", tokens };
  } catch (error) {
    logError("advisor", error);
    // A timeout during the "no prices or dates" retry still leaves the checked cards to show (spec 6.5).
    return withoutMessage ? cardsOnly(withoutMessage) : { ok: false, reason: "busy", tokens };
  } finally {
    done();
  }
}

// ---- Profile report (spec F8) ----

export type ReportResult = { ok: true; report: ProfileReport; tokens: number } | { ok: false; reason: "not_configured" | "busy" | "format"; tokens: number };

export async function writeProfileReport(
  input: {
    data: unknown;
    filled: ReadonlySet<string>;
    missing: readonly string[];
    fallback: { summary: string; moneyNote: string; steps: readonly string[] };
  },
  client: AiClient | null = defaultClient(),
): Promise<ReportResult> {
  if (!client) return { ok: false, reason: "not_configured", tokens: 0 };
  const { signal, done } = deadline();
  let tokens = 0;
  const messages: ChatCompletionMessageParam[] = [
    { role: "system", content: REPORT_SYSTEM_PROMPT },
    { role: "user", content: reportUserMessage(input.data) },
  ];
  let formatRetried = false;
  // The checked report before the "no amounts or dates" retry. If the retry fails, it is shown with the unsafe
  // sentences replaced, rather than no report at all.
  let first: ProfileReport | null = null;
  // Unsafe sentences are replaced by code text; the checked points stay.
  const ready = (report: ProfileReport): ReportResult => ({ ok: true, report: withSafeSentences(report, input.fallback), tokens });

  try {
    for (;;) {
      const response = await client.create(
        {
          model: client.env.fastModel,
          messages,
          response_format: { type: "json_schema", json_schema: { name: "profile_report", strict: true, schema: PROFILE_REPORT_JSON_SCHEMA } },
          max_completion_tokens: REPORT.maxCompletionTokens,
          reasoning_effort: "low",
          temperature: REPORT.temperature,
        },
        { signal },
      );
      tokens += response.usage?.total_tokens ?? 0;
      const content = response.choices[0]?.message?.content ?? null;
      const parsed = parseProfileReport(content);
      if (!parsed) {
        if (first) return ready(first);
        if (formatRetried) return { ok: false, reason: "format", tokens };
        formatRetried = true;
        messages.push(...replyAgain(content, REPORT_FORMAT_REMINDER));
        continue;
      }
      const checked = checkProfileReport(parsed, { filled: input.filled, missing: input.missing, fallbackSteps: input.fallback.steps });
      if (checked.textHasFacts && !first) {
        first = checked.report;
        messages.push(...replyAgain(content, REPORT_FACTS_REMINDER));
        continue;
      }
      return ready(checked.report);
    }
  } catch (error) {
    logError("report", error);
    return first ? ready(first) : { ok: false, reason: "busy", tokens };
  } finally {
    done();
  }
}
