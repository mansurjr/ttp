// Public live numbers (user decision, 20 Dec 2026): totals without the team and without small country groups.
import { describe, expect, it } from "vitest";
import type { AdminReport, AdminUserRow } from "./admin";
import { buildLiveStats } from "./live-stats";

const row = (id: string, p: Partial<AdminUserRow> = {}): AdminUserRow => ({
  id, joinedAt: "2026-12-19T10:00:00Z", kind: "google", email: `${id}@example.com`, citizenship: "UZ", residenceCountry: null,
  major: null, plan: "yes", advisorQuestions: 0, lastActiveAt: null, ...p,
});

const report = (users: AdminUserRow[], extra: Partial<AdminReport> = {}): AdminReport => ({
  tiles: { allUsers: 0, registered: 0, google: 0, guests: 0, newToday: 0, newRecent: 0, activeRecent: 0, plansBuilt: 0, demoCopies: 0, advisorQuestions: 0, countries: 0 },
  countries: {
    citizenship: [{ key: "UZ", count: 5 }, { key: "IN", count: 3 }, { key: "KZ", count: 1 }],
    residence: [],
    table: [{ code: "UZ", citizens: 5, residents: 0 }, { code: "IN", citizens: 3, residents: 0 }, { code: "KZ", citizens: 1, residents: 0 }, { code: "AE", citizens: 0, residents: 1 }],
    plans: 9,
    noCountry: 0,
  },
  daily: [
    { date: "2026-12-18", registered: 0, guests: 1, visitors: 4 },
    { date: "2026-12-19", registered: 2, guests: 0, visitors: 7 },
    { date: "2026-12-20", registered: 1, guests: 3, visitors: 9 },
  ],
  hourly: [],
  usage: { events: [], universities: [], majors: [], wantedCountries: [] },
  users,
  ...extra,
});

const team = { userIds: new Set(["admin-id"]), googleEmails: new Set(["owner@example.com"]) };

describe("buildLiveStats", () => {
  const users = [
    row("a", { joinedAt: "2026-12-19T08:00:00Z", advisorQuestions: 4 }),
    row("b", { kind: "email", plan: "no", advisorQuestions: 1 }),
    row("g", { kind: "guest", email: null, joinedAt: "2026-12-18T07:00:00Z", plan: "yes" }),
    row("d", { kind: "guest", email: null, plan: "demo" }),
    row("admin-id", { joinedAt: "2026-12-01T00:00:00Z", advisorQuestions: 50 }),
    row("o", { email: "Owner@Example.com", joinedAt: "2026-12-02T00:00:00Z", advisorQuestions: 30 }),
  ];
  const stats = buildLiveStats(report(users), team, { minGroup: 3, days: 2 });

  it("leaves the team out of every count, by id and by email in any case", () => {
    expect(stats.accounts).toBe(2);
    expect(stats.google).toBe(1);
    expect(stats.guests).toBe(2);
    expect(stats.advisorQuestions).toBe(5);
  });

  it("counts real plans only and starts on the first real account", () => {
    expect(stats.plans).toBe(2);
    expect(stats.since).toBe("2026-12-19");
  });

  it("names a country only from the minimum group and counts countries with a citizen", () => {
    expect(stats.topCountries).toEqual([{ key: "UZ", count: 5 }, { key: "IN", count: 3 }]);
    expect(stats.countries).toBe(3);
  });

  it("keeps the last days of sign-ups without visitors", () => {
    expect(stats.daily).toEqual([
      { date: "2026-12-19", registered: 2, guests: 0 },
      { date: "2026-12-20", registered: 1, guests: 3 },
    ]);
  });

  it("has no start day before the first account", () => {
    expect(buildLiveStats(report([]), team, { minGroup: 3, days: 2 }).since).toBeNull();
  });
});
