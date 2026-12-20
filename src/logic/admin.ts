// Admin panel math (user decision, 20 Dec 2026: users, their countries and analytics; not in spec v4.0).
// Pure: users, profiles and events in, numbers and rows out. Days are UTC days, like todayIso().
// Unlike Insights (src/logic/insights.ts) small groups are shown: only admins see this page.
// Old demo copies (is_demo_copy) hold made-up answers, so they are counted on their own and left out of the
// country and major numbers.

export type UserKind = "guest" | "google" | "email";

export interface AdminUser {
  id: string;
  email: string | null;
  createdAt: string;
  lastSignInAt: string | null;
  kind: UserKind;
  /** The user's usage_events visitor value (src/services/tracking.ts), so events can be matched to the user. */
  visitor: string;
}

export interface AdminProfile {
  userId: string;
  profileId: string;
  citizenship: string | null;
  residenceCountry: string | null;
  major: string | null;
  wantedCountries: string[];
  isDemo: boolean;
  updatedAt: string | null;
}

export interface AdminEvent { event: string; createdAt: string; visitor: string | null; detail: Record<string, unknown> | null }

export interface Count { key: string; count: number }
export interface CountryRow { code: string; citizens: number; residents: number }
export type PlanState = "yes" | "no" | "demo";

export interface AdminUserRow {
  id: string;
  joinedAt: string;
  kind: UserKind;
  /** Null for guests: they have no email. */
  email: string | null;
  citizenship: string | null;
  residenceCountry: string | null;
  major: string | null;
  plan: PlanState;
  advisorQuestions: number;
  /**
   * The latest of the last sign-in, the last page view or action of the loaded window (the last `days` days) and
   * the last plan save (profiles.updated_at, which follows every save from migration 0011 on).
   */
  lastActiveAt: string | null;
}

export interface AdminReport {
  tiles: {
    allUsers: number;
    registered: number;
    /** Registered accounts that signed in with Google: each one is a real, verified Gmail. */
    google: number;
    guests: number;
    newToday: number;
    newRecent: number;
    activeRecent: number;
    plansBuilt: number;
    demoCopies: number;
    advisorQuestions: number;
    /** Countries that at least one plan names as citizenship. */
    countries: number;
  };
  countries: { citizenship: Count[]; residence: Count[]; table: CountryRow[]; plans: number; noCountry: number };
  daily: { date: string; registered: number; guests: number; visitors: number }[];
  /** New accounts per UTC hour, the last `hours` hours up to `now` (empty without `now`). Shows the launch day live. */
  hourly: { hour: string; registered: number; guests: number }[];
  usage: { events: Count[]; universities: Count[]; majors: Count[]; wantedCountries: Count[] };
  /** Every user, newest first. */
  users: AdminUserRow[];
}

export interface AdminSettings { days: number; recentDays: number; topCountries: number; topItems: number; hours?: number }

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

/** Supabase writes "…+00:00" or "…Z": compare times as numbers. Null when it is not a date. */
const ms = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const value = Date.parse(iso);
  return Number.isNaN(value) ? null : value;
};
const utcDay = (iso: string | null | undefined): string | null => {
  const value = ms(iso);
  return value == null ? null : new Date(value).toISOString().slice(0, 10);
};
const dayBefore = (today: string, days: number) => new Date(Date.parse(`${today}T00:00:00Z`) - days * DAY_MS).toISOString().slice(0, 10);

/** Guest = anonymous account. Google wins over a password when an account has both. */
export function userKind(user: { isAnonymous: boolean; providers: readonly string[] }): UserKind {
  if (user.isAnonymous) return "guest";
  return user.providers.includes("google") ? "google" : "email";
}

function add(counts: Map<string, number>, key: string | null | undefined, by = 1): void {
  if (key) counts.set(key, (counts.get(key) ?? 0) + by);
}

/** Largest first, ties A to Z, so the order never jumps between loads. */
function ranked(counts: Map<string, number>, limit = Infinity): Count[] {
  return [...counts.entries()]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
    .slice(0, limit);
}

/** The latest of a set of times, or null when none is a date. */
function latest(times: (string | null | undefined)[]): string | null {
  let best: { iso: string; at: number } | null = null;
  for (const iso of times) {
    const at = ms(iso);
    if (iso && at != null && (!best || at > best.at)) best = { iso, at };
  }
  return best ? new Date(best.at).toISOString() : null;
}

export function buildAdminReport(input: {
  users: AdminUser[];
  profiles: AdminProfile[];
  /** usage_events of the last `days` days. */
  events: AdminEvent[];
  today: string;
  /** The time of the read, for the hourly chart. */
  now?: string;
  settings: AdminSettings;
}): AdminReport {
  const { users, profiles, events, today, settings } = input;
  const firstDay = dayBefore(today, settings.days - 1);
  const recentFrom = dayBefore(today, settings.recentDays - 1);

  // One profile per user (profiles.user_id is unique).
  const profileOf = new Map(profiles.map((p) => [p.userId, p]));
  const real = profiles.filter((p) => !p.isDemo);

  const inWindow = events.filter((e) => {
    const day = utcDay(e.createdAt);
    return day != null && day >= firstDay && day <= today;
  });

  // Advisor questions in the window, per user (by visitor). From the advisor_question events, not ai_usage:
  // that counter also counts the AI reports on My Profile (src/services/report.ts).
  const questionsOf = new Map<string, number>();
  let advisorQuestions = 0;
  for (const e of inWindow) {
    if (e.event !== "advisor_question") continue;
    advisorQuestions++;
    add(questionsOf, e.visitor);
  }

  // Last event per visitor, for "last active".
  const lastEventOf = new Map<string, string>();
  for (const e of events) {
    if (!e.visitor) continue;
    const seen = lastEventOf.get(e.visitor);
    if (!seen || (ms(e.createdAt) ?? 0) > (ms(seen) ?? 0)) lastEventOf.set(e.visitor, e.createdAt);
  }

  const rows: AdminUserRow[] = users
    .map((u) => {
      const profile = profileOf.get(u.id);
      // A demo copy's answers were made up: they do not describe this user.
      const own = profile && !profile.isDemo ? profile : null;
      return {
        id: u.id,
        joinedAt: u.createdAt,
        kind: u.kind,
        email: u.kind === "guest" ? null : u.email,
        citizenship: own?.citizenship ?? null,
        residenceCountry: own?.residenceCountry ?? null,
        major: own?.major ?? null,
        plan: own ? "yes" : profile ? "demo" : "no",
        advisorQuestions: questionsOf.get(u.visitor) ?? 0,
        lastActiveAt: latest([u.lastSignInAt, lastEventOf.get(u.visitor), profile?.updatedAt]),
      } satisfies AdminUserRow;
    })
    .sort((a, b) => (ms(b.joinedAt) ?? 0) - (ms(a.joinedAt) ?? 0) || a.id.localeCompare(b.id));

  // Countries and majors: own plans only.
  const citizenship = new Map<string, number>();
  const residence = new Map<string, number>();
  const majors = new Map<string, number>();
  const wanted = new Map<string, number>();
  let noCountry = 0;
  for (const p of real) {
    add(citizenship, p.citizenship);
    add(residence, p.residenceCountry);
    add(majors, p.major);
    for (const code of new Set(p.wantedCountries)) add(wanted, code);
    if (!p.citizenship) noCountry++;
  }
  const codes = new Set([...citizenship.keys(), ...residence.keys()]);
  const table = [...codes]
    .map((code) => ({ code, citizens: citizenship.get(code) ?? 0, residents: residence.get(code) ?? 0 }))
    .sort((a, b) => b.citizens - a.citizens || b.residents - a.residents || a.code.localeCompare(b.code));

  // Growth: new accounts and unique visitors per day, every day of the window, also the empty ones.
  const registeredPerDay = new Map<string, number>();
  const guestsPerDay = new Map<string, number>();
  for (const u of users) add(u.kind === "guest" ? guestsPerDay : registeredPerDay, utcDay(u.createdAt));
  const visitorsPerDay = new Map<string, Set<string>>();
  for (const e of events) {
    const day = utcDay(e.createdAt);
    if (!e.visitor || !day) continue;
    const set = visitorsPerDay.get(day) ?? new Set<string>();
    set.add(e.visitor);
    visitorsPerDay.set(day, set);
  }
  const daily = Array.from({ length: settings.days }, (_, i) => {
    const date = dayBefore(today, settings.days - 1 - i);
    return { date, registered: registeredPerDay.get(date) ?? 0, guests: guestsPerDay.get(date) ?? 0, visitors: visitorsPerDay.get(date)?.size ?? 0 };
  });

  // The last hours, one bar per UTC hour ("2026-12-20T05"), also the empty ones.
  const nowMs = ms(input.now);
  const hours = settings.hours ?? 0;
  const hourOf = (iso: string) => new Date(ms(iso) ?? 0).toISOString().slice(0, 13);
  const registeredPerHour = new Map<string, number>();
  const guestsPerHour = new Map<string, number>();
  for (const u of users) if (ms(u.createdAt) != null) add(u.kind === "guest" ? guestsPerHour : registeredPerHour, hourOf(u.createdAt));
  const hourly = nowMs == null || hours <= 0 ? [] : Array.from({ length: hours }, (_, i) => {
    const hour = new Date(nowMs - (hours - 1 - i) * HOUR_MS).toISOString().slice(0, 13);
    return { hour, registered: registeredPerHour.get(hour) ?? 0, guests: guestsPerHour.get(hour) ?? 0 };
  });

  // Usage in the window.
  const eventCounts = new Map<string, number>();
  const universityViews = new Map<string, number>();
  for (const e of inWindow) {
    add(eventCounts, e.event);
    if (e.event === "university_viewed" && typeof e.detail?.slug === "string") add(universityViews, e.detail.slug);
  }

  const joinedDay = (u: AdminUser) => utcDay(u.createdAt);
  const activeDay = (r: AdminUserRow) => utcDay(r.lastActiveAt);
  const guests = users.filter((u) => u.kind === "guest").length;

  return {
    tiles: {
      allUsers: users.length,
      registered: users.length - guests,
      google: users.filter((u) => u.kind === "google").length,
      guests,
      newToday: users.filter((u) => joinedDay(u) === today).length,
      newRecent: users.filter((u) => (joinedDay(u) ?? "") >= recentFrom).length,
      activeRecent: rows.filter((r) => (activeDay(r) ?? "") >= recentFrom).length,
      plansBuilt: real.length,
      demoCopies: profiles.length - real.length,
      advisorQuestions,
      countries: citizenship.size,
    },
    countries: {
      citizenship: ranked(citizenship, settings.topCountries),
      residence: ranked(residence, settings.topCountries),
      table,
      plans: real.length,
      noCountry,
    },
    daily,
    hourly,
    usage: {
      events: ranked(eventCounts, settings.topItems),
      universities: ranked(universityViews, settings.topItems),
      majors: ranked(majors, settings.topItems),
      wantedCountries: ranked(wanted, settings.topItems),
    },
    users: rows,
  };
}

export type UserFilter = "all" | "registered" | "guests";

/** The users table filter and email search (in the browser, over the loaded rows). */
export function filterUsers<T extends { kind: UserKind; email: string | null }>(rows: readonly T[], filter: UserFilter, query: string): T[] {
  const q = query.trim().toLowerCase();
  return rows.filter((row) => {
    if (filter === "registered" && row.kind === "guest") return false;
    if (filter === "guests" && row.kind !== "guest") return false;
    return !q || (row.email?.toLowerCase().includes(q) ?? false);
  });
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const two = (n: number) => String(n).padStart(2, "0");

/**
 * "2026-12-20T09:05:00Z" -> "20 Dec 2026, 09:05" (UTC). Written out by hand, not with Intl: Node and browsers
 * may format dates a little differently, and the table is drawn on both. Null when it is not a date.
 */
export function utcTime(iso: string | null | undefined): string | null {
  const value = ms(iso);
  if (value == null) return null;
  const d = new Date(value);
  return `${utcDate(d.toISOString())}, ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`;
}

/** "2026-12-20" or a full time -> "20 Dec 2026" (UTC). Null when it is not a date. */
export function utcDate(iso: string | null | undefined): string | null {
  const value = ms(iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T00:00:00Z` : iso);
  if (value == null) return null;
  const d = new Date(value);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
