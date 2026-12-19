// Sign-in and sign-up (spec F2, 7.5). Pure: form values and headers in, checked data out. No network.
import { z } from "zod";
import { AFTER_SIGN_IN, AUTH_PAGES, EMAIL_MAX, FIRST_NAME_MAX, PASSWORD_LENGTH } from "@/config/auth";
import { authText } from "@/content/auth";

const e = authText.errors;
const blankToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const byteLength = (value: string) => new TextEncoder().encode(value).length;

const email = z
  .string({ message: e.emailRequired })
  .trim()
  .toLowerCase()
  .min(1, e.emailRequired)
  .max(EMAIL_MAX, e.emailInvalid)
  .pipe(z.email({ message: e.emailInvalid }));

// Passwords are never trimmed: a space is a real character.
const passwordMax = (schema: z.ZodString) =>
  schema.refine((value) => byteLength(value) <= PASSWORD_LENGTH.maxBytes, e.passwordLong(PASSWORD_LENGTH.maxBytes));

const signInSchema = z.object({
  email,
  password: passwordMax(z.string({ message: e.passwordRequired }).min(1, e.passwordRequired)),
});

const signUpSchema = z.object({
  email,
  password: passwordMax(z.string({ message: e.passwordShort(PASSWORD_LENGTH.min) }).min(PASSWORD_LENGTH.min, e.passwordShort(PASSWORD_LENGTH.min))),
  firstName: z.preprocess(blankToUndefined, z.string().trim().max(FIRST_NAME_MAX, e.firstNameLong(FIRST_NAME_MAX)).optional()),
});

export type SignInForm = z.infer<typeof signInSchema>;
export type SignUpForm = z.infer<typeof signUpSchema>;
type Parsed<T> = { ok: true; data: T } | { ok: false; errors: Record<string, string> };

function parse<T>(schema: z.ZodType<T>, input: Record<string, unknown>): Parsed<T> {
  const result = schema.safeParse(input);
  if (result.success) return { ok: true, data: result.data };
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const field = String(issue.path[0] ?? "form");
    errors[field] ??= issue.message;
  }
  return { ok: false, errors };
}

/** Errors are keyed by field name, one message each, ready to show under the field. */
export const parseSignIn = (input: Record<string, unknown>) => parse(signInSchema, input);
export function parseSignUp(input: Record<string, unknown>): Parsed<SignUpForm> {
  const result = parse(signUpSchema, input);
  if (!result.ok || result.data.firstName !== undefined) return result;
  // A blank first name is left out, not kept as undefined.
  return { ok: true, data: { email: result.data.email, password: result.data.password } };
}

const SAME_SITE = "http://same-site.invalid";
const NEXT_MAX_LENGTH = 512;
// "." and ".." parts, also written with %2e. Reading the link folds them away: "/..//evil.example" becomes "//evil.example".
const DOT_PART = /^(?:\.|%2e){1,2}$/i;
// Browsers read a link that starts with "//" or "/\" as another site's address.
const OTHER_SITE = /^\/[/\\]/;

/**
 * Where to go after signing in. Only a same-site path is kept, so a link like /signin?next=//evil.example
 * or /signin?next=/..//evil.example can never send the student to another site. Anything else goes to the fallback.
 */
export function safeNextPath(value: unknown, fallback: string = AFTER_SIGN_IN): string {
  if (typeof value !== "string" || value.length === 0 || value.length > NEXT_MAX_LENGTH) return fallback;
  if (!value.startsWith("/") || OTHER_SITE.test(value)) return fallback;
  // Browsers drop tabs and newlines and read "\" as "/", which can turn "/\t/x" or "/\x" into "//x".
  if (/[\s\\\u0000-\u001f\u007f]/.test(value)) return fallback;
  const path = value.split(/[?#]/, 1)[0] ?? "";
  if (path.split("/").some((part) => DOT_PART.test(part))) return fallback;
  let url: URL;
  try {
    url = new URL(value, SAME_SITE);
  } catch {
    return fallback;
  }
  if (url.origin !== SAME_SITE) return fallback;
  if (AUTH_PAGES.some((page) => url.pathname === page || url.pathname.startsWith(`${page}/`))) return fallback;
  const out = `${url.pathname}${url.search}${url.hash}`;
  // Checked again on the result, in case reading the link made a "//" the checks above could not see.
  return OTHER_SITE.test(out) ? fallback : out;
}

export type AuthErrorKey =
  | "wrongCredentials" | "emailUsed" | "weakPassword" | "tooManyTries"
  | "emailNotConfirmed" | "emailInvalid" | "signUpClosed" | "generic";

const ERROR_CODES: Record<string, AuthErrorKey> = {
  invalid_credentials: "wrongCredentials",
  user_already_exists: "emailUsed",
  email_exists: "emailUsed",
  identity_already_exists: "emailUsed",
  weak_password: "weakPassword",
  over_request_rate_limit: "tooManyTries",
  over_email_send_rate_limit: "tooManyTries",
  email_not_confirmed: "emailNotConfirmed",
  email_address_invalid: "emailInvalid",
  signup_disabled: "signUpClosed",
  email_provider_disabled: "signUpClosed",
};

/** Maps a sign-in server error to one of our plain messages. Its own text never reaches the student (spec 7.5). */
export function authErrorKey(error: { code?: string; status?: number } | null | undefined): AuthErrorKey {
  const byCode = error?.code ? ERROR_CODES[error.code] : undefined;
  if (byCode) return byCode;
  if (error?.status === 429) return "tooManyTries";
  return "generic";
}

const HOST = /^(?:\[[0-9a-f:.]+\]|[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?)(?::\d{1,5})?$/i;
const LOCAL_HOST = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;
const firstValue = (value: string | null | undefined) => value?.split(",")[0]?.trim() || undefined;

/**
 * The site's own address, for the Google return link. Read from the request headers (nginx sets the
 * forwarded ones), never from the form. Null when the host does not look like a host name.
 */
export function originFromHeaders(headers: { host?: string | null; forwardedHost?: string | null; forwardedProto?: string | null }): string | null {
  const host = firstValue(headers.forwardedHost) ?? firstValue(headers.host);
  if (!host || !HOST.test(host)) return null;
  const proto = firstValue(headers.forwardedProto)?.toLowerCase();
  const scheme = proto === "http" || proto === "https" ? proto : LOCAL_HOST.test(host) ? "http" : "https";
  return `${scheme}://${host.toLowerCase()}`;
}

/** One more try inside a sliding window. Returns a new list; the old one is not changed. */
export function takeAttempt(previous: readonly number[], now: number, limit: { attempts: number; windowMs: number }): { allowed: boolean; attempts: number[] } {
  const recent = previous.filter((time) => now - time < limit.windowMs);
  if (recent.length >= limit.attempts) return { allowed: false, attempts: recent };
  return { allowed: true, attempts: [...recent, now] };
}

type Limit = { attempts: number; windowMs: number };

/**
 * One more try, counted against several limits at once (per visitor and email, per email, per visitor).
 * It is allowed only when every limit allows it, and only then counted in every list. Returns new lists.
 */
export function takeAttempts(buckets: readonly { times: readonly number[]; limit: Limit }[], now: number): { allowed: boolean; times: number[][] } {
  const recent = buckets.map(({ times, limit }) => times.filter((time) => now - time < limit.windowMs));
  const allowed = buckets.every(({ limit }, i) => (recent[i]?.length ?? 0) < limit.attempts);
  return { allowed, times: allowed ? recent.map((times) => [...times, now]) : recent };
}

const ADDRESS_MAX = 64;

/**
 * The visitor's address for the try limit (spec 7.5). nginx adds the address it sees as the last X-Forwarded-For
 * entry. Earlier entries, and headers nginx does not set (like X-Real-IP), come from the visitor and are not used.
 */
export function visitorAddress(forwardedFor: string | null | undefined): string {
  const last = forwardedFor?.split(",").at(-1)?.trim();
  return last && last.length <= ADDRESS_MAX ? last : "local";
}

// The parts of the sign-in server's public /auth/v1/settings answer that matter here.
const authSettings = z.object({
  external: z.object({ google: z.boolean() }),
  mailer_autoconfirm: z.boolean(),
});

/**
 * Google may be offered when the sign-in server has it on. While new emails are confirmed without a check, someone
 * could first make a password account with another person's Gmail and the server would join that person's later
 * Google sign-in to it; googleJoinedUnprovenAccount stops that case at the moment of sign-in instead (user decision,
 * 20 Dec 2026: Google must work before email sending is set up).
 */
export function googleSignInAllowed(settings: unknown): boolean {
  const parsed = authSettings.safeParse(settings);
  return parsed.success && parsed.data.external.google;
}

// The parts of a signed-in user that tell whether a Google sign-in was joined to an older password account.
const signedInUser = z.object({
  confirmation_sent_at: z.string().nullish(),
  identities: z.array(z.object({ provider: z.string(), created_at: z.string().nullish() })).nullish(),
});

/**
 * True when this Google sign-in landed in an account that someone made earlier with a password, and whose email
 * was never proven by a link we sent. The person who made it may not own the address, so the Google user must not
 * be let in: they could be stepping into a stranger's account that the stranger can still open with the password.
 * Anything that cannot be read is treated as unsafe.
 */
export function googleJoinedUnprovenAccount(user: unknown): boolean {
  const parsed = signedInUser.safeParse(user);
  if (!parsed.success) return true;
  const identities = parsed.data.identities ?? [];
  const google = identities.find((i) => i.provider === "google");
  const password = identities.find((i) => i.provider === "email");
  if (!google || !password) return false;
  const passwordFirst = !google.created_at || !password.created_at || password.created_at < google.created_at;
  return passwordFirst && !parsed.data.confirmation_sent_at;
}

const AUTH_PAGE = z.enum(["signin", "signup"]);
export type AuthPage = z.infer<typeof AUTH_PAGE>;

/** The page a Google try came from, so an error goes back to that page. Anything else means sign in. */
export function authPageFrom(value: unknown): AuthPage {
  const result = AUTH_PAGE.safeParse(value);
  return result.success ? result.data : "signin";
}

const ADDRESS_ERRORS: Record<string, string> = {
  oauth: e.oauth,
  google_off: e.googleOff,
  google_taken: e.googleTaken,
  confirm: e.confirm,
};

/** The message for ?error= on the sign-in pages. Unknown codes show nothing. */
export function addressError(value: unknown): string | undefined {
  return typeof value === "string" && Object.hasOwn(ADDRESS_ERRORS, value) ? ADDRESS_ERRORS[value] : undefined;
}
