// The one place that calls the AI (spec 6.6), so the provider can be changed in one file.
// Provider: any OpenAI-compatible Chat Completions API (OpenRouter today), set in the environment.
// Every call goes down the model fallback chain (fallback.ts): the configured model first, then AI_MODEL_FALLBACK,
// so a provider without credit or a rate-limited free model does not stop the advisor (spec 6.6).
// Code calculates, AI explains (spec 1.6): the tools hand the model results from src/logic, and every
// answer goes through the server checks in checks.ts before anything is shown (spec 6.5).
import "server-only";
import OpenAI from "openai";
import type { ChatCompletion, ChatCompletionCreateParamsNonStreaming, ChatCompletionMessageParam } from "openai/resources/chat/completions";
import { AI_LIMITS } from "@/config/settings";
import { isRequestedMatch } from "@/logic/evaluate";
import {
  announcesLookup, checkAdvisorAnswer, checkProfileReport, parseAdvisorAnswer, parseProfileReport, proseAnswer, withSafeSentences,
  type AdvisorAnswer, type ProfileReport, type TaskProposal,
} from "./checks";
import { ADVISOR, FALLBACK, REPORT, readAiEnv, type AiEnv } from "./config";
import { jsonJobTurns, type JsonJob, type JsonJobResult } from "./essay-job";
import { coolDownMs, modelChain, nextModel, restedLast, type AttemptFailure } from "./fallback";
import {
  ADVISOR_SYSTEM_PROMPT, ANSWER_NOW_REMINDER, FACTS_REMINDER, FORMAT_REMINDER, LOOKUP_REMINDER, questionWithHistory,
  REPORT_FACTS_REMINDER, REPORT_FORMAT_REMINDER, REPORT_SYSTEM_PROMPT, reportUserMessage, TOOLS_DONE_REMINDER,
} from "./prompts";
import { ADVISOR_ANSWER_JSON_SCHEMA, PROFILE_REPORT_JSON_SCHEMA } from "./schemas";
import type { ToolContext } from "./tool-context";
import { runTool, stepText, TOOL_DEFINITIONS } from "./tools";

/** Per call: the job signal, this attempt's time limit, and how often the SDK may retry the same model. */
export interface CallOptions {
  signal: AbortSignal;
  timeout?: number;
  maxRetries?: number;
}

/** What the service needs from the provider. Tests pass a scripted one instead of the real client. */
export interface AiClient {
  env: AiEnv;
  create: (body: ChatCompletionCreateParamsNonStreaming, options: CallOptions) => Promise<ChatCompletion>;
  /** Model → Date.now() when its rest ends (coolDownMs), shared by the jobs of this client. Tests may leave it out. */
  resting?: Map<string, number>;
}

let cached: { baseURL: string; apiKey: string; openai: OpenAI } | null = null;
// Kept in this server process only; a restart simply tries every model in order again.
const RESTING = new Map<string, number>();

function defaultClient(): AiClient | null {
  const env = readAiEnv();
  if (!env) return null;
  if (!cached || cached.baseURL !== env.baseURL || cached.apiKey !== env.apiKey) {
    // Our own loop retries once on a bad answer, and the chain moves to the next model on provider errors.
    const openai = new OpenAI({ baseURL: env.baseURL, apiKey: env.apiKey, maxRetries: 1, timeout: AI_LIMITS.timeoutMs, defaultHeaders: { "X-Title": "TopTierPrep AI" } });
    cached = { baseURL: env.baseURL, apiKey: env.apiKey, openai };
  }
  const { openai } = cached;
  // The env is read for every job, so a changed model list applies without a restart.
  return { env, create: (body, options) => openai.chat.completions.create(body, options), resting: RESTING };
}

/** Writes the real error to the server log only. Never the key, never to the student (spec 7.5). */
function logError(job: string, error: unknown): void {
  const status = error instanceof OpenAI.APIError ? ` ${error.status ?? ""}` : "";
  const name = error instanceof Error ? error.name : "Error";
  const message = error instanceof Error ? error.message.slice(0, 300) : String(error).slice(0, 300);
  console.error(`[ai:${job}]${status} ${name}: ${message}`);
}

interface Deadline {
  signal: AbortSignal;
  /** Date.now() when the job must stop. */
  endsAt: number;
  done: () => void;
}

/** One timeout for the whole job (spec 6.6: 25 seconds), also stopped when the student leaves. */
function deadline(outer?: AbortSignal, ms: number = AI_LIMITS.timeoutMs): Deadline {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  const stop = () => controller.abort();
  if (outer?.aborted) controller.abort();
  outer?.addEventListener("abort", stop);
  return {
    signal: controller.signal,
    endsAt: Date.now() + ms,
    done: () => {
      clearTimeout(timer);
      outer?.removeEventListener("abort", stop);
    },
  };
}

// ---- Model fallback chain (fallback.ts) ----

/** A 200 reply with no answer in it. Thrown only inside the chain, so the next model is tried. */
class EmptyReplyError extends Error {}

/** Why a reply holds no answer, or null when it has one. */
function emptyReply(response: ChatCompletion): string | null {
  // OpenRouter can answer 200 with an error object and no choices when the provider fails on the way.
  const choices = response.choices as ChatCompletion["choices"] | undefined;
  const message = choices?.[0]?.message;
  if (!message) return "no choices";
  const hasTools = (message.tool_calls ?? []).length > 0;
  if (!message.content?.trim() && !hasTools) return "empty reply";
  return null;
}

/** The provider's own words for an HTTP error, with OpenRouter's upstream message, to see if the model is the problem. */
function providerMessage(error: InstanceType<typeof OpenAI.APIError>): string {
  const body = error.error;
  const raw = body && typeof body === "object" && "metadata" in body ? (body as { metadata?: { raw?: unknown } }).metadata?.raw : undefined;
  const upstream = typeof raw === "string" ? raw : raw ? JSON.stringify(raw) : "";
  return `${error.message} ${upstream}`.slice(0, 600);
}

function describeFailure(error: unknown, signal: AbortSignal): AttemptFailure {
  if (signal.aborted || error instanceof OpenAI.APIUserAbortError) return { kind: "aborted" };
  if (error instanceof OpenAI.APIConnectionTimeoutError) return { kind: "timeout" };
  if (error instanceof OpenAI.APIConnectionError) return { kind: "network" };
  if (error instanceof EmptyReplyError) return { kind: "no_reply", message: error.message };
  if (error instanceof OpenAI.APIError && typeof error.status === "number") return { kind: "http", status: error.status, message: providerMessage(error) };
  // Only the SDK call runs inside the chain's try. OpenRouter sends status 200 and padding before the answer is
  // ready, so a connection that breaks while the model writes throws a plain TypeError ("terminated") or a
  // SyntaxError from the cut-off body, not an SDK error. Another model can still answer.
  return { kind: "network" };
}

const failureLabel = (f: AttemptFailure) => (f.kind === "http" ? `HTTP ${f.status}` : f.kind.replace("_", " "));

interface Chain {
  /**
   * Calls the current model and moves down the chain on errors that fall back. Throws when no model is left.
   * The body is built again for each attempt, so a model that takes over late gets a turn that fits the time left.
   */
  create: (body: () => Omit<ChatCompletionCreateParamsNonStreaming, "model">) => Promise<ChatCompletion>;
  /** Tokens of every reply in this job, from every model. A failed attempt adds 0. */
  tokens: () => number;
  /** The model that gave the last reply (as the provider names it), or null when none answered. */
  answeredBy: () => string | null;
}

/**
 * The chain for one job. It keeps the model that answered for the next turns, so a failed model is not asked again.
 * Models resting after a recent failure in another job (no credit, rate limit) are tried last.
 */
function chainFor(client: AiClient, job: string, configured: readonly string[], time: Deadline): Chain {
  const resting = client.resting;
  const models = resting ? restedLast(configured, resting, Date.now()) : [...configured];
  // OpenRouter counts reasoning against the same budget as the answer, including on the primary model.
  const openRouter = /^https:\/\/openrouter\.ai(?:\/|$)/i.test(client.env.baseURL);
  let at = 0;
  let tokens = 0;
  let answeredBy: string | null = null;
  return {
    tokens: () => tokens,
    answeredBy: () => answeredBy,
    async create(build) {
      for (;;) {
        const body = build();
        const model = models[at];
        const last = at === models.length - 1;
        const left = Math.max(1000, time.endsAt - Date.now());
        const isFree = model.endsWith(":free") || model === "openrouter/free";
        const effort = (openRouter || model !== configured[0] || isFree) && body.reasoning_effort == null ? { reasoning_effort: FALLBACK.reasoningEffort } : {};
        try {
          const response = await client.create(
            { ...body, ...effort, model },
            // Only the last model may use all the time left and one SDK retry; the others hand over quickly.
            { signal: time.signal, timeout: last ? left : Math.min(FALLBACK.attemptTimeoutMs, left), maxRetries: last ? 1 : 0 },
          );
          tokens += response.usage?.total_tokens ?? 0;
          const empty = emptyReply(response);
          // On the last model an empty reply goes back to the job, which asks once more for the format.
          if (empty && !last) throw new EmptyReplyError(empty);
          answeredBy = response.model || model;
          resting?.delete(model);
          return response;
        } catch (error) {
          const failure = describeFailure(error, time.signal);
          const rest = coolDownMs(failure);
          if (rest && resting) resting.set(model, Date.now() + rest);
          const next = nextModel(models, at, failure);
          if (next == null) throw error;
          console.warn(`[ai:${job}] ${model} could not answer (${failureLabel(failure)}), trying ${models[next]}.`);
          at = next;
        }
      }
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

/** Every result says how many tokens the job used (all models) and which model gave the last reply (null = none). */
interface Usage {
  tokens: number;
  model: string | null;
}

export type AdvisorResult =
  | ({
      ok: true;
      answer: AdvisorAnswer;
      /** true = the message still wrote prices, dates or percentages after one retry: show only the cards (spec 6.5). */
      messageRemoved: boolean;
    } & Usage)
  | ({ ok: false; reason: "not_configured" | "busy" | "format" } & Usage);

/** Tools that look at named universities. search_matches returns the whole list, so its IDs are no focus. */
const FOCUS_TOOLS: ReadonlySet<string> = new Set(["get_university", "check_funding", "compare_costs", "suggest_tasks"]);

function buildStudentSnapshot(ctx: ToolContext) {
  const p = ctx.profile;
  const counts = { match: 0, alternative_major: 0, not_yet: 0, not_fit: 0, not_chosen: 0 };
  for (const { card } of ctx.items) {
    if (card.programMatch.isAlternative && card.list !== "not_fit") counts.alternative_major += 1;
    else counts[card.list] += 1;
  }
  return {
    citizenship: p.citizenship,
    residence_country: p.residence_country,
    graduation_year: p.graduation_year,
    entry_year: p.entry_year,
    gpa: p.gpa,
    diploma_type: p.diploma_type,
    major: p.major,
    second_major: p.second_major,
    tests: p.tests,
    budget_entered: p.budget != null,
    funding_need: p.funding_need,
    wanted_countries: p.wanted_countries,
    avoided_countries: p.avoided_countries,
    activities: p.activities.slice(0, 15).map((a) => ({
      name: a.name.slice(0, 100),
      category: a.category,
      role: a.role ? a.role.slice(0, 80) : null,
    })),
    honors: p.honors.slice(0, 10).map((h) => ({
      title: h.title.slice(0, 100),
      level: h.level,
      year: h.year,
    })),
    universities_by_list: counts,
    checked_universities: ctx.items.slice(0, 12).map(({ record, card }) => ({
      name: record.university.name,
      country: record.university.country,
      list: card.list,
      requested_major_match: isRequestedMatch(card),
      alternative_major_only: card.programMatch.isAlternative,
      program_shown: card.programMatch.programName,
      level: card.level.level,
      match_score: card.match.shown,
    })),
  };
}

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
  if (!client) return { ok: false, reason: "not_configured", tokens: 0, model: null };
  const time = deadline(input.signal);
  const chain = chainFor(client, "advisor", modelChain(client.env.advisorModel, client.env.fallbackModels), time);
  const usage = (): Usage => ({ tokens: chain.tokens(), model: chain.answeredBy() });

  // Student snapshot gives immediate recall of profile/matches on Turn 1 without raw money/dates/rates (Rule 3).
  // Earlier chat comes from DB/browser, so it goes in as JSON data inside the student's message (spec 6.4 rule 7).
  const messages: ChatCompletionMessageParam[] = [
    { role: "system", content: ADVISOR_SYSTEM_PROMPT },
    { role: "user", content: questionWithHistory(input.question, input.history, buildStudentSnapshot(input.ctx)) },
  ];
  const seenIds = new Set<string>();
  const proposals: TaskProposal[] = [];
  const cache = {};
  const calledBefore = new Set<string>();
  const started = Date.now();
  let toolCalls = 0;
  let formatRetried = false;
  let factsRetried = false;
  // Replies that only said what the model would look up (announcesLookup). The first gets a turn that may still
  // call the tool, the second must answer, and a third ends the job: the student never sees "let me check" alone.
  let lookupReplies = 0;
  // The last such reply that came with checked cards: shown only when no real answer follows.
  let lookupWithCards: AdvisorAnswer | null = null;
  // Universities the tools looked at one by one: the cards of a plain-text answer (proseAnswer).
  const focusIds: string[] = [];
  // A checked plain-text answer: shown only when the JSON retry cannot run in time or fails.
  let proseFallback: AdvisorAnswer | null = null;
  // The answer before the "no prices or dates" retry: its cards can still be shown (spec 6.5).
  let withoutMessage: AdvisorAnswer | null = null;
  const done = (answer: AdvisorAnswer): AdvisorResult => ({ ok: true, answer, messageRemoved: false, ...usage() });
  const cardsOnly = (answer: AdvisorAnswer): AdvisorResult => ({ ok: true, answer: { ...answer, message: "" }, messageRemoved: true, ...usage() });
  /** The best checked thing to show when no full answer came: a text answer, then cards, then nothing. */
  const noAnswer = (reason: "busy" | "format"): AdvisorResult => {
    if (proseFallback) return done(proseFallback);
    if (withoutMessage) return cardsOnly(withoutMessage);
    if (lookupWithCards) return done(lookupWithCards);
    return { ok: false, reason, ...usage() };
  };
  const busy = () => noAnswer("busy");

  try {
    // Each turn is either tool calls or the final answer. Retries (format, facts, two lookup replies) add at most
    // four more turns, and the 25-second deadline still ends the job first.
    for (let turn = 0; turn < AI_LIMITS.toolCallsPerQuestion + 5; turn++) {
      // Ask for the answer once the tool budget or most of the time is used, so the student gets one (spec 6.6).
      // Built again for each model the chain tries: when a failed attempt used up the time for tools, the next model
      // is asked for the answer only.
      let finalOnly = false;
      const nextTurn = () => {
        finalOnly =
          toolCalls >= AI_LIMITS.toolCallsPerQuestion || formatRetried || factsRetried || lookupReplies >= 2 || Date.now() - started > ADVISOR.finalAnswerAfterMs;
        // After the tools ran, say in words what comes next. Without a schema, free models otherwise answer in plain
        // text, and a model forced to answer writes its plan for one more tool as the answer ("Let me pull up its details").
        const last = messages.at(-1);
        if (last?.role === "tool") messages.push({ role: "user", content: finalOnly ? ANSWER_NOW_REMINDER : TOOLS_DONE_REMINDER });
        else if (finalOnly && last?.role === "user" && last.content === TOOLS_DONE_REMINDER) messages[messages.length - 1] = { role: "user", content: ANSWER_NOW_REMINDER };
        return {
          messages,
          tools: TOOL_DEFINITIONS,
          tool_choice: finalOnly ? ("none" as const) : ("auto" as const),
          // Many providers force the schema from the first token, which leaves no room for a tool call (seen with
          // free models: "Let me check MIT first" as the whole answer, also after a first search). So the schema is
          // sent only when the model must answer and may not call a tool. On the other turns the prompt asks for the
          // same JSON, the parse checks it, and a reply that does not parse gets one more turn with the schema.
          ...(finalOnly ? { response_format: { type: "json_schema", json_schema: { name: "advisor_answer", strict: true, schema: ADVISOR_ANSWER_JSON_SCHEMA } } } as const : {}),
          max_completion_tokens: ADVISOR.maxCompletionTokens,
          temperature: ADVISOR.temperature,
        };
      };
      const response = await chain.create(nextTurn);
      const message = (response.choices as ChatCompletion["choices"] | undefined)?.[0]?.message;
      if (!message) return busy();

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
            if (FOCUS_TOOLS.has(call.function.name)) output.ids.forEach((id) => focusIds.includes(id) || focusIds.push(id));
            proposals.push(...output.proposals);
            content = JSON.stringify(output.data);
          }
          messages.push({ role: "tool", tool_call_id: call.id, content });
        }
        continue;
      }

      const parsed = parseAdvisorAnswer(message.content);
      const prose = parsed ? null : proseAnswer(message.content, focusIds);
      const candidate = parsed ?? prose;
      if (!candidate) {
        if (withoutMessage || formatRetried) return noAnswer("format");
        formatRetried = true;
        messages.push(...replyAgain(message.content, FORMAT_REMINDER));
        continue;
      }

      // A plain-text answer goes through the same checks as JSON.
      const checked = checkAdvisorAnswer(candidate, { seenIds, proposals });
      // "Let me pull up your result for it" is not an answer (spec 8.4 test 9). Checked after the IDs, so a card for a
      // university the tools never returned does not make it one.
      if (!checked.messageHasFacts && announcesLookup(checked.answer)) {
        if (withoutMessage) return noAnswer("format");
        if (checked.answer.university_ids.length) lookupWithCards = checked.answer;
        if (lookupReplies >= 2) return noAnswer("format");
        lookupReplies += 1;
        messages.push(...replyAgain(message.content, lookupReplies === 1 && !finalOnly ? LOOKUP_REMINDER : ANSWER_NOW_REMINDER));
        continue;
      }
      if (prose) {
        // Spec 6.5 wants the JSON format (cards, warnings, follow-ups), so a text answer is sent back once when there
        // is time. The checked text is kept and shown if that retry cannot run or fails. Text with prices is never kept.
        if (!checked.messageHasFacts) proseFallback = checked.answer;
        if (formatRetried || time.endsAt - Date.now() < ADVISOR.formatRetryMinMs) return noAnswer("format");
        formatRetried = true;
        messages.push(...replyAgain(message.content, FORMAT_REMINDER));
        continue;
      }
      if (!checked.messageHasFacts) return done(checked.answer);
      if (factsRetried) return cardsOnly(checked.answer);
      factsRetried = true;
      withoutMessage = checked.answer;
      messages.push(...replyAgain(message.content, FACTS_REMINDER));
    }
    return busy();
  } catch (error) {
    logError("advisor", error);
    // A timeout during the "no prices or dates" retry still leaves the checked cards to show (spec 6.5).
    return busy();
  } finally {
    time.done();
  }
}

// ---- Profile report (spec F8) ----

export type ReportResult = ({ ok: true; report: ProfileReport } & Usage) | ({ ok: false; reason: "not_configured" | "busy" | "format" } & Usage);

export async function writeProfileReport(
  input: {
    data: unknown;
    filled: ReadonlySet<string>;
    missing: readonly string[];
    englishMeetsAllPublished?: boolean;
    fallback: { summary: string; moneyNote: string; steps: readonly string[] };
  },
  client: AiClient | null = defaultClient(),
): Promise<ReportResult> {
  if (!client) return { ok: false, reason: "not_configured", tokens: 0, model: null };
  const time = deadline();
  const chain = chainFor(client, "report", modelChain(client.env.fastModel, client.env.fallbackModels), time);
  const usage = (): Usage => ({ tokens: chain.tokens(), model: chain.answeredBy() });
  const messages: ChatCompletionMessageParam[] = [
    { role: "system", content: REPORT_SYSTEM_PROMPT },
    { role: "user", content: reportUserMessage(input.data) },
  ];
  let formatRetried = false;
  // The checked report before the "no amounts or dates" retry. If the retry fails, it is shown with the unsafe
  // sentences replaced, rather than no report at all.
  let first: ProfileReport | null = null;
  // Unsafe sentences are replaced by code text; the checked points stay.
  const ready = (report: ProfileReport): ReportResult => ({ ok: true, report: withSafeSentences(report, input.fallback), ...usage() });

  try {
    for (;;) {
      const response = await chain.create(() => ({
        messages,
        response_format: { type: "json_schema", json_schema: { name: "profile_report", strict: true, schema: PROFILE_REPORT_JSON_SCHEMA } },
        max_completion_tokens: REPORT.maxCompletionTokens,
        reasoning_effort: "low",
        temperature: REPORT.temperature,
      }));
      const content = (response.choices as ChatCompletion["choices"] | undefined)?.[0]?.message?.content ?? null;
      const parsed = parseProfileReport(content);
      if (!parsed) {
        if (first) return ready(first);
        if (formatRetried) return { ok: false, reason: "format", ...usage() };
        formatRetried = true;
        messages.push(...replyAgain(content, REPORT_FORMAT_REMINDER));
        continue;
      }
      const checked = checkProfileReport(parsed, {
        filled: input.filled,
        missing: input.missing,
        fallbackSteps: input.fallback.steps,
        englishMeetsAllPublished: input.englishMeetsAllPublished,
      });
      if (checked.textHasFacts && !first) {
        first = checked.report;
        messages.push(...replyAgain(content, REPORT_FACTS_REMINDER));
        continue;
      }
      return ready(checked.report);
    }
  } catch (error) {
    logError("report", error);
    return first ? ready(first) : { ok: false, reason: "busy", ...usage() };
  } finally {
    time.done();
  }
}

// ---- Studio JSON jobs (spec 6.6, 6.9): Essay Scorer, Essay Coach, and Application Check "one story" ----

export async function runJsonJob<T>(
  job: JsonJob<T>,
  client: AiClient | null = defaultClient(),
): Promise<JsonJobResult<T>> {
  if (!client) return { ok: false, reason: "not_configured", tokens: 0, model: null };
  const time = deadline(job.signal, job.timeoutMs);
  const chain = chainFor(client, job.job, modelChain(job.model ?? client.env.advisorModel, client.env.fallbackModels), time);
  const usage = (): Usage => ({ tokens: chain.tokens(), model: chain.answeredBy() });

  try {
    const result = await jsonJobTurns(job, async (turns) => {
      const response = await chain.create(() => ({
        messages: turns.map((turn) => ({ role: turn.role, content: turn.content })),
        response_format: { type: "json_schema", json_schema: { name: job.schema.name, strict: true, schema: job.schema.schema } },
        max_completion_tokens: job.maxCompletionTokens,
        temperature: job.temperature,
      }));
      return (response.choices as ChatCompletion["choices"] | undefined)?.[0]?.message?.content ?? null;
    });
    if (!result.ok) {
      console.warn(`[ai:${job.job}] Reply failed validation after one retry.`);
      return { ok: false, reason: "format", ...usage() };
    }
    return { ok: true, value: result.value, ...usage() };
  } catch (error) {
    logError(job.job, error);
    return { ok: false, reason: "busy", ...usage() };
  } finally {
    time.done();
  }
}
