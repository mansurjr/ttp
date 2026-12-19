import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { checkRateLimit } from "./rate-limit";

describe("checkRateLimit", () => {
  it("allows attempts up to the limit and blocks with retryAfterSeconds after", () => {
    const ns = `test-basic-${Math.random()}`;
    const limit = { attempts: 2, windowMs: 10_000 };
    const t0 = 1_000_000;

    expect(checkRateLimit(ns, [{ key: "ip|1.2.3.4", limit }], t0)).toEqual({ allowed: true, retryAfterSeconds: 0 });
    expect(checkRateLimit(ns, [{ key: "ip|1.2.3.4", limit }], t0 + 1_000)).toEqual({ allowed: true, retryAfterSeconds: 0 });

    const blocked = checkRateLimit(ns, [{ key: "ip|1.2.3.4", limit }], t0 + 2_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(8);

    // Once the first attempt expires outside the window, a new attempt succeeds.
    expect(checkRateLimit(ns, [{ key: "ip|1.2.3.4", limit }], t0 + 10_001)).toEqual({ allowed: true, retryAfterSeconds: 0 });
  });

  it("isolates namespaces so flooding one does not affect another", () => {
    const limit = { attempts: 1, windowMs: 60_000 };
    const t0 = 2_000_000;
    const nsA = `test-iso-a-${Math.random()}`;
    const nsB = `test-iso-b-${Math.random()}`;

    expect(checkRateLimit(nsA, [{ key: "u|1", limit }], t0).allowed).toBe(true);
    expect(checkRateLimit(nsA, [{ key: "u|1", limit }], t0 + 10).allowed).toBe(false);
    expect(checkRateLimit(nsB, [{ key: "u|1", limit }], t0 + 10).allowed).toBe(true);
  });
});
