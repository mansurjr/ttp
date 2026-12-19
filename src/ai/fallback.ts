// The model fallback chain. The configured model is tried first; when the provider cannot answer with it (no
// credit, rate limit, outage, timeout, model gone), the next model in AI_MODEL_FALLBACK is tried, so the advisor
// still answers (spec 6.6, 6.7). A request that is wrong in itself is not sent again to another model.
// Pure: no network, no SDK. service.ts turns a provider error into an AttemptFailure.

/** Why one model call failed. */
export type AttemptFailure =
  | { kind: "http"; status: number; message: string }
  /** This attempt took longer than its share of the time. */
  | { kind: "timeout" }
  /** The provider could not be reached, or the connection broke while the reply was coming (a cut-off body). */
  | { kind: "network" }
  /** HTTP 200, but no answer in it (no choices, or an error object in the body). */
  | { kind: "no_reply"; message: string }
  /** Our own deadline or the student left the page: stop, do not start another model. */
  | { kind: "aborted" };

/** "a, b,,c " → ["a", "b", "c"]. */
export function parseModelList(value: string | null | undefined): string[] {
  return (value ?? "").split(",").map((part) => part.trim()).filter(Boolean);
}

/** The configured model first, then the fallback models in order, each only once. */
export function modelChain(first: string, fallback: readonly string[]): string[] {
  const chain: string[] = [];
  for (const raw of [first, ...fallback]) {
    const model = raw.trim();
    if (model && !chain.includes(model)) chain.push(model);
  }
  return chain;
}

// The provider says this model (or every provider of it) cannot take the request. Another model can.
const MODEL_UNAVAILABLE =
  /not a valid model|no endpoints? found|no allowed providers|model[^.]{0,60}(not found|does not exist|not available|unavailable|deprecated|decommissioned)|is not enabled for|not supported (by|for|on) (this|the) model/i;

// 402 no credit, 408 provider timeout, 429 rate limit (free models: about 20 a minute), 5xx outage.
const RETRY_STATUS = new Set([402, 408, 429]);

/** true = try the next model. false = this error would be the same on every model, or the job is over. */
export function fallsBack(failure: AttemptFailure): boolean {
  switch (failure.kind) {
    case "timeout":
    case "network":
    case "no_reply":
      return true;
    case "aborted":
      return false;
    case "http":
      if (RETRY_STATUS.has(failure.status) || failure.status >= 500) return true;
      // 401 and 403: the key is wrong, and every model uses the same key.
      if (failure.status === 401 || failure.status === 403) return false;
      // Other 4xx: only when the provider names the model as the problem, never for our own bad request.
      return MODEL_UNAVAILABLE.test(failure.message);
  }
}

/**
 * How long a model that just failed is tried last in the next jobs, so each question does not wait for the same
 * error again. No credit (402) or no endpoint does not fix itself in seconds; a rate limit or an outage may.
 */
export const MODEL_COOL_DOWN = {
  noCreditMs: 3 * 60_000,
  busyMs: 30_000,
} as const;

/** 0 = no rest: a slow answer or a broken connection says nothing about the next question. */
export function coolDownMs(failure: AttemptFailure): number {
  if (failure.kind !== "http" || !fallsBack(failure)) return 0;
  if (failure.status === 402 || (failure.status < 500 && MODEL_UNAVAILABLE.test(failure.message))) return MODEL_COOL_DOWN.noCreditMs;
  return MODEL_COOL_DOWN.busyMs;
}

/**
 * The chain with resting models (rest ends after `now`) moved to the end, each group in its own order. Nothing is
 * dropped, so when every model rests, the chain is tried as configured.
 */
export function restedLast(chain: readonly string[], restingUntil: ReadonlyMap<string, number>, now: number): string[] {
  const resting = (model: string) => (restingUntil.get(model) ?? 0) > now;
  return [...chain.filter((m) => !resting(m)), ...chain.filter(resting)];
}

/** The index of the model to try after `index` failed, or null to stop. */
export function nextModel(chain: readonly string[], index: number, failure: AttemptFailure): number | null {
  if (!fallsBack(failure)) return null;
  return index + 1 < chain.length ? index + 1 : null;
}
