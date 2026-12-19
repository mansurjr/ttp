// Email settings: sign-in mail (spec F2) and email reminders (spec 10.2). One place, so they are easy to change.
// The SMTP account itself comes from env (SMTP_HOST and the rest, see .env.example), so any provider works.

/** Sender when EMAIL_FROM is not set. The domain must have SPF, DKIM and DMARC records for the provider. */
export const EMAIL_DEFAULT_FROM = "TopTierPrep AI <noreply@ttprep.si>";

/** Our first users live in Central Asia, so "today" and the send time follow Tashkent (spec 1.5). No daylight saving. */
export const EMAIL_TIME_ZONE = "Asia/Tashkent";

/** Reminder emails go out this many days before each open deadline. */
export const REMINDER_DAYS_BEFORE = [30, 14, 7, 3, 1] as const;

/** Lists that get reminders: Matches, Not Yet and "Also worth a look" (not_chosen). Not a Fit never does. */
export const REMINDER_LISTS = ["match", "not_yet", "not_chosen"] as const;

/** Deadline kinds that get reminders. "opens" is a start date, not a deadline. */
export const REMINDER_DEADLINE_KINDS = ["application", "aid"] as const;

export const DIGEST = {
  /** Day of the week for the weekly plan email, 0 = Sunday, 1 = Monday. */
  weekday: 1,
  /** Deadlines in this many days are listed. */
  deadlineDays: 60,
  /** Unfinished tasks due in this many days (or late) are listed. */
  taskDays: 7,
  maxDeadlines: 5,
  maxTasks: 5,
} as const;

export const EMAIL_SEND = {
  /** A failed reminder is tried again on the next run, but not more often than this. */
  maxAttempts: 3,
  /** At most this many students per run, so one run cannot flood the SMTP account. */
  maxUsersPerRun: 1000,
  /** Messages per second through the SMTP connection. Free plans of most providers allow more. */
  perSecond: 2,
  timeoutMs: 20_000,
  /** Older log rows cannot match a reminder that is due now, so they are not read. */
  logLookbackDays: 120,
} as const;

export const WELCOME = {
  /**
   * The welcome email goes only to an account whose email was confirmed this recently, so an older account that
   * signs in again (for example with Google) never gets one.
   */
  newAccountHours: 24,
} as const;

/** The cron route refuses to run with a shorter secret (generate one with `openssl rand -hex 32`). */
export const CRON_SECRET_MIN_LENGTH = 32;

/** Brand colors for email, the same values as globals.css (spec 3.2). Email clients cannot read CSS variables. */
export const EMAIL_COLORS = {
  navy: "#0b1f3a",
  blue: "#0f65df",
  page: "#f7f9fc",
  card: "#ffffff",
  ink: "#0f172a",
  muted: "#64748b",
  line: "#e2e8f0",
  warn: "#b45309",
  warnSoft: "#fef3c7",
  infoSoft: "#dbeafe",
  info: "#0f65df",
} as const;

export const EMAIL_FONT = "Figtree, Arial, Helvetica, sans-serif";
