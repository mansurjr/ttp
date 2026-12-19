// The welcome email end to end, with a fake database and a fake SMTP account: no server, no mail.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SendResult } from "@/lib/email/send";

vi.mock("server-only", () => ({}));

// after() runs the callback later; here it is kept so a test can run it.
const queued: (() => Promise<void>)[] = [];
vi.mock("next/server", () => ({ after: (task: () => Promise<void>) => queued.push(task) }));

// ---- A tiny fake of the Supabase query builder: every call chains, awaiting gives the table's answer ----

const db = {
  users: {} as Record<string, Record<string, unknown> | undefined>,
  /** email_log rows by key. */
  log: new Map<string, Record<string, unknown>>(),
  profileName: null as string | null,
  /** Error code for the claim, e.g. a refused kind before migration 0010. */
  claimError: null as string | null,
  /** Runs once, just before the next email_log write: another sign-in changing the row in between. */
  beforeWrite: null as (() => void) | null,
  calls: 0,
};

function query(table: string) {
  db.calls += 1;
  let mode: "read" | "claim" | "update" = "read";
  let row: Record<string, unknown> = {};
  const where: Record<string, unknown> = {};
  const answer = () => {
    if (table === "profiles") return { data: { first_name: db.profileName }, error: null };
    if (mode !== "read" && db.beforeWrite) {
      const change = db.beforeWrite;
      db.beforeWrite = null;
      change();
    }
    if (mode === "claim") {
      if (db.claimError) return { data: null, error: { code: db.claimError } };
      // ON CONFLICT DO NOTHING: a key already in the log gives no row back.
      if (db.log.has(String(row.key))) return { data: [], error: null };
      db.log.set(String(row.key), { ...row });
      return { data: [{ key: row.key }], error: null };
    }
    const key = String(where.key);
    const current = db.log.get(key);
    if (mode === "update") {
      // Like the database's WHERE: only a row that still holds every filtered value changes.
      if (!current || !Object.entries(where).every(([column, value]) => (current[column] ?? null) === value)) return { data: [], error: null };
      db.log.set(key, { ...current, ...row });
      return { data: [{ key }], error: null };
    }
    return { data: current ? { ...current } : null, error: null };
  };
  const q: Record<string, unknown> = {};
  q.select = () => q;
  q.maybeSingle = () => q;
  q.eq = (column: string, value: unknown) => {
    where[column] = value;
    return q;
  };
  q.is = (column: string, value: unknown) => {
    where[column] = value;
    return q;
  };
  q.upsert = (values: Record<string, unknown>, options: { onConflict?: string; ignoreDuplicates?: boolean }) => {
    expect(options).toEqual({ onConflict: "key", ignoreDuplicates: true });
    mode = "claim";
    row = values;
    return q;
  };
  q.update = (values: Record<string, unknown>) => {
    mode = "update";
    row = values;
    return q;
  };
  q.then = (resolve: (v: unknown) => unknown) => Promise.resolve(answer()).then(resolve);
  return q;
}

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: query,
    auth: { admin: { getUserById: async (id: string) => ({ data: { user: db.users[id] ? { id, user_metadata: {}, ...db.users[id] } : null }, error: null }) } },
  }),
}));

const mail = { setup: { ok: false, reason: "off", problems: [] } as unknown, results: [] as SendResult[], sent: [] as Record<string, unknown>[] };
vi.mock("@/lib/email/send", () => ({
  emailSetup: () => mail.setup,
  sendEmail: async (email: Record<string, unknown>) => {
    mail.sent.push(email);
    return mail.results.shift() ?? { status: "sent", skipped: false, messageId: "<w1@ttprep.si>" };
  },
}));

// The sign-in server's answer to "must new emails be confirmed with a link?" (MAILER_AUTOCONFIRM off).
const auth = { signupsChecked: true };
vi.mock("@/lib/email/signup-check", () => ({ signupsConfirmEmail: async () => auth.signupsChecked }));

const { sendWelcomeEmail, welcomeAfterResponse, welcomeMayBeOwed } = await import("./welcome");

const NOW = new Date("2026-12-20T10:10:00Z");
const SITE = "https://ttprep.si";
const KEY = "welcome:user-a";
// Signed up with a password and opened the confirmation link we sent, 5 minutes ago.
const CONFIRMED = {
  email: "aziza@example.com",
  confirmation_sent_at: "2026-12-20T10:00:00Z",
  email_confirmed_at: "2026-12-20T10:05:00Z",
  is_anonymous: false,
  user_metadata: { first_name: "Aziza" },
};
// First Google sign-in: Google checked the address.
const GOOGLE = {
  email: "timur@example.com",
  email_confirmed_at: "2026-12-20T10:09:00Z",
  is_anonymous: false,
  user_metadata: { full_name: "Timur Karimov", given_name: "Timur" },
  identities: [{ provider: "google", identity_data: { email: "timur@example.com", email_verified: true } }],
};
const SMTP_ON = { ok: true, config: { host: "smtp.example.com", port: 587, secure: false, auth: null, from: "x", replyTo: null, logoUrl: null } };

const send = () => sendWelcomeEmail({ userId: "user-a", siteUrl: SITE, now: NOW });

beforeEach(() => {
  vi.restoreAllMocks();
  db.users = { "user-a": CONFIRMED };
  db.log = new Map();
  db.profileName = null;
  db.claimError = null;
  db.beforeWrite = null;
  db.calls = 0;
  mail.setup = SMTP_ON;
  mail.results = [];
  mail.sent = [];
  auth.signupsChecked = true;
  queued.length = 0;
});

describe("sendWelcomeEmail", () => {
  it("without SMTP_HOST does nothing at all: no database, no log row, no mail", async () => {
    mail.setup = { ok: false, reason: "off", problems: [] };
    expect(await send()).toBe("off");
    expect(db.calls).toBe(0);
    expect(mail.sent).toEqual([]);
  });

  it("claims the key, sends one welcome to the plan, then logs it as sent", async () => {
    expect(await send()).toBe("sent");
    expect(mail.sent).toHaveLength(1);
    const email = mail.sent[0];
    expect(email.to).toBe("aziza@example.com");
    expect(email.subject).toBe("Welcome to TopTierPrep AI");
    expect(email.text).toContain("Hi Aziza,");
    expect(email.text).toContain(`${SITE}/dashboard`);
    expect(email.oneClickUnsubscribeUrl).toBeUndefined();
    expect(db.log.get(KEY)).toEqual(expect.objectContaining({ user_id: "user-a", kind: "welcome", key: KEY, status: "sent", attempts: 1, provider_message_id: "<w1@ttprep.si>", error_code: null }));
  });

  it("sends the welcome on the first Google sign-in, with Google's first name", async () => {
    db.users = { "user-a": GOOGLE };
    expect(await send()).toBe("sent");
    expect(mail.sent[0].to).toBe("timur@example.com");
    expect(mail.sent[0].text).toContain("Hi Timur,");
  });

  it("uses the plan's first name first", async () => {
    db.profileName = "Aziza B.";
    await send();
    expect(mail.sent[0].text).toContain("Hi Aziza B.,");
  });

  it("is sent once: a second sign-in, or a second tab, gets nothing", async () => {
    expect(await send()).toBe("sent");
    expect(await send()).toBe("already_logged");
    expect(mail.sent).toHaveLength(1);
  });

  it("never sends when the key is already claimed, even if it failed before", async () => {
    db.log.set(KEY, { key: KEY, status: "failed", attempts: 0, error_code: "in_progress" });
    expect(await send()).toBe("already_logged");
    expect(mail.sent).toEqual([]);
  });

  it("guests get nothing, and nothing is logged for them", async () => {
    for (const guest of [{ ...CONFIRMED, is_anonymous: true }, { is_anonymous: true, email: null }, { is_anonymous: true }]) {
      db.users = { "user-a": guest };
      const outcome = await send();
      expect(["cannot_receive", "no_user"]).toContain(outcome);
    }
    expect(mail.sent).toEqual([]);
    expect(db.log.size).toBe(0);
  });

  it("an address confirmed without a link, or an older account, gets nothing", async () => {
    db.users = { "user-a": { ...CONFIRMED, confirmation_sent_at: null } };
    expect(await send()).toBe("cannot_receive");
    db.users = { "user-a": { ...GOOGLE, email_confirmed_at: "2026-10-01T08:00:00Z" } };
    expect(await send()).toBe("not_new");
    db.users = {};
    expect(await send()).toBe("no_user");
    expect(mail.sent).toEqual([]);
    expect(db.log.size).toBe(0);
  });

  it("holds the welcome while the sign-in server confirms emails without a link", async () => {
    auth.signupsChecked = false;
    expect(await send()).toBe("held");
    expect(mail.sent).toEqual([]);
    expect(db.log.size).toBe(0);
  });

  it("sends nothing when the log refuses the claim (migration 0010 not applied yet)", async () => {
    db.claimError = "23514";
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await send()).toBe("failed");
    expect(mail.sent).toEqual([]);
  });

  it("logs a permanent refusal with its code and does not try again", async () => {
    mail.results = [{ status: "failed", skipped: false, errorCode: "smtp_550", fatal: false }];
    expect(await send()).toBe("failed");
    expect(db.log.get(KEY)).toEqual(expect.objectContaining({ status: "failed", attempts: 1, error_code: "smtp_550" }));
    expect(await send()).toBe("already_logged");
    expect(mail.sent).toHaveLength(1);
  });

  it("tries a failure that may pass again on a later sign-in, and counts the attempts", async () => {
    mail.results = [{ status: "failed", skipped: false, errorCode: "ETIMEDOUT", fatal: true }];
    expect(await send()).toBe("failed");
    expect(db.log.get(KEY)).toEqual(expect.objectContaining({ status: "failed", attempts: 1, error_code: "ETIMEDOUT" }));
    expect(await send()).toBe("sent");
    expect(db.log.get(KEY)).toEqual(expect.objectContaining({ status: "sent", attempts: 2, error_code: null, provider_message_id: "<w1@ttprep.si>" }));
    expect(await send()).toBe("already_logged");
    expect(mail.sent).toHaveLength(2);
  });

  it("gives up after 3 failed tries", async () => {
    const timeout: SendResult = { status: "failed", skipped: false, errorCode: "ETIMEDOUT", fatal: true };
    mail.results = [timeout, timeout, timeout];
    for (let i = 0; i < 3; i += 1) expect(await send()).toBe("failed");
    expect(db.log.get(KEY)).toEqual(expect.objectContaining({ status: "failed", attempts: 3 }));
    expect(await send()).toBe("already_logged");
    expect(mail.sent).toHaveLength(3);
  });

  it("does not try again when another sign-in took the failed row after it was read", async () => {
    db.log.set(KEY, { key: KEY, status: "failed", attempts: 1, error_code: "ETIMEDOUT" });
    db.beforeWrite = () => db.log.set(KEY, { key: KEY, status: "failed", attempts: 1, error_code: "in_progress" });
    expect(await send()).toBe("already_logged");
    expect(mail.sent).toEqual([]);
    expect(db.log.get(KEY)).toEqual(expect.objectContaining({ error_code: "in_progress" }));
  });

  it("two sign-ins at once after a failure still send one email", async () => {
    db.log.set(KEY, { key: KEY, status: "failed", attempts: 1, error_code: "ETIMEDOUT" });
    const outcomes = await Promise.all([send(), send()]);
    expect(outcomes.sort()).toEqual(["already_logged", "sent"]);
    expect(mail.sent).toHaveLength(1);
  });
});

describe("welcomeMayBeOwed", () => {
  it("is true only with SMTP on, for a real account proven in the last day", () => {
    expect(welcomeMayBeOwed(CONFIRMED, NOW)).toBe(true);
    expect(welcomeMayBeOwed(GOOGLE, NOW)).toBe(true);
    expect(welcomeMayBeOwed({ ...CONFIRMED, email_confirmed_at: "2026-10-01T08:00:00Z" }, NOW)).toBe(false);
    expect(welcomeMayBeOwed({ ...CONFIRMED, is_anonymous: true }, NOW)).toBe(false);
    expect(welcomeMayBeOwed({ ...CONFIRMED, confirmation_sent_at: null }, NOW)).toBe(false);
    mail.setup = { ok: false, reason: "off", problems: [] };
    expect(welcomeMayBeOwed(CONFIRMED, NOW)).toBe(false);
    expect(db.calls).toBe(0);
  });
});

describe("welcomeAfterResponse", () => {
  it("queues the welcome after the response, and it is sent then", async () => {
    welcomeAfterResponse("user-a", SITE);
    expect(mail.sent).toEqual([]);
    expect(queued).toHaveLength(1);
    await queued[0]();
    expect(mail.sent).toHaveLength(1);
  });

  it("queues nothing without SMTP, a site address or a user", () => {
    welcomeAfterResponse(null, SITE);
    welcomeAfterResponse("user-a", null);
    mail.setup = { ok: false, reason: "off", problems: [] };
    welcomeAfterResponse("user-a", SITE);
    expect(queued).toEqual([]);
    expect(db.calls).toBe(0);
  });
});
