// The cron route's guard: secret, one run at a time, and an answer with counts only (spec 7.4).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const runReminders = vi.fn();
vi.mock("@/services/reminders", () => ({ runReminders }));

const { POST } = await import("./route");

const SECRET = "test-secret-".padEnd(48, "x");
const call = (auth?: string) =>
  POST(new Request("http://localhost:3000/api/cron/reminders", { method: "POST", headers: auth ? { authorization: auth } : {} }));

describe("POST /api/cron/reminders", () => {
  const saved = { ...process.env };
  beforeEach(() => {
    Object.assign(process.env, { CRON_SECRET: SECRET, SUPABASE_SERVICE_ROLE_KEY: "k", NEXT_PUBLIC_SUPABASE_URL: "http://db", SITE_URL: "https://ttprep.si" });
    runReminders.mockReset();
    runReminders.mockResolvedValue({ checked: 2, sent: 1, skipped: 0, failed: 1 });
  });
  afterEach(() => {
    process.env = { ...saved };
  });

  it("is off without a long enough CRON_SECRET", async () => {
    process.env.CRON_SECRET = "short";
    const res = await call(`Bearer short`);
    expect(res.status).toBe(503);
    expect(runReminders).not.toHaveBeenCalled();
  });

  it("refuses a missing or wrong secret", async () => {
    for (const auth of [undefined, "Bearer wrong", `Basic ${SECRET}`, `Bearer ${SECRET}x`]) {
      const res = await call(auth);
      expect(res.status, String(auth)).toBe(401);
      expect(await res.json()).toEqual({ success: false, data: null, error: "Not allowed." });
    }
    expect(runReminders).not.toHaveBeenCalled();
  });

  it("runs with the right secret and answers with counts only", async () => {
    const res = await call(`Bearer ${SECRET}`);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ success: true, data: { checked: 2, sent: 1, skipped: 0, failed: 1 }, error: null });
    expect(runReminders).toHaveBeenCalledWith({ now: expect.any(Date), siteUrl: "https://ttprep.si" });
  });

  it("allows one run at a time", async () => {
    let finish: (v: unknown) => void = () => {};
    runReminders.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    const first = call(`Bearer ${SECRET}`);
    const second = await call(`Bearer ${SECRET}`);
    expect(second.status).toBe(409);
    finish({ checked: 0, sent: 0, skipped: 0, failed: 0 });
    expect((await first).status).toBe(200);
  });

  it("hides the error of a failed run", async () => {
    runReminders.mockRejectedValueOnce(new Error("relation email_log does not exist"));
    const res = await call(`Bearer ${SECRET}`);
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("email_log");
  });
});
