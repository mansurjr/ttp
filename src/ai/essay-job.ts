// The one kind of AI call the Studio checks need (spec 6.9): a system and a user message in, one JSON answer in a
// fixed format out, through the model fallback chain. Only src/ai/service.ts makes the call (spec 6.6: one service
// file); this file names the shape, so the essay check can be tested with a scripted runner.

export interface JsonJob<T> {
  /** Name for the server log, for example "essay-scorer". */
  job: string;
  /** The model from this job's own setting (spec 6.9: own model names), or null for the advisor model. */
  model: string | null;
  system: string;
  user: string;
  /** A strict JSON schema (spec 6.6 "strict Structured Outputs"). */
  schema: { name: string; schema: Record<string, unknown> };
  maxCompletionTokens: number;
  /** spec 6.9: the lowest randomness the provider allows. */
  temperature: number;
  /** Sent once, with the last reply, when `accept` refuses it (spec 6.5: "Try once more"). */
  reminder: string;
  /** Parses and checks a reply. null = refused (wrong format, a rewrite, a broken rule). */
  accept: (content: string | null) => T | null;
  signal?: AbortSignal;
}

export interface JobUsage {
  /** Tokens of every reply in the job, from every model. */
  tokens: number;
  /** The model that gave the last reply, or null when none answered. */
  model: string | null;
}

export type JsonJobResult<T> = ({ ok: true; value: T } & JobUsage) | ({ ok: false; reason: "not_configured" | "busy" | "format" } & JobUsage);

export type JsonJobRunner = <T>(job: JsonJob<T>) => Promise<JsonJobResult<T>>;
