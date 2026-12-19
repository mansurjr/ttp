// The welcome email (spec F2): sent once, after a person gets a real account. Server only, with the service role:
// it runs after the response, without the student's cookies. Who gets it is decided by src/logic/welcome.ts
// (a real account, a proven address, a new account, not sent yet); this file loads, claims and sends.
import "server-only";
import { after } from "next/server";
import { FIRST_NAME_MAX } from "@/config/auth";
import { EMAIL_SEND, WELCOME } from "@/config/email";
import { welcomeEmail } from "@/emails/welcome";
import { emailSetup, sendEmail, type SendResult } from "@/lib/email/send";
import { signupsConfirmEmail } from "@/lib/email/signup-check";
import { createAdminClient } from "@/lib/supabase/admin";
import { mailUserFrom, type AuthUserLike } from "@/logic/email-trust";
import { IN_PROGRESS, type EmailLogEntry } from "@/logic/reminders";
import { WELCOME_KIND, welcomeDecision, welcomeKey, type WelcomeDecision } from "@/logic/welcome";

type NotSent = Extract<WelcomeDecision, { send: false }>["reason"];

/** What happened, for tests. Never shown to the student. */
export type WelcomeOutcome = "off" | "no_user" | NotSent | "held" | SendResult["status"];

/** The name for "Hi Aziza,": the plan's first name, then the one typed at sign-up, then Google's. */
function firstNameOf(profileName: unknown, meta: Record<string, unknown> | undefined): string | null {
  for (const value of [profileName, meta?.first_name, meta?.given_name]) {
    if (typeof value === "string" && value.trim()) return value.trim().slice(0, FIRST_NAME_MAX);
  }
  return null;
}

type Admin = ReturnType<typeof createAdminClient>;
interface LogRow { status: EmailLogEntry["status"]; attempts: number; error_code: string | null }

/** The row after the send. `before` is the real attempts of earlier tries; a skip does not count as one. */
function finalRow(result: SendResult, before: number) {
  if (result.status === "sent") return { status: "sent", attempts: before + 1, provider_message_id: result.messageId, error_code: null };
  if (result.status === "skipped") return { status: "skipped", attempts: before, provider_message_id: null, error_code: null };
  return { status: "failed", attempts: before + 1, provider_message_id: null, error_code: result.errorCode };
}

/**
 * Marks the key "being sent" before the send, so two sign-ins at once still send one email. Only one caller gets
 * the row back. A new key is inserted (a second insert is ignored). A failed one is taken back only while it still
 * holds exactly what we read: once another caller has claimed or finished it, nothing matches.
 * Before migration 0010 the kind is refused, so nothing is sent.
 */
async function claim(db: Admin, userId: string, key: string, prior: EmailLogEntry | null): Promise<boolean> {
  const marked = { status: "failed", error_code: IN_PROGRESS };
  let answer;
  if (!prior) {
    answer = await db
      .from("email_log")
      .upsert({ user_id: userId, kind: WELCOME_KIND, key, attempts: 0, ...marked }, { onConflict: "key", ignoreDuplicates: true })
      .select("key");
  } else {
    const same = db.from("email_log").update(marked).eq("key", key).eq("status", prior.status).eq("attempts", prior.attempts);
    answer = await (prior.errorCode === null ? same.is("error_code", null) : same.eq("error_code", prior.errorCode)).select("key");
  }
  if (answer.error) throw new Error(`email_log claim failed: ${answer.error.code ?? "unknown"}`);
  return !!answer.data?.length;
}

/** Sends the welcome email if this account should get it. Never throws: sign-up must not break because of email. */
export async function sendWelcomeEmail(options: { userId: string; siteUrl: string; now: Date }): Promise<WelcomeOutcome> {
  // No SMTP yet (or wrong settings): nothing to do, not even a log row. The reminder run reports wrong settings.
  const setup = emailSetup();
  if (!setup.ok) return "off";
  try {
    const db = createAdminClient();
    const key = welcomeKey(options.userId);
    const [{ data, error }, logged] = await Promise.all([
      db.auth.admin.getUserById(options.userId),
      db.from("email_log").select("status, attempts, error_code").eq("key", key).maybeSingle<LogRow>(),
    ]);
    const user = data?.user;
    if (error || !user?.email) return "no_user";
    if (logged.error) throw new Error(`email_log read failed: ${logged.error.code ?? "unknown"}`);
    const prior: EmailLogEntry | null = logged.data
      ? { key, status: logged.data.status, attempts: logged.data.attempts, errorCode: logged.data.error_code }
      : null;

    const decision = welcomeDecision({
      user: mailUserFrom(user),
      now: options.now,
      logged: prior,
      maxAttempts: EMAIL_SEND.maxAttempts,
      newAccountHours: WELCOME.newAccountHours,
    });
    if (!decision.send) return decision.reason;
    // While new emails are confirmed without a link (MAILER_AUTOCONFIRM), nothing goes out, like the reminder run.
    if (!(await signupsConfirmEmail())) return "held";
    if (!(await claim(db, options.userId, key, prior))) return "already_logged";

    const { data: profile } = await db.from("profiles").select("first_name").eq("user_id", options.userId).maybeSingle<{ first_name: string | null }>();
    const content = welcomeEmail({
      firstName: firstNameOf(profile?.first_name, user.user_metadata),
      siteUrl: options.siteUrl,
      logoUrl: setup.config.logoUrl,
      replies: !!setup.config.replyTo,
    });
    const result = await sendEmail({ to: user.email, ...content });
    const { error: logError } = await db.from("email_log").update(finalRow(result, prior?.attempts ?? 0)).eq("key", key);
    if (logError) console.error(`[welcome] email_log write failed: ${logError.code ?? "unknown"}`);
    return result.status;
  } catch (error) {
    console.error(`[welcome] not sent: ${error instanceof Error ? error.message.slice(0, 120) : "unknown"}`);
    return "failed";
  }
}

/**
 * A quick check for a password sign-in, without the database: could this account still be owed the welcome? True
 * only with SMTP on and for a real account proven in the last day, so a sign-in of an older account costs nothing.
 * It lets a welcome that failed (for example while SMTP was being set up) be tried again on a later sign-in.
 */
export function welcomeMayBeOwed(user: AuthUserLike, now: Date): boolean {
  if (!emailSetup().ok) return false;
  const decision = welcomeDecision({ user: mailUserFrom(user), now, logged: null, maxAttempts: EMAIL_SEND.maxAttempts, newAccountHours: WELCOME.newAccountHours });
  return decision.send;
}

/**
 * Sends the welcome email after the response, so sign-up never waits for it. /auth/confirm queues it (password
 * sign-ups and guest upgrades, once the link is opened) and so does /auth/callback (Google): the checks decide if
 * anything goes out. A password sign-in queues it only to try a failed one again (welcomeMayBeOwed). Sign-up itself
 * does not, because the address is not proven there yet.
 * The user id comes from the sign-in server's answer, never from the request. Never throws.
 */
export function welcomeAfterResponse(userId: string | null | undefined, siteUrl: string | null): void {
  if (!userId || !siteUrl || !emailSetup().ok) return;
  try {
    after(async () => {
      await sendWelcomeEmail({ userId, siteUrl, now: new Date() });
    });
  } catch {
    // Only outside a request, which never happens in the callers. The welcome is best effort.
  }
}
