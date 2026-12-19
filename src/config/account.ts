// Account, password and email-stop settings (spec F2, 7.5). One place, so they are easy to change.

/**
 * How long after opening a reset link the student may set a new password without the old one.
 * A normal session (signed in with a password) must use the Account page, which asks for the current password.
 */
export const RESET_SESSION_MINUTES = 30;

/** Sign-in methods that prove the student opened a link from their inbox just now. */
export const RESET_SESSION_METHODS = ["recovery", "otp", "magiclink"] as const;

/** An email-stop token is long and random; anything outside these bounds is not one of ours. */
export const UNSUBSCRIBE_TOKEN_LENGTH = { min: 16, max: 128 } as const;

/**
 * "Forgot your password?" tries (spec 7.5). Each one can send an email, so these are tighter than sign-in.
 * Counted three ways, like sign-in: per visitor and email, per email from every visitor (so one inbox is not
 * flooded), and per visitor over every email (so one visitor cannot use up the email quota).
 */
export const FORGOT_RATE_LIMITS = [
  { attempts: 5, windowMs: 10 * 60_000 },
  { attempts: 10, windowMs: 10 * 60_000 },
  { attempts: 20, windowMs: 10 * 60_000 },
] as const;

/**
 * The "Forgot your password?" answer always takes this long. The sign-in server sends the email before it answers,
 * so waiting for it would show which emails have an account (spec 7.5). The email goes on in the background.
 */
export const FORGOT_ANSWER_MS = 800;
