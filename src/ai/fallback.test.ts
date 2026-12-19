// The model fallback chain (spec 6.6: the advisor must still answer when one provider fails). Pure: no network.
import { describe, expect, it } from "vitest";
import { coolDownMs, fallsBack, MODEL_COOL_DOWN, modelChain, nextModel, parseModelList, restedLast, type AttemptFailure } from "./fallback";

describe("parseModelList", () => {
  it("splits a comma-separated list and drops empty parts", () => {
    expect(parseModelList(" a/one:free, b/two ,,c/three ")).toEqual(["a/one:free", "b/two", "c/three"]);
  });

  it("gives an empty list when the variable is missing or blank", () => {
    expect(parseModelList(undefined)).toEqual([]);
    expect(parseModelList("")).toEqual([]);
    expect(parseModelList(" , ")).toEqual([]);
  });
});

describe("modelChain", () => {
  it("tries the configured model first, then the fallback models in their order", () => {
    expect(modelChain("paid/model", ["free/a", "free/b"])).toEqual(["paid/model", "free/a", "free/b"]);
  });

  it("does not try the same model twice", () => {
    expect(modelChain("free/a", ["free/b", "free/a", "free/b", "free/c"])).toEqual(["free/a", "free/b", "free/c"]);
  });

  it("trims names and skips empty ones", () => {
    expect(modelChain(" paid/model ", ["", "  ", " free/a"])).toEqual(["paid/model", "free/a"]);
  });

  it("is only the configured model when there is no fallback", () => {
    expect(modelChain("paid/model", [])).toEqual(["paid/model"]);
  });
});

describe("fallsBack", () => {
  const http = (status: number, message = ""): AttemptFailure => ({ kind: "http", status, message });

  it("moves on when the account is out of credit, rate-limited or the provider fails", () => {
    for (const status of [402, 408, 429, 500, 502, 503, 504, 529]) expect(fallsBack(http(status)), String(status)).toBe(true);
  });

  it("moves on after a timeout, a network error or an empty reply", () => {
    expect(fallsBack({ kind: "timeout" })).toBe(true);
    expect(fallsBack({ kind: "network" })).toBe(true);
    expect(fallsBack({ kind: "no_reply", message: "Provider returned error" })).toBe(true);
  });

  it("moves on when the model or its provider is not available", () => {
    expect(fallsBack(http(404, "No endpoints found for free/a."))).toBe(true);
    expect(fallsBack(http(400, "paid/x is not a valid model ID"))).toBe(true);
    expect(fallsBack(http(400, "No endpoints found that support tool use."))).toBe(true);
    expect(fallsBack(http(400, "Developer instruction is not enabled for models/gemma"))).toBe(true);
    expect(fallsBack(http(400, "The model `x` has been deprecated"))).toBe(true);
  });

  it("does not retry blindly when our own request is wrong", () => {
    expect(fallsBack(http(400, "messages: field required"))).toBe(false);
    expect(fallsBack(http(400, "Provider returned error"))).toBe(false);
    expect(fallsBack(http(413, "Request too large"))).toBe(false);
    expect(fallsBack(http(422, "Invalid schema for response_format"))).toBe(false);
  });

  it("stops when the key is wrong, because every model uses the same key", () => {
    expect(fallsBack(http(401, "No auth credentials found"))).toBe(false);
    expect(fallsBack(http(403, "Forbidden"))).toBe(false);
  });

  it("stops when the job was stopped: the time is up or the student left", () => {
    expect(fallsBack({ kind: "aborted" })).toBe(false);
  });
});

describe("nextModel", () => {
  const chain = ["paid/model", "free/a", "free/b"];

  it("gives the index of the next model when the error falls back", () => {
    expect(nextModel(chain, 0, { kind: "http", status: 402, message: "requires more credits" })).toBe(1);
    expect(nextModel(chain, 1, { kind: "timeout" })).toBe(2);
  });

  it("gives null after the last model", () => {
    expect(nextModel(chain, 2, { kind: "http", status: 429, message: "" })).toBeNull();
  });

  it("gives null when the error must not fall back", () => {
    expect(nextModel(chain, 0, { kind: "http", status: 400, message: "bad request" })).toBeNull();
    expect(nextModel(chain, 0, { kind: "aborted" })).toBeNull();
  });
});

describe("coolDownMs", () => {
  const http = (status: number, message = ""): AttemptFailure => ({ kind: "http", status, message });

  it("rests a model with no credit or no endpoint for minutes, and a rate-limited or failing one for seconds", () => {
    expect(coolDownMs(http(402, "requires more credits"))).toBe(MODEL_COOL_DOWN.noCreditMs);
    expect(coolDownMs(http(404, "No endpoints found for this model"))).toBe(MODEL_COOL_DOWN.noCreditMs);
    expect(coolDownMs(http(429, "rate limited"))).toBe(MODEL_COOL_DOWN.busyMs);
    expect(coolDownMs(http(503, "no provider"))).toBe(MODEL_COOL_DOWN.busyMs);
  });

  it("does not rest a model for a slow answer, a broken connection or our own bad request", () => {
    expect(coolDownMs({ kind: "timeout" })).toBe(0);
    expect(coolDownMs({ kind: "network" })).toBe(0);
    expect(coolDownMs({ kind: "no_reply", message: "empty reply" })).toBe(0);
    expect(coolDownMs({ kind: "aborted" })).toBe(0);
    expect(coolDownMs(http(400, "messages: invalid role"))).toBe(0);
    expect(coolDownMs(http(401, "No auth credentials found"))).toBe(0);
  });
});

describe("restedLast", () => {
  const chain = ["paid/model", "free/a", "free/b"];

  it("moves models that are resting to the end, in their order, and keeps the rest in order", () => {
    const resting = new Map([["paid/model", 2000], ["free/a", 1500]]);
    expect(restedLast(chain, resting, 1000)).toEqual(["free/b", "paid/model", "free/a"]);
  });

  it("brings a model back once its rest is over", () => {
    expect(restedLast(chain, new Map([["paid/model", 1000]]), 1000)).toEqual(chain);
  });

  it("keeps every model, so a resting one is still the last try", () => {
    const resting = new Map(chain.map((m) => [m, 5000] as const));
    expect(restedLast(chain, resting, 1000)).toEqual(chain);
  });

  it("does not change its input", () => {
    const input = [...chain];
    restedLast(input, new Map([["paid/model", 2000]]), 1000);
    expect(input).toEqual(chain);
  });
});
