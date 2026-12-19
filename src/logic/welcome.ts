// Who gets the welcome email (spec F2). Pure code: the sign-in server's user and the email log in, a yes or no out.
// Once per account, only to a real account whose address is proven (the same rule as reminders), and only
// right after the account was made, so an older account that signs in again never gets one.
// A send that failed for a reason that may pass (for example while SMTP is being set up) is tried again on a later
// sign-in in that window, like a reminder: at most maxAttempts times, and never after a permanent refusal.
import { canReceiveEmail, type MailUser } from "./email-trust";
import { isDone, type EmailLogEntry } from "./reminders";

export const WELCOME_KIND = "welcome";

/** The email_log key. One per account, and the key is unique, so the welcome is never sent twice. */
export function welcomeKey(userId: string): string {
  return `welcome:${userId}`;
}

export type WelcomeDecision =
  | { send: true }
  | { send: false; reason: "already_logged" | "cannot_receive" | "not_new" };

export interface WelcomeInput {
  user: MailUser;
  now: Date;
  /** This account's welcome row in email_log, or null when there is none yet. */
  logged: EmailLogEntry | null;
  /** Send attempts before a failed welcome is given up (EMAIL_SEND.maxAttempts). */
  maxAttempts: number;
  /** How recently the email must have been confirmed (WELCOME.newAccountHours). */
  newAccountHours: number;
}

export function welcomeDecision(input: WelcomeInput): WelcomeDecision {
  // Sent, being sent right now, refused for good or out of tries. A failure that may pass is tried again.
  if (input.logged && isDone(input.logged, input.maxAttempts)) return { send: false, reason: "already_logged" };
  // Guests, unconfirmed emails and emails confirmed without a link never get mail.
  if (!canReceiveEmail(input.user)) return { send: false, reason: "cannot_receive" };
  const confirmedAt = Date.parse(input.user.emailConfirmedAt ?? "");
  const age = input.now.getTime() - confirmedAt;
  if (Number.isNaN(age) || age > input.newAccountHours * 3_600_000) return { send: false, reason: "not_new" };
  return { send: true };
}
