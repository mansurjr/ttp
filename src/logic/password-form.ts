// Account and password forms (spec F2, 7.5). Pure: form values in, checked data out. No network.
import { z } from "zod";
import { RESET_SESSION_METHODS, RESET_SESSION_MINUTES, UNSUBSCRIBE_TOKEN_LENGTH } from "@/config/account";
import { EMAIL_MAX, PASSWORD_LENGTH } from "@/config/auth";
import { accountText } from "@/content/account";

const e = accountText.errors;
const byteLength = (value: string) => new TextEncoder().encode(value).length;
/** A field that is missing or not text counts as empty, so the student sees "enter it", not a type error. */
const text = (value: unknown) => (typeof value === "string" ? value : "");

type Parsed<T> = { ok: true; data: T } | { ok: false; errors: Record<string, string> };

/** The rules for a new password (the sign-in server hashes with bcrypt, which reads 72 bytes). Never trimmed. */
function newPasswordError(password: string): string | undefined {
  if (password.length < PASSWORD_LENGTH.min) return e.passwordShort(PASSWORD_LENGTH.min);
  if (byteLength(password) > PASSWORD_LENGTH.maxBytes) return e.passwordLong(PASSWORD_LENGTH.maxBytes);
  return undefined;
}

function confirmError(password: string, confirm: string): string | undefined {
  if (confirm === "") return e.confirmRequired;
  if (confirm !== password) return e.mismatch;
  return undefined;
}

function result<T>(errors: Record<string, string | undefined>, data: T): Parsed<T> {
  const found = Object.fromEntries(Object.entries(errors).filter((entry): entry is [string, string] => entry[1] !== undefined));
  return Object.keys(found).length ? { ok: false, errors: found } : { ok: true, data };
}

/** New password from a reset link: typed twice. Errors are keyed by field, ready to show under it. */
export function parseNewPassword(input: Record<string, unknown>): Parsed<{ password: string }> {
  const password = text(input.password);
  const confirm = text(input.confirm);
  return result({ password: newPasswordError(password), confirm: confirmError(password, confirm) }, { password });
}

/** Change password on the Account page: the current one, then the new one typed twice. */
export function parseChangePassword(input: Record<string, unknown>): Parsed<{ current: string; password: string }> {
  const current = text(input.current);
  const password = text(input.password);
  const confirm = text(input.confirm);
  const sameAsCurrent = current !== "" && password === current ? e.sameAsCurrent : undefined;
  return result(
    {
      current: current === "" ? e.currentRequired : byteLength(current) > PASSWORD_LENGTH.maxBytes ? e.passwordLong(PASSWORD_LENGTH.maxBytes) : undefined,
      password: newPasswordError(password) ?? sameAsCurrent,
      confirm: confirmError(password, confirm),
    },
    { current, password },
  );
}

const email = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, e.emailRequired)
  .max(EMAIL_MAX, e.emailInvalid)
  .pipe(z.email({ message: e.emailInvalid }));

/** "Forgot your password?": one email. */
export function parseResetRequest(input: Record<string, unknown>): Parsed<{ email: string }> {
  const parsed = email.safeParse(text(input.email));
  if (parsed.success) return { ok: true, data: { email: parsed.data } };
  return { ok: false, errors: { email: parsed.error.issues[0]?.message ?? e.emailInvalid } };
}

export type EmailSetting = "reminders" | "digest";

// Strict: nothing else may ride along, like another student's ID (spec 6.3).
const emailSetting = z.strictObject({ setting: z.enum(["reminders", "digest"]), on: z.boolean() });

/** One switch on the Account page: deadline reminders or the weekly plan email, on or off. Null when not valid. */
export function parseEmailSetting(input: unknown): { setting: EmailSetting; on: boolean } | null {
  const parsed = emailSetting.safeParse(input);
  return parsed.success ? parsed.data : null;
}

/** The typed word in the delete step. Case and spaces around it do not matter. */
export function isDeleteConfirmed(value: unknown, word: string): boolean {
  return typeof value === "string" && value.trim().toLowerCase() === word.toLowerCase();
}

const MASK = "***";

/**
 * The email on the stop page, so a forwarded link shows whose emails stop without showing the address:
 * "aziza@gmail.com" becomes "a***@g***.com".
 */
export function maskEmail(value: string | null | undefined): string {
  const match = typeof value === "string" ? /^([^@\s]+)@([^@\s]+)\.([^@.\s]+)$/.exec(value.trim()) : null;
  if (!match) return MASK;
  const [, name, domain, ending] = match;
  return `${name[0].toLowerCase()}${MASK}@${domain[0].toLowerCase()}${MASK}.${ending.toLowerCase()}`;
}

const TOKEN = new RegExp(`^[A-Za-z0-9_-]{${UNSUBSCRIBE_TOKEN_LENGTH.min},${UNSUBSCRIBE_TOKEN_LENGTH.max}}$`);

/** The token from an email-stop link. Null for anything that cannot be one of ours. */
export function parseUnsubscribeToken(value: unknown): string | null {
  return typeof value === "string" && TOKEN.test(value) ? value : null;
}

const CLOCK_SKEW_SECONDS = 60;
const resetMethods: readonly string[] = RESET_SESSION_METHODS;

/**
 * True when the session comes from a reset (or one-time) link opened in the last minutes. Only then may the
 * student set a new password without the current one. `amr` is the session's list of sign-in methods.
 */
export function isResetSession(amr: unknown, nowSeconds: number): boolean {
  if (!Array.isArray(amr)) return false;
  const oldest = nowSeconds - RESET_SESSION_MINUTES * 60;
  return amr.some((entry: unknown) => {
    if (typeof entry !== "object" || entry === null) return false;
    const { method, timestamp } = entry as { method?: unknown; timestamp?: unknown };
    return (
      typeof method === "string" &&
      resetMethods.includes(method) &&
      typeof timestamp === "number" &&
      timestamp >= oldest &&
      timestamp <= nowSeconds + CLOCK_SKEW_SECONDS
    );
  });
}
