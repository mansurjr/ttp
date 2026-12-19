// The daily reminder run end to end, with a fake database and a fake SMTP account: no server, no mail.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SendResult } from "@/lib/email/send";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

// ---- A tiny fake of the Supabase query builder: every call chains, awaiting gives the table's answer ----

interface Write { table: string; rows: Record<string, unknown>[] }
const db = {
  preferences: [] as Record<string, unknown>[],
  users: {} as Record<string, Record<string, unknown> | undefined>,
  log: [] as Record<string, unknown>[],
  writes: [] as Write[],
};

function query(table: string) {
  let upserted: Record<string, unknown>[] | null = null;
  let single = false;
  let head = false;
  const answer = () => {
    if (upserted) {
      db.writes.push({ table, rows: upserted });
      return { data: null, error: null };
    }
    if (table === "email_preferences") return head ? { data: null, count: db.preferences.length, error: null } : { data: db.preferences, error: null };
    if (table === "profiles") return { data: single ? { id: "p1", first_name: "Aziza", entry_year: 2027, wanted_countries: [], avoided_countries: [] } : null, error: null };
    if (table === "email_log") return { data: db.log, error: null };
    return { data: [], error: null };
  };
  const q: Record<string, unknown> = {};
  for (const name of ["or", "order", "range", "eq", "neq", "not", "limit", "gte", "returns"]) q[name] = () => q;
  q.select = (_columns: string, options?: { head?: boolean }) => {
    head = options?.head === true;
    return q;
  };
  q.maybeSingle = () => {
    single = true;
    return q;
  };
  q.upsert = (rows: Record<string, unknown>[]) => {
    upserted = rows;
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

// One checked university in the student's Matches, closing on 4 January 2027.
vi.mock("@/services/catalog", () => ({
  loadRates: async () => ({ rates: { USD: 1 }, dates: {} }),
  loadCheckedRecords: async () => [{
    university: { id: "u1", slug: "mit", name: "MIT" },
    programs: [], requirements: [], costs: [], scholarships: [], parts: [], sources: {},
    deadlines: [{ id: "d1", university_id: "u1", entry_year: 2027, round: "regular", kind: "application", date: "2027-01-04", year_confirmed: true, time: null, timezone: null, source_id: null }],
  }],
}));
vi.mock("@/logic/evaluate", () => ({ evaluateUniversity: () => ({ list: "match" }) }));

const mail = { setup: { ok: false, reason: "off", problems: [] } as unknown, results: [] as SendResult[], sent: [] as Record<string, unknown>[] };
vi.mock("@/lib/email/send", () => ({
  emailSetup: () => mail.setup,
  sendEmail: async (email: Record<string, unknown>) => {
    mail.sent.push(email);
    return mail.results.shift() ?? { status: "sent", skipped: false, messageId: "<m1@ttprep.si>" };
  },
}));

// The sign-in server's answer to "must new emails be confirmed with a link?" (MAILER_AUTOCONFIRM off).
const auth = { signupsChecked: true };
vi.mock("@/lib/email/signup-check", () => ({ signupsConfirmEmail: async () => auth.signupsChecked }));

const { runReminders } = await import("./reminders");

// 08:00 in Tashkent, 30 days before the deadline.
const NOW = new Date("2026-12-05T03:00:00Z");
const SITE = "https://ttprep.si";
const TOKEN = "a".repeat(64);
const KEY = "reminder:user-a:mit:application:regular:2027-01-04:30";
// Opened the confirmation link we sent, so the address is proven (src/logic/email-trust.ts).
const CONFIRMED = { email: "aziza@example.com", confirmation_sent_at: "2026-11-30T23:58:00Z", email_confirmed_at: "2026-12-01T00:00:00Z", is_anonymous: false };
const SMTP_ON = { ok: true, config: { host: "smtp.example.com", port: 587, secure: false, auth: null, from: "x", replyTo: null, logoUrl: null } };

beforeEach(() => {
  db.preferences = [{ user_id: "user-a", reminders: true, digest: false, unsubscribe_token: TOKEN }];
  db.users = { "user-a": CONFIRMED };
  db.log = [];
  db.writes = [];
  mail.setup = { ok: false, reason: "off", problems: [] };
  mail.results = [];
  mail.sent = [];
  auth.signupsChecked = true;
});

describe("runReminders", () => {
  it("without SMTP_HOST logs the due reminder as skipped and sends nothing", async () => {
    expect(await runReminders({ now: NOW, siteUrl: SITE })).toEqual({ checked: 1, sent: 0, skipped: 1, failed: 0 });
    expect(mail.sent).toEqual([]);
    expect(db.writes).toEqual([{ table: "email_log", rows: [expect.objectContaining({ user_id: "user-a", kind: "deadline_reminder", key: KEY, status: "skipped", attempts: 0 })] }]);
  });

  it("claims the key, sends with both stop links, then logs it as sent", async () => {
    mail.setup = SMTP_ON;
    expect(await runReminders({ now: NOW, siteUrl: SITE })).toEqual({ checked: 1, sent: 1, skipped: 0, failed: 0 });
    expect(db.writes.map((w) => [w.rows[0].status, w.rows[0].error_code, w.rows[0].attempts])).toEqual([["failed", "in_progress", 0], ["sent", null, 1]]);
    expect(db.writes[1].rows[0].provider_message_id).toBe("<m1@ttprep.si>");
    const email = mail.sent[0];
    expect(email.to).toBe("aziza@example.com");
    expect(email.subject).toBe("MIT: deadline closes in 30 days");
    expect(email.oneClickUnsubscribeUrl).toBe(`${SITE}/unsubscribe/one-click?token=${TOKEN}`);
    expect(email.text).toContain(`${SITE}/unsubscribe?token=${TOKEN}`);
    expect(email.text).toContain("Hi Aziza,");
  });

  it("never sends a reminder that is already in the log", async () => {
    mail.setup = SMTP_ON;
    db.log = [{ key: KEY, status: "sent", attempts: 1, error_code: null }];
    expect(await runReminders({ now: NOW, siteUrl: SITE })).toEqual({ checked: 1, sent: 0, skipped: 0, failed: 0 });
    expect(mail.sent).toEqual([]);
  });

  it("sends nothing to demo accounts, unconfirmed emails, or emails confirmed without a link", async () => {
    mail.setup = SMTP_ON;
    const autoconfirmed = { ...CONFIRMED, confirmation_sent_at: undefined };
    for (const user of [{ ...CONFIRMED, is_anonymous: true }, { ...CONFIRMED, email_confirmed_at: null }, { ...CONFIRMED, email: null }, autoconfirmed, undefined]) {
      db.users = { "user-a": user };
      db.writes = [];
      expect(await runReminders({ now: NOW, siteUrl: SITE })).toEqual({ checked: 1, sent: 0, skipped: 0, failed: 0 });
      expect(db.writes).toEqual([]);
    }
    expect(mail.sent).toEqual([]);
  });

  it("stops the run after a broken login, without using up the student's tries", async () => {
    mail.setup = SMTP_ON;
    db.preferences.push({ user_id: "user-b", reminders: true, digest: false, unsubscribe_token: "b".repeat(64) });
    db.users["user-b"] = { ...CONFIRMED, email: "bob@example.com" };
    mail.results = [{ status: "failed", skipped: false, errorCode: "EAUTH", fatal: true }];
    expect(await runReminders({ now: NOW, siteUrl: SITE })).toEqual({ checked: 1, sent: 0, skipped: 0, failed: 1 });
    expect(mail.sent).toHaveLength(1);
    expect(db.writes[1].rows[0]).toMatchObject({ status: "failed", error_code: "EAUTH", attempts: 0 });
  });

  it("holds every email back while the sign-in server confirms new emails without a link", async () => {
    mail.setup = SMTP_ON;
    auth.signupsChecked = false;
    expect(await runReminders({ now: NOW, siteUrl: SITE })).toEqual({ checked: 1, sent: 0, skipped: 1, failed: 0 });
    expect(mail.sent).toEqual([]);
    expect(db.writes).toEqual([{ table: "email_log", rows: [expect.objectContaining({ key: KEY, status: "skipped", error_code: "autoconfirm_on", attempts: 0 })] }]);
  });

  it("a demo visitor who added an email and opened the email-change link gets mail", async () => {
    mail.setup = SMTP_ON;
    db.users = { "user-a": { ...CONFIRMED, confirmation_sent_at: undefined, email_change_sent_at: "2026-11-30T23:59:00Z" } };
    expect(await runReminders({ now: NOW, siteUrl: SITE })).toEqual({ checked: 1, sent: 1, skipped: 0, failed: 0 });
  });

  it("does nothing when nobody turned email on", async () => {
    db.preferences = [];
    expect(await runReminders({ now: NOW, siteUrl: SITE })).toEqual({ checked: 0, sent: 0, skipped: 0, failed: 0 });
  });
});
