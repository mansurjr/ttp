// The daily reminder job (spec 10.2). Server only, with the service role: the job runs
// without a student session. It sends only to students who turned a switch on (email_preferences) and have a
// real account whose address they proved (src/logic/email-trust.ts), and only while the sign-in server makes new
// emails confirm with a link. What is due is decided by src/logic/reminders.ts; this file loads and sends.
import "server-only";
import { EMAIL_SEND, EMAIL_TIME_ZONE } from "@/config/email";
import { weeklyDigestEmail } from "@/emails/digest";
import type { EmailContent } from "@/emails/layout";
import { deadlineReminderEmail } from "@/emails/reminder";
import { emailSetup, sendEmail, type SendResult } from "@/lib/email/send";
import { signupsConfirmEmail } from "@/lib/email/signup-check";
import { createAdminClient } from "@/lib/supabase/admin";
import { canReceiveEmail, mailUserFrom } from "@/logic/email-trust";
import { evaluateUniversity, type UniversityRecord } from "@/logic/evaluate";
import {
  IN_PROGRESS, daysBetween, emailKeys, localDate, planEmails, runWindow, toReminderDeadline,
  type EmailLogEntry, type PlannedEmail, type ReminderTask, type ReminderUniversity,
} from "@/logic/reminders";
import { loadCheckedRecords, loadRates } from "./catalog";
import { toStudent, type ProfileRow, type TestRow } from "./student";

export interface RunCounts {
  /** Students with a switch on that the job looked at. */
  checked: number;
  sent: number;
  skipped: number;
  failed: number;
}

type Admin = ReturnType<typeof createAdminClient>;

interface PreferenceRow { user_id: string; reminders: boolean; digest: boolean; unsubscribe_token: string }
interface LogRow { key: string; status: EmailLogEntry["status"]; attempts: number; error_code: string | null }
interface TaskRow { title: string; due_date: string | null; status: string }

const PAGE = 500;
const DAY_MS = 86_400_000;
/** email_log error code for an email held back because the sign-in server confirms emails without a link. */
const AUTOCONFIRM_ON = "autoconfirm_on";
const OPTED_IN = "reminders.eq.true,digest.eq.true";

/**
 * The students with a switch on, at most EMAIL_SEND.maxUsersPerRun. With more, each day starts at a different place
 * in the list (runWindow), so nobody waits for good; a missed reminder day is caught up on the next read.
 */
async function loadPreferences(db: Admin, dayIndex: number): Promise<PreferenceRow[]> {
  const { count, error } = await db.from("email_preferences").select("user_id", { count: "exact", head: true }).or(OPTED_IN);
  if (error) throw new Error(`email_preferences count failed: ${error.code ?? "unknown"}`);
  const total = count ?? 0;
  if (total > EMAIL_SEND.maxUsersPerRun) {
    console.warn(`[reminders] ${total} students opted in, ${EMAIL_SEND.maxUsersPerRun} per run: each run starts further down the list`);
  }
  const rows = new Map<string, PreferenceRow>();
  for (const { from, to } of runWindow(total, EMAIL_SEND.maxUsersPerRun, dayIndex)) {
    for (let start = from; start <= to; start += PAGE) {
      const end = Math.min(start + PAGE - 1, to);
      const { data, error: pageError } = await db
        .from("email_preferences")
        .select("user_id, reminders, digest, unsubscribe_token")
        .or(OPTED_IN)
        .order("user_id")
        .range(start, end)
        .returns<PreferenceRow[]>();
      if (pageError) throw new Error(`email_preferences read failed: ${pageError.code ?? "unknown"}`);
      // A Map, so a row that moved between pages while we read is checked once.
      for (const row of data ?? []) rows.set(row.user_id, row);
      if ((data ?? []).length < end - start + 1) break;
    }
  }
  return [...rows.values()];
}

/** The address, if this account may get reminder mail (real, and the student proved the address). Never logged. */
async function recipient(db: Admin, userId: string): Promise<{ email: string; firstName: string | null } | null> {
  const { data, error } = await db.auth.admin.getUserById(userId);
  const user = data?.user;
  if (error || !user) return null;
  const email = user.email ?? null;
  if (!canReceiveEmail(mailUserFrom(user)) || !email) return null;
  const metaName: unknown = user.user_metadata?.first_name;
  return { email, firstName: typeof metaName === "string" && metaName.trim() ? metaName.trim() : null };
}

/** Every checked university in the student's lists, with this start year's deadlines (spec F5, 4.1). */
function universitiesFor(records: UniversityRecord[], profile: ProfileRow, tests: TestRow[], rates: Record<string, number>, today: string): ReminderUniversity[] {
  const { input } = toStudent(profile, tests);
  return records.map((record) => ({
    slug: record.university.slug,
    name: record.university.name,
    list: evaluateUniversity(input, record, rates, today).list,
    deadlines: record.deadlines.filter((d) => d.entry_year === input.entryYear).map((d) => toReminderDeadline(d, record.sources)),
  }));
}

async function loadStudent(db: Admin, userId: string, today: string) {
  const { data: profile, error } = await db.from("profiles").select("*").eq("user_id", userId).maybeSingle<ProfileRow>();
  if (error) throw new Error(`profile read failed: ${error.code ?? "unknown"}`);
  if (!profile) return null;
  const since = new Date(Date.parse(`${today}T00:00:00Z`) - EMAIL_SEND.logLookbackDays * DAY_MS).toISOString();
  const [tests, tasks, log] = await Promise.all([
    db.from("test_scores").select("test_type, status, overall, score_scale").eq("profile_id", profile.id).returns<TestRow[]>(),
    db.from("tasks").select("title, due_date, status").eq("profile_id", profile.id).neq("status", "done").not("due_date", "is", null)
      .order("due_date").limit(50).returns<TaskRow[]>(),
    db.from("email_log").select("key, status, attempts, error_code").eq("user_id", userId).gte("created_at", since).returns<LogRow[]>(),
  ]);
  if (tests.error || tasks.error || log.error) throw new Error("student read failed");
  return {
    profile,
    tests: tests.data ?? [],
    tasks: (tasks.data ?? []).map((t): ReminderTask => ({ title: t.title, dueDate: t.due_date, done: t.status === "done" })),
    log: (log.data ?? []).map((l): EmailLogEntry => ({ key: l.key, status: l.status, attempts: l.attempts, errorCode: l.error_code })),
  };
}

function compose(email: PlannedEmail, ctx: { firstName: string | null; siteUrl: string; unsubscribeUrl: string; logoUrl: string | null; replies: boolean }): EmailContent {
  return email.kind === "weekly_digest"
    ? weeklyDigestEmail({ ...ctx, digest: email.digest, reminders: email.reminders })
    : deadlineReminderEmail({ ...ctx, reminders: email.reminders });
}

type LogStatus = { status: EmailLogEntry["status"]; error_code: string | null; provider_message_id: string | null; countAttempt: boolean };

/** One row per key of the email. Upsert on key, so a retry updates the same row and a key is never logged twice. */
async function writeLog(db: Admin, userId: string, email: PlannedEmail, prior: Map<string, EmailLogEntry>, result: LogStatus): Promise<boolean> {
  const rows = emailKeys(email).map((key) => ({
    user_id: userId,
    kind: key.startsWith("digest:") ? "weekly_digest" : "deadline_reminder",
    key,
    status: result.status,
    attempts: (prior.get(key)?.attempts ?? 0) + (result.countAttempt ? 1 : 0),
    provider_message_id: result.provider_message_id,
    error_code: result.error_code,
  }));
  const { error } = await db.from("email_log").upsert(rows, { onConflict: "key" });
  if (error) console.error(`[reminders] email_log write failed: ${error.code ?? "unknown"}`);
  return !error;
}

function finalStatus(result: SendResult): LogStatus {
  if (result.status === "sent") return { status: "sent", error_code: null, provider_message_id: result.messageId, countAttempt: true };
  if (result.status === "skipped") return { status: "skipped", error_code: null, provider_message_id: null, countAttempt: false };
  // A broken login or connection is our problem, so it does not use up the student's tries.
  return { status: "failed", error_code: result.errorCode, provider_message_id: null, countAttempt: !result.fatal };
}

/**
 * Runs once a day (deploy/docker-compose.app.yml). Safe to run twice: every email has a key in email_log.
 * With no SMTP_HOST, each due email is logged as skipped and goes out once email is set up.
 */
export async function runReminders(options: { now: Date; siteUrl: string }): Promise<RunCounts> {
  const db = createAdminClient();
  const counts: RunCounts = { checked: 0, sent: 0, skipped: 0, failed: 0 };
  const setup = emailSetup();
  const logoUrl = setup.ok ? setup.config.logoUrl : null;
  const replies = setup.ok && !!setup.config.replyTo;
  const today = localDate(options.now, EMAIL_TIME_ZONE);

  const preferences = await loadPreferences(db, daysBetween("1970-01-01", today));
  if (!preferences.length) return counts;
  // While new emails are confirmed without a link (MAILER_AUTOCONFIRM), nothing goes out: logged as skipped.
  const [records, { rates }, signupsChecked] = await Promise.all([loadCheckedRecords(), loadRates(), signupsConfirmEmail()]);

  for (const pref of preferences) {
    counts.checked += 1;
    try {
      const to = await recipient(db, pref.user_id);
      if (!to) continue;
      const student = await loadStudent(db, pref.user_id, today);
      if (!student) continue;
      const plan = planEmails({
        userId: pref.user_id,
        now: options.now,
        prefs: { reminders: pref.reminders, digest: pref.digest },
        universities: universitiesFor(records, student.profile, student.tests, rates, today),
        tasks: student.tasks,
        log: student.log,
      });
      const prior = new Map(student.log.map((e) => [e.key, e]));
      const token = encodeURIComponent(pref.unsubscribe_token);
      const ctx = {
        firstName: student.profile.first_name?.trim() || to.firstName,
        siteUrl: options.siteUrl,
        unsubscribeUrl: new URL(`/unsubscribe?token=${token}`, options.siteUrl).toString(),
        logoUrl,
        replies,
      };

      for (const email of plan.emails) {
        if (!setup.ok && setup.reason === "off") {
          await writeLog(db, pref.user_id, email, prior, finalStatus({ status: "skipped", skipped: true, reason: "not_configured" }));
          counts.skipped += 1;
          continue;
        }
        if (!signupsChecked) {
          await writeLog(db, pref.user_id, email, prior, { status: "skipped", error_code: AUTOCONFIRM_ON, provider_message_id: null, countAttempt: false });
          counts.skipped += 1;
          continue;
        }
        const content = compose(email, ctx);
        // Claim the keys first: if the run stops mid-send, the email is not sent a second time (spec: never twice).
        const claimed = await writeLog(db, pref.user_id, email, prior, { status: "failed", error_code: IN_PROGRESS, provider_message_id: null, countAttempt: false });
        if (!claimed) {
          counts.failed += 1;
          continue;
        }
        const result = await sendEmail({
          to: to.email,
          ...content,
          // The stop page and the one-click stop live in src/app/unsubscribe (they use the same token).
          oneClickUnsubscribeUrl: new URL(`/unsubscribe/one-click?token=${token}`, options.siteUrl).toString(),
        });
        await writeLog(db, pref.user_id, email, prior, finalStatus(result));
        if (result.status === "sent") counts.sent += 1;
        else if (result.status === "skipped") counts.skipped += 1;
        else {
          counts.failed += 1;
          // Every next email would fail the same way: stop and let tomorrow's run catch up.
          if (result.fatal) return counts;
        }
      }
    } catch (error) {
      counts.failed += 1;
      console.error(`[reminders] one student could not be checked: ${error instanceof Error ? error.message.slice(0, 120) : "unknown"}`);
    }
  }
  return counts;
}

