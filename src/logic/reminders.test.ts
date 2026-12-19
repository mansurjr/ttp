import { describe, expect, it } from "vitest";
import {
  DEFAULT_SCHEDULE, daysBetween, deadlineTiming, digestKey, emailKeys, isDone, isPermanentFailure, localDate,
  planEmails, runWindow, toReminderDeadline,
  reminderBand, reminderKey, zonedInstant,
  type EmailLogEntry, type ReminderDeadline, type ReminderInput, type ReminderUniversity,
} from "./reminders";

const USER = "00000000-0000-0000-0000-00000000000a";

/** 08:00 in Tashkent (UTC+5) on the given date: the time the daily job runs. */
const tashkent8am = (date: string) => new Date(`${date}T03:00:00Z`);

const deadline = (over: Partial<ReminderDeadline> = {}): ReminderDeadline => ({
  kind: "application", round: "regular", date: "2027-01-04", time: null, timezone: null, lastCycle: false, ...over,
});

const mit = (over: Partial<ReminderUniversity> = {}): ReminderUniversity => ({
  slug: "mit", name: "Massachusetts Institute of Technology", list: "match", deadlines: [deadline()], ...over,
});

const input = (over: Partial<ReminderInput> = {}): ReminderInput => ({
  userId: USER,
  // 5 December 2026, a Saturday: 30 days before 4 January 2027.
  now: tashkent8am("2026-12-05"),
  prefs: { reminders: true, digest: false },
  universities: [mit()],
  tasks: [],
  log: [],
  ...over,
});

const sent = (key: string, over: Partial<EmailLogEntry> = {}): EmailLogEntry => ({ key, status: "sent", attempts: 1, errorCode: null, ...over });

describe("localDate (Asia/Tashkent, UTC+5)", () => {
  it("turns to the next day at 19:00 UTC, which is midnight in Tashkent", () => {
    expect(localDate(new Date("2026-12-18T18:59:59Z"), "Asia/Tashkent")).toBe("2026-12-18");
    expect(localDate(new Date("2026-12-18T19:00:00Z"), "Asia/Tashkent")).toBe("2026-12-19");
  });

  it("counts whole days between two dates", () => {
    expect(daysBetween("2026-12-05", "2027-01-04")).toBe(30);
    expect(daysBetween("2027-01-04", "2027-01-04")).toBe(0);
    expect(daysBetween("2027-01-05", "2027-01-04")).toBe(-1);
  });
});

describe("zonedInstant", () => {
  it("reads a published time in its own time zone, with daylight saving", () => {
    // New York is UTC-5 in January and UTC-4 in July.
    expect(zonedInstant("2027-01-05", "23:59", "America/New_York")).toBe(Date.UTC(2027, 0, 6, 4, 59));
    expect(zonedInstant("2027-07-01", "12:00:00", "America/New_York")).toBe(Date.UTC(2027, 6, 1, 16, 0));
    expect(zonedInstant("2027-02-01", "17:00", "Asia/Dubai")).toBe(Date.UTC(2027, 1, 1, 13, 0));
  });

  it("gives null when the time or a real time zone is missing", () => {
    expect(zonedInstant("2027-01-05", null, "America/New_York")).toBeNull();
    expect(zonedInstant("2027-01-05", "23:59", null)).toBeNull();
    expect(zonedInstant("2027-01-05", "23:59", "Not/A_Zone")).toBeNull();
    expect(zonedInstant("2027-01-05", "25:99", "Asia/Dubai")).toBeNull();
  });
});

describe("deadlineTiming", () => {
  const tz = "Asia/Tashkent";

  it("a date without a time is open until the end of that day", () => {
    expect(deadlineTiming(deadline({ date: "2027-01-04" }), tashkent8am("2027-01-04"), tz)).toEqual({ open: true, daysLeft: 0, localClose: null });
    expect(deadlineTiming(deadline({ date: "2027-01-04" }), tashkent8am("2027-01-05"), tz).open).toBe(false);
  });

  it("23:59 in New York is 09:59 the next morning in Tashkent, but the days count to the published date", () => {
    const nyuad = deadline({ date: "2027-01-05", time: "23:59", timezone: "America/New_York" });
    expect(deadlineTiming(nyuad, tashkent8am("2027-01-04"), tz)).toEqual({ open: true, daysLeft: 1, localClose: { date: "2027-01-06", time: "09:59" } });
  });

  it("a time zone ahead of Tashkent makes the deadline earlier for the student", () => {
    // 00:30 on 5 January in Auckland (UTC+13) is 16:30 on 4 January in Tashkent.
    const nz = deadline({ date: "2027-01-05", time: "00:30", timezone: "Pacific/Auckland" });
    expect(deadlineTiming(nz, tashkent8am("2027-01-03"), tz)).toEqual({ open: true, daysLeft: 1, localClose: { date: "2027-01-04", time: "16:30" } });
  });

  it("closes at the published time, even on the same day", () => {
    const mbzuai = deadline({ date: "2027-02-01", time: "17:00", timezone: "Asia/Dubai" }); // 18:00 in Tashkent
    expect(deadlineTiming(mbzuai, new Date("2027-02-01T12:59:00Z"), tz).open).toBe(true);
    expect(deadlineTiming(mbzuai, new Date("2027-02-01T13:00:00Z"), tz).open).toBe(false);
  });
});

describe("reminderBand", () => {
  it("is the nearest reminder day at or after the days left", () => {
    const days = [30, 14, 7, 3, 1];
    const cases: [number, number | null][] = [[31, null], [30, 30], [29, 30], [15, 30], [14, 14], [8, 14], [7, 7], [4, 7], [3, 3], [2, 3], [1, 1], [0, 1], [-1, null]];
    for (const [daysLeft, band] of cases) expect(reminderBand(daysLeft, days), `${daysLeft} days left`).toBe(band);
  });
});

describe("isDone and isPermanentFailure", () => {
  it("a sent email is done; a skipped one is not, so it goes out once sending is set up", () => {
    expect(isDone(sent("k"), 3)).toBe(true);
    expect(isDone(sent("k", { status: "skipped", attempts: 0 }), 3)).toBe(false);
  });

  it("a failed email is tried again, unless the address was refused or it failed too often", () => {
    expect(isDone(sent("k", { status: "failed", errorCode: "ETIMEDOUT" }), 3)).toBe(false);
    expect(isDone(sent("k", { status: "failed", errorCode: "ETIMEDOUT", attempts: 3 }), 3)).toBe(true);
    expect(isDone(sent("k", { status: "failed", errorCode: "smtp_550" }), 3)).toBe(true);
    expect(isPermanentFailure("smtp_550")).toBe(true);
    expect(isPermanentFailure("smtp_503")).toBe(false); // wrong session state, not a refused message
    expect(isPermanentFailure("smtp_421")).toBe(false);
    expect(isPermanentFailure("EENVELOPE")).toBe(true);
    expect(isPermanentFailure(null)).toBe(false);
  });
});

describe("planEmails: deadline reminders", () => {
  it("sends a reminder 30, 14, 7, 3 and 1 days before an open deadline", () => {
    for (const days of [30, 14, 7, 3, 1]) {
      const now = new Date(Date.UTC(2027, 0, 4 - days, 3));
      const plan = planEmails(input({ now }));
      expect(plan.emails, `${days} days before`).toHaveLength(1);
      const email = plan.emails[0];
      expect(email.kind).toBe("deadline_reminder");
      expect(email.reminders).toHaveLength(1);
      expect(email.reminders[0]).toMatchObject({ daysBefore: days, daysLeft: days, slug: "mit" });
      expect(email.reminders[0].key).toBe(reminderKey(USER, "mit", deadline(), days));
    }
  });

  it("sends nothing 31 days before, or after the deadline", () => {
    expect(planEmails(input({ now: tashkent8am("2026-12-04") })).emails).toEqual([]);
    expect(planEmails(input({ now: tashkent8am("2027-01-05") })).emails).toEqual([]);
  });

  it("never sends the same reminder twice", () => {
    const key = reminderKey(USER, "mit", deadline(), 30);
    expect(planEmails(input({ log: [sent(key)] })).emails).toEqual([]);
    // The next day is still in the 30-day band: nothing new.
    expect(planEmails(input({ now: tashkent8am("2026-12-06"), log: [sent(key)] })).emails).toEqual([]);
  });

  it("one duplicated deadline row gives one reminder", () => {
    const plan = planEmails(input({ universities: [mit({ deadlines: [deadline(), deadline()] })] }));
    expect(plan.emails[0].reminders).toHaveLength(1);
  });

  it("a missed day is caught up once, with the real days left", () => {
    // The job did not run 14 days before. 13 days before, the 14-day reminder goes out.
    const plan = planEmails(input({ now: tashkent8am("2026-12-22") }));
    expect(plan.emails[0].reminders[0]).toMatchObject({ daysBefore: 14, daysLeft: 13 });
    const done = reminderKey(USER, "mit", deadline(), 14);
    expect(planEmails(input({ now: tashkent8am("2026-12-22"), log: [sent(done)] })).emails).toEqual([]);
  });

  it("a reminder skipped while email was off goes out once email works", () => {
    const key = reminderKey(USER, "mit", deadline(), 30);
    const plan = planEmails(input({ log: [sent(key, { status: "skipped", attempts: 0 })] }));
    expect(plan.emails[0].reminders[0].key).toBe(key);
  });

  it("never sends a reminder for a last-cycle date", () => {
    const plan = planEmails(input({ universities: [mit({ deadlines: [deadline({ lastCycle: true })] })] }));
    expect(plan.emails).toEqual([]);
  });

  it("covers Matches, Not Yet and Also worth a look, but not Not a Fit", () => {
    for (const list of ["match", "not_yet", "not_chosen"]) {
      expect(planEmails(input({ universities: [mit({ list })] })).emails, list).toHaveLength(1);
    }
    expect(planEmails(input({ universities: [mit({ list: "not_fit" })] })).emails).toEqual([]);
  });

  it("covers application and aid deadlines, not the date applications open", () => {
    expect(planEmails(input({ universities: [mit({ deadlines: [deadline({ kind: "aid" })] })] })).emails).toHaveLength(1);
    expect(planEmails(input({ universities: [mit({ deadlines: [deadline({ kind: "opens" })] })] })).emails).toEqual([]);
  });

  it("sends nothing when reminders are off", () => {
    expect(planEmails(input({ prefs: { reminders: false, digest: false } })).emails).toEqual([]);
  });

  it("puts all due deadlines in one email, nearest first", () => {
    const hkust = mit({ slug: "hkust", name: "HKUST", deadlines: [deadline({ date: "2026-12-12", round: "priority" })] });
    const plan = planEmails(input({ universities: [mit(), hkust] }));
    expect(plan.emails).toHaveLength(1);
    expect(plan.emails[0].reminders.map((r) => [r.slug, r.daysBefore])).toEqual([["hkust", 7], ["mit", 30]]);
  });

  it("uses Tashkent's date: 00:30 in Tashkent is already the next day", () => {
    // 19:30 UTC on 4 December = 00:30 on 5 December in Tashkent: 30 days left.
    const plan = planEmails(input({ now: new Date("2026-12-04T19:30:00Z") }));
    expect(plan.today).toBe("2026-12-05");
    expect(plan.emails[0].reminders[0].daysBefore).toBe(30);
  });

  it("gives the Tashkent time when the published time is in another zone", () => {
    const nyuad = mit({ slug: "nyuad", deadlines: [deadline({ date: "2027-01-05", time: "23:59", timezone: "America/New_York" })] });
    const plan = planEmails(input({ now: tashkent8am("2027-01-04"), universities: [nyuad] }));
    expect(plan.emails[0].reminders[0]).toMatchObject({ daysLeft: 1, daysBefore: 1, localClose: { date: "2027-01-06", time: "09:59" } });
  });

  it("does not change its input", () => {
    const frozen = input();
    Object.freeze(frozen.universities[0].deadlines);
    Object.freeze(frozen.universities);
    expect(() => planEmails(frozen)).not.toThrow();
  });
});

describe("planEmails: weekly digest", () => {
  // 21 December 2026 is a Monday (DIGEST.weekday = 1).
  const monday = tashkent8am("2026-12-21");
  const digestOn = { reminders: false, digest: true };

  it("goes out on the chosen weekday only", () => {
    expect(DEFAULT_SCHEDULE.digestWeekday).toBe(1);
    const plan = planEmails(input({ now: monday, prefs: digestOn }));
    expect(plan.emails).toHaveLength(1);
    expect(plan.emails[0].kind).toBe("weekly_digest");
    expect(planEmails(input({ now: tashkent8am("2026-12-22"), prefs: digestOn })).emails).toEqual([]);
  });

  it("goes out once a week", () => {
    expect(planEmails(input({ now: monday, prefs: digestOn, log: [sent(digestKey(USER, "2026-12-21"))] })).emails).toEqual([]);
  });

  it("lists deadlines in the next 60 days and keeps the last-cycle label", () => {
    const nyuad = mit({ slug: "nyuad", list: "not_chosen", deadlines: [deadline({ date: "2027-01-05", lastCycle: true })] });
    const far = mit({ slug: "far", deadlines: [deadline({ date: "2027-03-01" })] });
    const plan = planEmails(input({ now: monday, prefs: digestOn, universities: [mit(), nyuad, far] }));
    const email = plan.emails[0];
    if (email.kind !== "weekly_digest") throw new Error("expected a digest");
    expect(email.digest.deadlines.map((d) => [d.slug, d.daysLeft, d.deadline.lastCycle])).toEqual([["mit", 14, false], ["nyuad", 15, true]]);
    expect(email.digest.counts).toEqual({ match: 2, not_yet: 0, not_chosen: 1 });
  });

  it("lists unfinished tasks due this week, late ones first", () => {
    const tasks = [
      { title: "Ask for recommendation letters", dueDate: "2026-12-20", done: false },
      { title: "Finish essay draft", dueDate: "2026-12-27", done: false },
      { title: "Book the SAT", dueDate: "2026-12-29", done: false },
      { title: "Already done", dueDate: "2026-12-22", done: true },
      { title: "No date", dueDate: null, done: false },
    ];
    const plan = planEmails(input({ now: monday, prefs: digestOn, universities: [], tasks }));
    const email = plan.emails[0];
    if (email.kind !== "weekly_digest") throw new Error("expected a digest");
    expect(email.digest.tasks.map((x) => [x.title, x.daysLeft])).toEqual([["Ask for recommendation letters", -1], ["Finish essay draft", 6]]);
  });

  it("sends no digest when there is nothing to say", () => {
    expect(planEmails(input({ now: monday, prefs: digestOn, universities: [] })).emails).toEqual([]);
  });

  it("joins the reminders due on digest day into the digest, so the student gets one email", () => {
    const plan = planEmails(input({ now: monday, prefs: { reminders: true, digest: true } }));
    expect(plan.emails).toHaveLength(1);
    const email = plan.emails[0];
    if (email.kind !== "weekly_digest") throw new Error("expected a digest");
    expect(email.reminders.map((r) => r.daysBefore)).toEqual([14]);
    expect(email.digest.key).toBe(digestKey(USER, "2026-12-21"));
    // Both the digest and the reminder are logged, so neither goes out again.
    expect(emailKeys(email)).toEqual([digestKey(USER, "2026-12-21"), reminderKey(USER, "mit", deadline(), 14)]);
  });
});

describe("runWindow", () => {
  it("reads everyone when they fit in one run", () => {
    expect(runWindow(0, 1000, 5)).toEqual([]);
    expect(runWindow(1, 1000, 5)).toEqual([{ from: 0, to: 0 }]);
    expect(runWindow(1000, 1000, 5)).toEqual([{ from: 0, to: 999 }]);
  });

  it("starts at a different place each day, so the students after the first 1000 are not left out", () => {
    expect(runWindow(2500, 1000, 0)).toEqual([{ from: 0, to: 999 }]);
    expect(runWindow(2500, 1000, 1)).toEqual([{ from: 1000, to: 1999 }]);
    // Wraps around the end of the list.
    expect(runWindow(2500, 1000, 2)).toEqual([{ from: 2000, to: 2499 }, { from: 0, to: 499 }]);
    expect(runWindow(2500, 1000, 3)).toEqual([{ from: 500, to: 1499 }]);
  });

  it("every student is read within ceil(total / cap) days", () => {
    const total = 2345;
    const cap = 1000;
    const seen = new Set<number>();
    for (let day = 0; day < Math.ceil(total / cap); day += 1) {
      for (const { from, to } of runWindow(total, cap, day)) for (let i = from; i <= to; i += 1) seen.add(i);
    }
    expect(seen.size).toBe(total);
  });
});

describe("toReminderDeadline", () => {
  const row = { kind: "application", round: "regular", date: "2027-01-04", time: "23:59:00", timezone: "America/New_York", year_confirmed: true, source_id: "s1" };

  it("keeps the published facts", () => {
    expect(toReminderDeadline(row, { s1: { status: "verified" } })).toEqual({
      kind: "application", round: "regular", date: "2027-01-04", time: "23:59:00", timezone: "America/New_York", lastCycle: false,
    });
  });

  it("marks a last-cycle source or an unconfirmed year as last cycle", () => {
    expect(toReminderDeadline(row, { s1: { status: "last_cycle" } }).lastCycle).toBe(true);
    expect(toReminderDeadline({ ...row, year_confirmed: false }, { s1: { status: "verified" } }).lastCycle).toBe(true);
    expect(toReminderDeadline({ ...row, source_id: null }, {}).lastCycle).toBe(false);
  });
});

describe("isDone: an interrupted send", () => {
  it("counts as done, because the email may have gone out (never twice)", () => {
    expect(isDone({ key: "k", status: "failed", attempts: 1, errorCode: "in_progress" }, 3)).toBe(true);
  });
});
