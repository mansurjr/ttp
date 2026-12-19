// Who may open the admin panel (user decision, 20 Dec 2026: an admin panel for the owner and the jury; not in
// spec v4.0). Pure: settings and the sign-in server's user in, a yes or no out. Anything unknown is "no".
//
// Sign-up confirms emails without a link on this server (MAILER_AUTOCONFIRM), so an email address alone proves
// nothing: anyone could sign up with the owner's address. An admin is either listed by user ID, or listed by email
// AND signed in with Google for that same address, because Google checked it.
import { z } from "zod";

export interface AdminList {
  userIds: ReadonlySet<string>;
  googleEmails: ReadonlySet<string>;
}

const Id = z.guid().transform((id) => id.toLowerCase());
const Email = z.email().transform((email) => email.toLowerCase());

/** "a, b,,c" -> the valid entries. A typo is dropped, never widened into "everyone". */
function entries<T>(value: string | undefined, schema: z.ZodType<T>): Set<T> {
  const found = new Set<T>();
  for (const part of (value ?? "").split(",")) {
    const parsed = schema.safeParse(part.trim());
    if (parsed.success) found.add(parsed.data);
  }
  return found;
}

/** ADMIN_USER_IDS and ADMIN_GOOGLE_EMAILS, comma-separated. Missing or empty = nobody is admin. */
export function parseAdminList(env: { ADMIN_USER_IDS?: string; ADMIN_GOOGLE_EMAILS?: string }): AdminList {
  return { userIds: entries(env.ADMIN_USER_IDS, Id), googleEmails: entries(env.ADMIN_GOOGLE_EMAILS, Email) };
}

/** The parts of the sign-in server's user we read. Every field may be missing. */
export interface AdminUserLike {
  id: string;
  email?: string | null;
  is_anonymous?: boolean | null;
  app_metadata?: { provider?: unknown } | null;
  identities?: readonly { provider: string; identity_data?: Record<string, unknown> | null }[] | null;
}

const lower = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim().toLowerCase() : null);

/**
 * Google vouches for this address: the account has a Google identity with the same email. Two more checks close
 * the gaps autoconfirm leaves open:
 * - the Google identity must carry the account's current email, because an email change is also confirmed without
 *   a link here;
 * - an account that was first made with a password must not have one: someone could sign up with the owner's
 *   address first, and when the owner later signs in with Google the server links both, so that person's password
 *   would open an admin account. Such an owner is listed by ID instead.
 */
function googleVouches(user: AdminUserLike, email: string): boolean {
  const identities = user.identities ?? [];
  const google = identities.some((i) => i.provider === "google" && lower(i.identity_data?.email) === email);
  if (!google) return false;
  const madeWithGoogle = user.app_metadata?.provider === "google";
  return madeWithGoogle || !identities.some((i) => i.provider === "email");
}

export function isAdminUser(user: AdminUserLike | null | undefined, list: AdminList): boolean {
  if (!user) return false;
  if (list.userIds.has(user.id.toLowerCase())) return true;
  if (user.is_anonymous === true) return false;
  const email = lower(user.email);
  return email != null && list.googleEmails.has(email) && googleVouches(user, email);
}

/**
 * The panel without a session, for a local review only: the dev server (NODE_ENV "development") with
 * ADMIN_DEV_PREVIEW=on. A production build is always NODE_ENV "production", so this is never on there.
 * The request must also be addressed to this computer (isLoopbackHost below).
 */
export function devPreviewOn(env: { nodeEnv: string | undefined; flag: string | undefined }): boolean {
  return env.nodeEnv === "development" && env.flag === "on";
}

const LOOPBACK_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

/**
 * The request's Host is this computer itself. The dev preview needs it: `next dev` may listen on the whole network,
 * and a browser on the same Wi-Fi sends the laptop's network address as the host, so it gets a 404.
 */
export function isLoopbackHost(host: string | null | undefined): boolean {
  return typeof host === "string" && LOOPBACK_HOST.test(host.trim());
}
