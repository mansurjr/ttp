// The welcome email (spec F2): sent once, after a person gets a real account. Server only, with the service role:
// it runs after the response, without the student's cookies. Who gets it is decided by src/logic/welcome.ts
// (a real account, a proven address, a new account, not in the log yet); this file loads, claims and sends.
import "server-only";
import { after } from "next/server";
import { FIRST_NAME_MAX } from "@/config/auth";
import { WELCOME } from "@/config/email";
import { welcomeEmail } from "@/emails/welcome";
import { emailSetup, sendEmail, type SendResult } from "@/lib/email/send";
import { signupsConfirmEmail } from "@/lib/email/signup-check";
import { createAdminClient } from "@/lib/supabase/admin";
import { mailUserFrom } from "@/logic/email-trust";
import { IN_PROGRESS } from "@/logic/reminders";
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

function finalRow(result: SendResult) {
  if (result.status === "sent") return { status: "sent", attempts: 1, provider_message_id: result.messageId, error_code: null };
  if (result.status === "skipped") return { status: "skipped", attempts: 0, provider_message_id: null, error_code: null };
  return { status: "failed", attempts: 1, provider_message_id: null, error_code: result.errorCode };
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
      db.from("email_log").select("key").eq("key", key).maybeSingle(),
    ]);
    const user = data?.user;
    if (error || !user?.email) return "no_user";
    if (logged.error) throw new Error(`email_log read failed: ${logged.error.code ?? "unknown"}`);

    const decision = welcomeDecision({ user: mailUserFrom(user), now: options.now, logged: !!logged.data, newAccountHours: WELCOME.newAccountHours });
    if (!decision.send) return decision.reason;
    // While new emails are confirmed without a link (MAILER_AUTOCONFIRM), nothing goes out, like the reminder run.
    if (!(await signupsConfirmEmail())) return "held";

    // Claim the key first. The key is unique, so two tabs signing in at once still send one email: the second
    // insert is ignored and returns no row. Before migration 0010 the kind is refused, so nothing is sent.
    const claim = await db
      .from("email_log")
      .upsert({ user_id: options.userId, kind: WELCOME_KIND, key, status: "failed", attempts: 0, error_code: IN_PROGRESS }, { onConflict: "key", ignoreDuplicates: true })
      .select("key");
    if (claim.error) throw new Error(`email_log claim failed: ${claim.error.code ?? "unknown"}`);
    if (!claim.data?.length) return "already_logged";

    const { data: profile } = await db.from("profiles").select("first_name").eq("user_id", options.userId).maybeSingle<{ first_name: string | null }>();
    const content = welcomeEmail({
      firstName: firstNameOf(profile?.first_name, user.user_metadata),
      siteUrl: options.siteUrl,
      logoUrl: setup.config.logoUrl,
      replies: !!setup.config.replyTo,
    });
    const result = await sendEmail({ to: user.email, ...content });
    const { error: logError } = await db.from("email_log").update(finalRow(result)).eq("key", key);
    if (logError) console.error(`[welcome] email_log write failed: ${logError.code ?? "unknown"}`);
    return result.status;
  } catch (error) {
    console.error(`[welcome] not sent: ${error instanceof Error ? error.message.slice(0, 120) : "unknown"}`);
    return "failed";
  }
}

/**
 * Sends the welcome email after the response, so sign-up never waits for it. /auth/confirm queues it (password
 * sign-ups and guest upgrades, once the link is opened) and so does /auth/callback (Google): the checks decide if
 * anything goes out. Sign-up itself does not, because the address is not proven there yet.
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
