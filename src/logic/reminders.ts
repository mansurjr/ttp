// Which reminder emails are due today (spec 10.2 "email reminders", F22 deadlines). Pure code: data in, result out.
// The service loads the student's lists, deadlines, tasks and the email log; this file decides, nothing else.
import { DIGEST, EMAIL_SEND, EMAIL_TIME_ZONE, REMINDER_DAYS_BEFORE, REMINDER_DEADLINE_KINDS, REMINDER_LISTS } from "@/config/email";

export type ReminderList = (typeof REMINDER_LISTS)[number];

export interface ReminderDeadline {
  kind: string;
  round: string;
  /** The published date, YYYY-MM-DD. */
  date: string;
  /** Only when officially published (spec 4.5), "23:59" or "23:59:00". */
  time: string | null;
  timezone: string | null;
  /** A last-cycle date, or a year we could not confirm: never counted down as this year's date (spec F4). */
  lastCycle: boolean;
}

export interface ReminderUniversity {
  slug: string;
  name: string;
  /** The list from src/logic/evaluate.ts: match, not_yet, not_fit or not_chosen. */
  list: string;
  deadlines: readonly ReminderDeadline[];
}

export interface ReminderTask {
  title: string;
  dueDate: string | null;
  done: boolean;
}

export interface EmailLogEntry {
  key: string;
  status: "sent" | "skipped" | "failed";
  /** Real send attempts. A skip (email not set up) does not count. */
  attempts: number;
  errorCode: string | null;
}

export interface ReminderInput {
  userId: string;
  now: Date;
  prefs: { reminders: boolean; digest: boolean };
  universities: readonly ReminderUniversity[];
  tasks: readonly ReminderTask[];
  log: readonly EmailLogEntry[];
}

export interface ScheduleSettings {
  timeZone: string;
  daysBefore: readonly number[];
  lists: readonly string[];
  kinds: readonly string[];
  digestWeekday: number;
  digestDeadlineDays: number;
  digestTaskDays: number;
  maxDigestDeadlines: number;
  maxDigestTasks: number;
  maxAttempts: number;
}

export const DEFAULT_SCHEDULE: ScheduleSettings = {
  timeZone: EMAIL_TIME_ZONE,
  daysBefore: REMINDER_DAYS_BEFORE,
  lists: REMINDER_LISTS,
  kinds: REMINDER_DEADLINE_KINDS,
  digestWeekday: DIGEST.weekday,
  digestDeadlineDays: DIGEST.deadlineDays,
  digestTaskDays: DIGEST.taskDays,
  maxDigestDeadlines: DIGEST.maxDeadlines,
  maxDigestTasks: DIGEST.maxTasks,
  maxAttempts: EMAIL_SEND.maxAttempts,
};

export interface Timing {
  open: boolean;
  /** Whole days from today (in the student's time zone) to the deadline. 0 = closes today. */
  daysLeft: number;
  /** When the deadline has a published time: the same moment in the student's time zone. */
  localClose: { date: string; time: string } | null;
}

export interface UpcomingDeadline {
  slug: string;
  name: string;
  list: ReminderList;
  deadline: ReminderDeadline;
  daysLeft: number;
  localClose: Timing["localClose"];
}

export interface DueReminder extends UpcomingDeadline {
  /** Idempotency key in email_log: one per student, deadline and reminder day. */
  key: string;
  /** The reminder day this belongs to (30, 14, 7, 3 or 1). */
  daysBefore: number;
}

export interface DigestTask {
  title: string;
  dueDate: string;
  /** Negative = late. */
  daysLeft: number;
}

export interface DigestPlan {
  key: string;
  deadlines: UpcomingDeadline[];
  tasks: DigestTask[];
  counts: Record<ReminderList, number>;
}

export type PlannedEmail =
  | { kind: "deadline_reminder"; reminders: DueReminder[] }
  /** On digest day, the due reminders ride along, so the student gets one email, not two. */
  | { kind: "weekly_digest"; digest: DigestPlan; reminders: DueReminder[] };

// ---- Dates and time zones ----

const DAY_MS = 86_400_000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

function parts(epochMs: number, timeZone: string): Record<string, number> {
  const out: Record<string, number> = {};
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  for (const p of format.formatToParts(new Date(epochMs))) if (p.type !== "literal") out[p.type] = Number(p.value);
  return out;
}

const pad = (n: number) => String(n).padStart(2, "0");

function validTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** The calendar date (YYYY-MM-DD) of a moment in a time zone. */
export function localDate(now: Date, timeZone: string): string {
  const p = parts(now.getTime(), timeZone);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

function localDateTime(epochMs: number, timeZone: string): { date: string; time: string } {
  const p = parts(epochMs, timeZone);
  return { date: `${p.year}-${pad(p.month)}-${pad(p.day)}`, time: `${pad(p.hour)}:${pad(p.minute)}` };
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/** 0 = Sunday, 1 = Monday. */
function weekday(isoDate: string): number {
  return new Date(`${isoDate}T00:00:00Z`).getUTCDay();
}

/** How far a time zone is ahead of UTC at a moment, in ms. */
function zoneOffset(epochMs: number, timeZone: string): number {
  const p = parts(epochMs, timeZone);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(epochMs / 1000) * 1000;
}

/**
 * The moment a published date and time happen in their own time zone, as epoch ms.
 * null = no published time, or a zone we cannot read ("ET"): then only the date counts.
 */
export function zonedInstant(date: string, time: string | null, timeZone: string | null): number | null {
  const d = ISO_DATE.exec(date);
  const t = time ? TIME.exec(time) : null;
  if (!d || !t || !timeZone || !validTimeZone(timeZone)) return null;
  const wall = Date.UTC(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t[1]), Number(t[2]), Number(t[3] ?? 0));
  // Two passes, because the offset can change between the guess and the answer (daylight saving).
  const first = wall - zoneOffset(wall, timeZone);
  return wall - zoneOffset(first, timeZone);
}

/**
 * Is the deadline still open, and how many days are left for a student in `timeZone`.
 * With a published time, the days count to the earlier of the published date and the student's local date,
 * so a reminder is never late (23:59 in New York is already the next morning in Tashkent).
 */
export function deadlineTiming(deadline: ReminderDeadline, now: Date, timeZone: string): Timing {
  const today = localDate(now, timeZone);
  const instant = zonedInstant(deadline.date, deadline.time, deadline.timezone);
  if (instant == null) {
    return { open: today <= deadline.date, daysLeft: daysBetween(today, deadline.date), localClose: null };
  }
  const localClose = localDateTime(instant, timeZone);
  const effective = localClose.date < deadline.date ? localClose.date : deadline.date;
  return { open: now.getTime() < instant, daysLeft: daysBetween(today, effective), localClose };
}

// ---- Reminder days and the email log ----

/**
 * The reminder day a deadline is in: the nearest one at or after the days left. A missed run is caught up
 * once (13 days left still gets the 14-day reminder), and never more than one reminder per day.
 */
export function reminderBand(daysLeft: number, daysBefore: readonly number[]): number | null {
  if (daysLeft < 0) return null;
  const bands = daysBefore.filter((d) => d >= daysLeft);
  return bands.length ? Math.min(...bands) : null;
}

export function reminderKey(userId: string, slug: string, deadline: Pick<ReminderDeadline, "kind" | "round" | "date">, daysBefore: number): string {
  return `reminder:${userId}:${slug}:${deadline.kind}:${deadline.round}:${deadline.date}:${daysBefore}`;
}

export function digestKey(userId: string, date: string): string {
  return `digest:${userId}:${date}`;
}

/** The provider refused this message or address for good (SMTP 5xx). 503 is a session error, not a refusal. */
export function isPermanentFailure(errorCode: string | null): boolean {
  if (!errorCode) return false;
  if (errorCode === "EENVELOPE") return true;
  return /^smtp_5\d\d$/.test(errorCode) && errorCode !== "smtp_503";
}

/** Written just before a send. If it is still there, the run stopped mid-send and the email may have gone out. */
export const IN_PROGRESS = "in_progress";

/** A logged email that must not be sent again. A skip (email was off) is not done: it goes out later. */
export function isDone(entry: EmailLogEntry, maxAttempts: number): boolean {
  if (entry.status === "sent") return true;
  if (entry.status === "failed") return entry.errorCode === IN_PROGRESS || isPermanentFailure(entry.errorCode) || entry.attempts >= maxAttempts;
  return false;
}

/**
 * Which rows of the opted-in list (ordered by user id) one run reads, as inclusive ranges. With more students than
 * `cap`, the start moves on by `cap` every day and wraps around, so everyone is read within ceil(total / cap) days
 * instead of the same first `cap` students every day. A missed reminder day is caught up (reminderBand).
 */
export function runWindow(total: number, cap: number, dayIndex: number): { from: number; to: number }[] {
  if (total <= 0 || cap <= 0) return [];
  if (total <= cap) return [{ from: 0, to: total - 1 }];
  const start = (((dayIndex * cap) % total) + total) % total;
  const end = start + cap - 1;
  return end < total ? [{ from: start, to: end }] : [{ from: start, to: total - 1 }, { from: 0, to: end - total }];
}

/** A deadline row as reminder input. An unconfirmed year counts as last cycle, the same as on Home (spec F4). */
export function toReminderDeadline(
  row: { kind: string; round: string; date: string; time: string | null; timezone: string | null; year_confirmed: boolean; source_id: string | null },
  sources: Readonly<Record<string, { status: string } | undefined>>,
): ReminderDeadline {
  const source = row.source_id ? sources[row.source_id] : undefined;
  return {
    kind: row.kind, round: row.round, date: row.date, time: row.time, timezone: row.timezone,
    lastCycle: !row.year_confirmed || source?.status === "last_cycle",
  };
}

// ---- The plan ----

const byNearest = (a: UpcomingDeadline, b: UpcomingDeadline) =>
  a.daysLeft - b.daysLeft || a.deadline.date.localeCompare(b.deadline.date) || a.name.localeCompare(b.name) || a.deadline.kind.localeCompare(b.deadline.kind);

function upcomingDeadlines(input: ReminderInput, settings: ScheduleSettings): UpcomingDeadline[] {
  const seen = new Set<string>();
  const out: UpcomingDeadline[] = [];
  for (const u of input.universities) {
    if (!settings.lists.includes(u.list)) continue;
    for (const deadline of u.deadlines) {
      if (!settings.kinds.includes(deadline.kind)) continue;
      const id = `${u.slug}:${deadline.kind}:${deadline.round}:${deadline.date}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const timing = deadlineTiming(deadline, input.now, settings.timeZone);
      if (!timing.open || timing.daysLeft < 0) continue;
      out.push({ slug: u.slug, name: u.name, list: u.list as ReminderList, deadline, daysLeft: timing.daysLeft, localClose: timing.localClose });
    }
  }
  return out.sort(byNearest);
}

function countLists(universities: readonly ReminderUniversity[]): Record<ReminderList, number> {
  const counts: Record<ReminderList, number> = { match: 0, not_yet: 0, not_chosen: 0 };
  for (const u of universities) if (u.list in counts) counts[u.list as ReminderList] += 1;
  return counts;
}

function digestTasks(tasks: readonly ReminderTask[], today: string, settings: ScheduleSettings): DigestTask[] {
  return tasks
    .filter((t): t is ReminderTask & { dueDate: string } => !t.done && t.dueDate != null && daysBetween(today, t.dueDate) <= settings.digestTaskDays)
    .map((t) => ({ title: t.title, dueDate: t.dueDate, daysLeft: daysBetween(today, t.dueDate) }))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.title.localeCompare(b.title))
    .slice(0, settings.maxDigestTasks);
}

/** The emails due for one student today. Never the same reminder twice: each one has a key in email_log. */
export function planEmails(input: ReminderInput, settings: ScheduleSettings = DEFAULT_SCHEDULE): { today: string; emails: PlannedEmail[] } {
  const today = localDate(input.now, settings.timeZone);
  const done = new Set(input.log.filter((e) => isDone(e, settings.maxAttempts)).map((e) => e.key));
  const upcoming = upcomingDeadlines(input, settings);

  const reminders: DueReminder[] = [];
  if (input.prefs.reminders) {
    for (const item of upcoming) {
      if (item.deadline.lastCycle) continue;
      const daysBefore = reminderBand(item.daysLeft, settings.daysBefore);
      if (daysBefore == null) continue;
      const key = reminderKey(input.userId, item.slug, item.deadline, daysBefore);
      if (!done.has(key)) reminders.push({ ...item, key, daysBefore });
    }
  }

  const key = digestKey(input.userId, today);
  if (input.prefs.digest && weekday(today) === settings.digestWeekday && !done.has(key)) {
    const deadlines = upcoming.filter((d) => d.daysLeft <= settings.digestDeadlineDays).slice(0, settings.maxDigestDeadlines);
    const tasks = digestTasks(input.tasks, today, settings);
    if (deadlines.length || tasks.length || reminders.length) {
      return { today, emails: [{ kind: "weekly_digest", digest: { key, deadlines, tasks, counts: countLists(input.universities) }, reminders }] };
    }
  }
  return { today, emails: reminders.length ? [{ kind: "deadline_reminder", reminders }] : [] };
}

/** Every email_log key one planned email covers. */
export function emailKeys(email: PlannedEmail): string[] {
  const keys = email.reminders.map((r) => r.key);
  return email.kind === "weekly_digest" ? [email.digest.key, ...keys] : keys;
}
