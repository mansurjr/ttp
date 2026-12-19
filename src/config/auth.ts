// Sign-in settings (spec F2, 7.5). One place, so they are easy to change.

/**
 * "on" asks for "Continue with Google". Set it only after the Google provider is set up in Supabase (needs HTTPS)
 * AND MAILER_AUTOCONFIRM is off with working email, so password accounts must confirm their email first.
 * The app checks both on the sign-in server and keeps Google hidden until they are true (googleSignInAllowed).
 */
export const GOOGLE_AUTH_ON = process.env.NEXT_PUBLIC_GOOGLE_AUTH === "on";

/** How long the app trusts its last read of the sign-in server's settings for the Google check. */
export const AUTH_SETTINGS_CACHE_SECONDS = 300;
/** If the sign-in server does not answer the settings check in time, Google stays hidden. */
export const AUTH_SETTINGS_TIMEOUT_MS = 3_000;

export const PASSWORD_LENGTH = {
  min: 8,
  // The sign-in server hashes with bcrypt, which reads only the first 72 bytes.
  maxBytes: 72,
} as const;

export const FIRST_NAME_MAX = 40;
export const EMAIL_MAX = 254;

/** Where a student lands after signing in, when the link did not say. */
export const AFTER_SIGN_IN = "/dashboard";

/** Pages a "next" link may not point to, so signing in never loops back to a sign-in page. */
export const AUTH_PAGES = ["/signin", "/signup", "/auth"] as const;

/** Sign-in and sign-up tries per visitor and email, before we ask them to wait (spec 7.5). */
export const AUTH_RATE_LIMIT = {
  attempts: 10,
  windowMs: 10 * 60_000,
  /** The in-memory list is cleaned when it grows past this many keys. */
  maxKeys: 5_000,
} as const;

/**
 * Two more limits next to the one above, so a made-up visitor address or a long list of emails does not get around it.
 * Per email from every visitor: slows password guessing on one account. Per visitor over every email: slows trying
 * one password on many accounts.
 */
export const AUTH_RATE_LIMIT_PER_EMAIL = { attempts: 30, windowMs: AUTH_RATE_LIMIT.windowMs } as const;
export const AUTH_RATE_LIMIT_PER_VISITOR = { attempts: 40, windowMs: AUTH_RATE_LIMIT.windowMs } as const;
