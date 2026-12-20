// Admin panel math (user decision, 20 Dec 2026). Pure aggregation over users, profiles and usage events.
import { describe, expect, it } from "vitest";
import { buildAdminReport, filterUsers, userKind, utcDate, utcTime, type AdminEvent, type AdminProfile, type AdminUser } from "./admin";

const TODAY = "2026-12-20";
const SETTINGS = { days: 30, recentDays: 7, topCountries: 15, topItems: 10 };

const user = (id: string, p: Partial<AdminUser> = {}): AdminUser => ({
  id, email: `${id}@example.com`, createdAt: "2026-12-01T10:00:00Z", lastSignInAt: null, kind: "email", visitor: `v-${id}`, ...p,
});
const profile = (userId: string, p: Partial<AdminProfile> = {}): AdminProfile => ({
  userId, profileId: `p-${userId}`, citizenship: "UZ", residenceCountry: "UZ", major: "computer_science",
  wantedCountries: ["US"], isDemo: false, updatedAt: null, ...p,
});
const ev = (event: string, createdAt: string, visitor: string | null, detail: Record<string, unknown> | null = null): AdminEvent => ({
  event, createdAt, visitor, detail,
});

const report = (input: { users?: AdminUser[]; profiles?: AdminProfile[]; events?: AdminEvent[] }) =>
  buildAdminReport({ users: [], profiles: [], events: [], today: TODAY, settings: SETTINGS, ...input });

describe("userKind", () => {
  it("anonymous is a guest, a Google identity is Google, the rest is Email", () => {
    expect(userKind({ isAnonymous: true, providers: [] })).toBe("guest");
    expect(userKind({ isAnonymous: true, providers: ["google"] })).toBe("guest");
    expect(userKind({ isAnonymous: false, providers: ["email", "google"] })).toBe("google");
    expect(userKind({ isAnonymous: false, providers: ["email"] })).toBe("email");
    expect(userKind({ isAnonymous: false, providers: [] })).toBe("email");
  });
});

describe("tiles", () => {
  it("counts users by kind, new and active users, plans, demo copies and advisor questions", () => {
    const users = [
      user("a", { createdAt: "2026-12-20T08:00:00Z" }),
      user("b", { kind: "google", createdAt: "2026-12-14T23:59:00Z" }),
      user("c", { kind: "guest", email: null, createdAt: "2026-12-13T23:59:00Z", lastSignInAt: "2026-12-19T09:00:00Z" }),
      user("d", { kind: "guest", email: null, createdAt: "2026-11-01T10:00:00Z" }),
    ];
    const profiles = [profile("a"), profile("b"), profile("d", { isDemo: true })];
    const events = [
      ev("university_viewed", "2026-12-18T10:00:00Z", "v-d"), ev("university_viewed", "2026-12-18T10:00:00Z", null),
      ev("advisor_question", "2026-12-18T11:00:00Z", "v-d"), ev("advisor_question", "2026-12-18T11:05:00Z", "v-d"),
      ev("advisor_question", "2026-12-20T09:00:00Z", null),
      // The first day of the 30-day window counts, the day before it does not.
      ev("advisor_question", "2026-11-21T00:00:00Z", "v-b"), ev("advisor_question", "2026-11-21T23:59:00Z", "v-b"),
      ev("advisor_question", "2026-11-20T23:59:59Z", "v-b"),
    ];
    expect(report({ users, profiles, events }).tiles).toEqual({
      allUsers: 4, registered: 2, google: 1, guests: 2,
      countries: 1, // a and b are both UZ; d is a demo copy
      newToday: 1,
      newRecent: 2, // a and b; c joined the day before the 7-day window
      activeRecent: 2, // c signed in, d visited a page; a and b did nothing recorded
      plansBuilt: 2, demoCopies: 1,
      advisorQuestions: 5,
    });
  });

  it("an empty server gives zeros, not errors", () => {
    const empty = report({});
    expect(Object.values(empty.tiles).every((n) => n === 0)).toBe(true);
    expect(empty.users).toEqual([]);
    expect(empty.countries.table).toEqual([]);
    expect(empty.daily).toHaveLength(30);
  });
});

describe("advisor questions", () => {
  it("come from the advisor_question events only, so an AI report (also counted in ai_usage) is not one", () => {
    const users = [user("a"), user("b"), user("c", { kind: "guest", email: null })];
    const events = [
      ev("advisor_question", "2026-12-19T10:00:00Z", "v-a"), ev("advisor_question", "2026-12-20T10:00:00Z", "v-a"),
      ev("advisor_question", "2026-12-20T11:00:00Z", "v-c"),
      ev("advisor_question", "2026-12-20T12:00:00Z", null), // no session: in the total, not in a row
      ev("report_opened", "2026-12-20T10:00:00Z", "v-b"), ev("report_opened", "2026-12-20T10:01:00Z", "v-b"),
      ev("advisor_question", "2026-11-01T10:00:00Z", "v-b"), // before the window
    ];
    const result = report({ users, events });
    expect(result.tiles.advisorQuestions).toBe(4);
    expect(Object.fromEntries(result.users.map((r) => [r.id, r.advisorQuestions]))).toEqual({ a: 2, b: 0, c: 1 });
    // The tile and "Top pages and actions" give the same number.
    expect(result.usage.events.find((e) => e.key === "advisor_question")?.count).toBe(4);
  });
});

describe("countries", () => {
  it("counts own plans only, largest first with ties A to Z, and lists every country in the table", () => {
    const profiles = [
      profile("a", { citizenship: "UZ", residenceCountry: "KZ" }),
      profile("b", { citizenship: "UZ", residenceCountry: "UZ" }),
      profile("c", { citizenship: "KZ", residenceCountry: null }),
      profile("d", { citizenship: "AF", residenceCountry: null }),
      profile("e", { citizenship: null, residenceCountry: "TR" }),
      profile("f", { citizenship: "US", residenceCountry: "US", isDemo: true }),
    ];
    const { countries } = report({ profiles });
    expect(countries.citizenship).toEqual([{ key: "UZ", count: 2 }, { key: "AF", count: 1 }, { key: "KZ", count: 1 }]);
    expect(countries.residence).toEqual([{ key: "KZ", count: 1 }, { key: "TR", count: 1 }, { key: "UZ", count: 1 }]);
    expect(countries.table).toEqual([
      { code: "UZ", citizens: 2, residents: 1 },
      { code: "KZ", citizens: 1, residents: 1 },
      { code: "AF", citizens: 1, residents: 0 },
      { code: "TR", citizens: 0, residents: 1 },
    ]);
    expect(countries.plans).toBe(5);
    expect(countries.noCountry).toBe(1);
  });

  it("the charts stop at the top 15, the table keeps all", () => {
    const codes = Array.from({ length: 20 }, (_, i) => `A${String.fromCharCode(65 + i)}`);
    const { countries } = report({ profiles: codes.map((code, i) => profile(`u${i}`, { citizenship: code, residenceCountry: code })) });
    expect(countries.citizenship).toHaveLength(15);
    expect(countries.table).toHaveLength(20);
  });
});

describe("growth", () => {
  it("gives every day of the window, with new registered users, new guests and unique visitors", () => {
    const users = [
      user("a", { createdAt: "2026-12-20T01:00:00+00:00" }),
      user("b", { kind: "guest", email: null, createdAt: "2026-12-20T02:00:00Z" }),
      user("c", { kind: "guest", email: null, createdAt: "2026-12-19T23:00:00Z" }),
      user("old", { createdAt: "2026-10-01T00:00:00Z" }),
    ];
    const events = [
      ev("matches_opened", "2026-12-20T05:00:00Z", "v-a"), ev("university_viewed", "2026-12-20T06:00:00Z", "v-a"),
      ev("university_viewed", "2026-12-20T07:00:00Z", "v-b"), ev("university_viewed", "2026-12-20T07:00:00Z", null),
      ev("matches_opened", "2026-12-19T07:00:00Z", "v-a"),
    ];
    const { daily } = report({ users, events });
    expect(daily).toHaveLength(30);
    expect(daily[0].date).toBe("2026-11-21");
    expect(daily.at(-2)).toEqual({ date: "2026-12-19", registered: 0, guests: 1, visitors: 1 });
    expect(daily.at(-1)).toEqual({ date: "2026-12-20", registered: 1, guests: 1, visitors: 2 });
    expect(daily.slice(0, 28).every((d) => d.registered + d.guests + d.visitors === 0)).toBe(true);
  });
});

describe("usage", () => {
  it("ranks events, viewed universities, majors and wanted countries (each country once per plan)", () => {
    const events = [
      ev("university_viewed", "2026-12-20T05:00:00Z", "v1", { slug: "mit" }),
      ev("university_viewed", "2026-12-20T05:00:00Z", "v1", { slug: "mit" }),
      ev("university_viewed", "2026-12-20T05:00:00Z", "v2", { slug: "nyu" }),
      ev("university_viewed", "2026-12-20T05:00:00Z", "v2", null),
      ev("matches_opened", "2026-12-20T05:00:00Z", "v2"),
      ev("matches_opened", "2026-11-01T05:00:00Z", "v2"), // before the window
    ];
    const profiles = [
      profile("a", { major: "business", wantedCountries: ["US", "US", "HK"] }),
      profile("b", { major: "business", wantedCountries: ["HK"] }),
      profile("c", { major: null, wantedCountries: [] }),
      profile("d", { major: "law", wantedCountries: ["GB"], isDemo: true }),
    ];
    const { usage } = report({ events, profiles });
    expect(usage.events).toEqual([{ key: "university_viewed", count: 4 }, { key: "matches_opened", count: 1 }]);
    expect(usage.universities).toEqual([{ key: "mit", count: 2 }, { key: "nyu", count: 1 }]);
    expect(usage.majors).toEqual([{ key: "business", count: 2 }]);
    expect(usage.wantedCountries).toEqual([{ key: "HK", count: 2 }, { key: "US", count: 1 }]);
  });
});

describe("users table rows", () => {
  it("newest first, no email for guests, a demo copy's answers left out, advisor questions per user", () => {
    const users = [
      user("old", { createdAt: "2026-11-01T10:00:00Z", lastSignInAt: "2026-12-01T10:00:00Z" }),
      user("guest", { kind: "guest", email: "leftover@example.com", createdAt: "2026-12-19T10:00:00Z" }),
      user("new", { kind: "google", createdAt: "2026-12-20T10:00:00Z" }),
    ];
    const profiles = [
      profile("old", { citizenship: "KZ", residenceCountry: "KZ", major: "law", updatedAt: "2026-12-10T10:00:00Z" }),
      profile("guest", { isDemo: true, citizenship: "US" }),
    ];
    const events = [
      ev("matches_opened", "2026-12-18T12:00:00.123456+00:00", "v-old"), ev("matches_opened", "2026-12-17T12:00:00Z", "v-old"),
      ...Array.from({ length: 5 }, (_, i) => ev("advisor_question", `2026-12-1${i}T08:00:00Z`, "v-old")),
    ];
    const { users: rows } = report({ users, profiles, events });
    expect(rows.map((r) => r.id)).toEqual(["new", "guest", "old"]);
    expect(rows[0]).toMatchObject({ kind: "google", email: "new@example.com", plan: "no", citizenship: null, advisorQuestions: 0, lastActiveAt: null });
    expect(rows[1]).toMatchObject({ kind: "guest", email: null, plan: "demo", citizenship: null, major: null });
    // The latest of the sign-in, the last event and the last plan save.
    expect(rows[2]).toMatchObject({
      email: "old@example.com", plan: "yes", citizenship: "KZ", residenceCountry: "KZ", major: "law", advisorQuestions: 5,
      lastActiveAt: "2026-12-18T12:00:00.123Z",
    });
  });
});

describe("filterUsers", () => {
  const rows = [
    { kind: "email" as const, email: "Aziza@Example.com" },
    { kind: "google" as const, email: "timur@gmail.com" },
    { kind: "guest" as const, email: null },
  ];

  it("filters by kind", () => {
    expect(filterUsers(rows, "all", "")).toHaveLength(3);
    expect(filterUsers(rows, "registered", "").map((r) => r.kind)).toEqual(["email", "google"]);
    expect(filterUsers(rows, "guests", "").map((r) => r.kind)).toEqual(["guest"]);
  });

  it("searches emails without case; a search leaves guests out", () => {
    expect(filterUsers(rows, "all", "  aziza@ ")).toEqual([rows[0]]);
    expect(filterUsers(rows, "all", "GMAIL")).toEqual([rows[1]]);
    expect(filterUsers(rows, "guests", "a")).toEqual([]);
    expect(filterUsers(rows, "registered", "nobody")).toEqual([]);
  });

  it("does not change the rows it is given", () => {
    const copy = structuredClone(rows);
    filterUsers(rows, "guests", "x");
    expect(rows).toEqual(copy);
  });
});

describe("utcTime", () => {
  it("writes a UTC date and time the same way on the server and in the browser", () => {
    expect(utcTime("2026-12-20T09:05:00Z")).toBe("20 Dec 2026, 09:05");
    expect(utcTime("2026-01-03T23:59:59.999999+00:00")).toBe("3 Jan 2026, 23:59");
    expect(utcTime("2026-06-01T02:00:00+05:00")).toBe("31 May 2026, 21:00");
  });

  it("gives null for a missing or broken date", () => {
    expect(utcTime(null)).toBeNull();
    expect(utcTime(undefined)).toBeNull();
    expect(utcTime("")).toBeNull();
    expect(utcTime("soon")).toBeNull();
  });
});

describe("utcDate", () => {
  it("writes a day or the UTC day of a time", () => {
    expect(utcDate("2026-12-20")).toBe("20 Dec 2026");
    expect(utcDate("2026-12-20T23:30:00-02:00")).toBe("21 Dec 2026");
    expect(utcDate("2026-13-40")).toBeNull();
    expect(utcDate(null)).toBeNull();
  });
});

describe("since launch", () => {
  it("counts Google accounts, citizenship countries and new accounts per UTC hour up to now", () => {
    const users = [
      user("a", { kind: "google", createdAt: "2026-12-20T04:10:00Z" }),
      user("b", { kind: "google", createdAt: "2026-12-20T04:50:00Z" }),
      user("c", { kind: "guest", email: null, createdAt: "2026-12-20T02:00:00Z" }),
      user("d", { createdAt: "2026-12-17T09:00:00Z" }),
    ];
    const profiles = [profile("a", { citizenship: "UZ" }), profile("b", { citizenship: "IN" }), profile("d", { citizenship: "UZ" })];
    const r = buildAdminReport({
      users, profiles, events: [], today: TODAY, now: "2026-12-20T05:30:00Z", settings: { ...SETTINGS, hours: 4 },
    });
    expect(r.tiles.google).toBe(2);
    expect(r.tiles.countries).toBe(2);
    expect(r.hourly).toEqual([
      { hour: "2026-12-20T02", registered: 0, guests: 1 },
      { hour: "2026-12-20T03", registered: 0, guests: 0 },
      { hour: "2026-12-20T04", registered: 2, guests: 0 },
      { hour: "2026-12-20T05", registered: 0, guests: 0 },
    ]);
  });

  it("has no hourly bars without the read time", () => {
    expect(report({ users: [user("a")] }).hourly).toEqual([]);
  });
});
