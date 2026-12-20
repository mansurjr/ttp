// Who may get reminder mail from us (spec F2, 10.2, 7.5). Pure code: the sign-in server's user in, a yes or no out.
// "email_confirmed_at" alone is not enough: while the sign-in server runs with MAILER_AUTOCONFIRM on, it marks every
// new email as confirmed without sending anything, so anyone could sign up with someone else's address and turn
// reminders on. We mail only addresses the student proved they read: they opened a link we sent there, or Google
// checked the address.

export interface MailUser {
  email: string | null;
  emailConfirmedAt: string | null;
  isAnonymous: boolean;
  /** When the sign-in server sent a "confirm your email" link. Null when it confirmed the email without one. */
  confirmationSentAt: string | null;
  /** When it sent a "confirm your new email" link (also the guest upgrade, which adds an email to a guest account). */
  emailChangeSentAt: string | null;
  /** An email change still waiting for its link. */
  pendingEmail: string | null;
  /** Addresses a sign-in provider (Google) says it checked. */
  checkedByProvider: string[];
}

const time = (value: string | null): number | null => {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
};

/** A link was sent first and the email was confirmed after it, so the confirmation came from that link. */
function confirmedByLink(sentAt: string | null, confirmedAt: number): boolean {
  const sent = time(sentAt);
  return sent != null && sent <= confirmedAt;
}

/** True only when the student proved this inbox is theirs. Anything unknown counts as not proven. */
export function emailOwnerProven(user: MailUser): boolean {
  const confirmedAt = time(user.emailConfirmedAt);
  if (!user.email || confirmedAt == null) return false;
  if (confirmedByLink(user.confirmationSentAt, confirmedAt)) return true;
  if (!user.pendingEmail && confirmedByLink(user.emailChangeSentAt, confirmedAt)) return true;
  const email = user.email.toLowerCase();
  return user.checkedByProvider.some((address) => address.toLowerCase() === email);
}

/** Only a real account with a proven, confirmed address gets reminder mail. Guest accounts never do (spec F2). */
export function canReceiveEmail(user: MailUser): boolean {
  return !user.isAnonymous && !!user.email && !!user.emailConfirmedAt && emailOwnerProven(user);
}

export type EmailVerificationStatus = "verified" | "active_unverified" | "unconfirmed";

/** Separates account activation (can sign in) from verified inbox ownership (safe to send reminder mail). */
export function emailVerificationStatus(user: MailUser): EmailVerificationStatus {
  if (canReceiveEmail(user)) return "verified";
  if (user.emailConfirmedAt) return "active_unverified";
  return "unconfirmed";
}

/** The parts of the sign-in server's user we read. Every field may be missing. */
export interface AuthUserLike {
  email?: string | null;
  email_confirmed_at?: string | null;
  confirmation_sent_at?: string | null;
  email_change_sent_at?: string | null;
  new_email?: string | null;
  is_anonymous?: boolean | null;
  identities?: readonly { provider: string; identity_data?: Record<string, unknown> | null }[] | null;
}

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);

/** Password ("email") and anonymous identities say nothing about the inbox; an outside provider's checked address does. */
const NOT_A_CHECK = new Set(["email", "anonymous", "phone"]);

export function mailUserFrom(user: AuthUserLike): MailUser {
  const checkedByProvider: string[] = [];
  for (const identity of user.identities ?? []) {
    if (NOT_A_CHECK.has(identity.provider)) continue;
    const address = text(identity.identity_data?.email);
    if (address && identity.identity_data?.email_verified === true) checkedByProvider.push(address);
  }
  return {
    email: text(user.email),
    emailConfirmedAt: text(user.email_confirmed_at),
    isAnonymous: user.is_anonymous === true,
    confirmationSentAt: text(user.confirmation_sent_at),
    emailChangeSentAt: text(user.email_change_sent_at),
    pendingEmail: text(user.new_email),
    checkedByProvider,
  };
}

/**
 * The sign-in server's public settings (/auth/v1/settings) say new emails must be confirmed with a link.
 * Anything else, including no answer, is "no": reminder mail then waits (src/services/reminders.ts).
 */
export function signupsCheckEmail(settings: unknown): boolean {
  if (typeof settings !== "object" || settings === null) return false;
  return (settings as { mailer_autoconfirm?: unknown }).mailer_autoconfirm === false;
}
