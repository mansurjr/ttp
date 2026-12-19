// Insights dashboard math (spec 1.7: real users). Pure aggregation, privacy first.
import { describe, expect, it } from "vitest";
import { buildInsights, type InsightEvent, type InsightProfile } from "./insights";

const TODAY = "2026-12-19";
const ev = (event: string, date: string, visitor: string | null = "v1", detail: Record<string, unknown> | null = null): InsightEvent => ({
  event, createdAt: `${date}T10:00:00Z`, visitor, detail,
});
const profile = (p: Partial<InsightProfile>): InsightProfile => ({
  citizenship: "UZ", major: "computer_science", wantedCountries: ["US"], budgetUsd: 3000, isDemo: false, ...p,
});

describe("KPIs", () => {
  it("counts students, demos, plans, advisor questions and unique visitors", () => {
    const events = [
      ev("demo_started", TODAY, "a"), ev("demo_started", TODAY, "b"), ev("onboarding_done", TODAY, "c"),
      ev("advisor_question", TODAY, "a"), ev("advisor_question", TODAY, "a"), ev("university_viewed", TODAY, "d"),
    ];
    const result = buildInsights({ events, profiles: [profile({}), profile({ isDemo: true })], today: TODAY, days: 14 });
    expect(result.kpis).toEqual({ students: 2, ownProfiles: 1, demosStarted: 2, plansSubmitted: 1, advisorQuestions: 2, visitors: 4 });
  });
});

describe("Daily activity", () => {
  it("gives one point per day for the last N days, including days with no events", () => {
    const events = [ev("demo_started", "2026-12-17"), ev("university_viewed", "2026-12-19"), ev("university_viewed", "2026-12-19")];
    const result = buildInsights({ events, profiles: [], today: TODAY, days: 3 });
    expect(result.daily).toEqual([
      { date: "2026-12-17", events: 1 },
      { date: "2026-12-18", events: 0 },
      { date: "2026-12-19", events: 2 },
    ]);
  });
});

describe("Interests (privacy: groups under 3 students are hidden)", () => {
  it("counts wanted countries per student (ties in A-Z order) and hides small groups", () => {
    const profiles = [
      profile({ wantedCountries: ["US", "HK"] }), profile({ wantedCountries: ["US"] }), profile({ wantedCountries: ["US", "HK"] }),
      profile({ wantedCountries: ["HK", "AE"] }),
    ];
    const result = buildInsights({ events: [], profiles, today: TODAY, days: 7 });
    expect(result.interests.countries.items).toEqual([{ key: "HK", count: 3 }, { key: "US", count: 3 }]);
    expect(result.interests.countries.hiddenGroups).toBe(1); // AE has 1 student
  });

  it("leaves out demo copies: they hold the fictional demo student's answers, not a real student's", () => {
    const demo = () => profile({ isDemo: true, citizenship: "UZ", major: "computer_science", wantedCountries: ["US"] });
    const real = () => profile({ citizenship: "KZ", major: "business", wantedCountries: ["GB"] });
    const result = buildInsights({ events: [], profiles: [demo(), demo(), demo(), demo(), real(), real(), real()], today: TODAY, days: 7 });
    expect(result.interests.citizenships.items).toEqual([{ key: "KZ", count: 3 }]);
    expect(result.interests.majors.items).toEqual([{ key: "business", count: 3 }]);
    expect(result.interests.countries.items).toEqual([{ key: "GB", count: 3 }]);
    expect(result.interests.budgets.items).toEqual([{ key: "Under $5,000", count: 3 }]);
  });

  it("puts family budgets into USD ranges, never treating a missing budget as 0", () => {
    const profiles = [
      profile({ budgetUsd: 2000 }), profile({ budgetUsd: 3000 }), profile({ budgetUsd: 4500 }),
      profile({ budgetUsd: null }), profile({ budgetUsd: null }), profile({ budgetUsd: null }),
    ];
    const result = buildInsights({ events: [], profiles, today: TODAY, days: 7 });
    expect(result.interests.budgets.items).toEqual([{ key: "Under $5,000", count: 3 }]);
    expect(result.interests.budgets.notGiven).toBe(3);
  });

  it("ranks the most viewed universities by unique visitors", () => {
    const events = [
      ev("university_viewed", TODAY, "a", { slug: "hkust" }), ev("university_viewed", TODAY, "b", { slug: "hkust" }),
      ev("university_viewed", TODAY, "c", { slug: "hkust" }), ev("university_viewed", TODAY, "a", { slug: "hkust" }),
      ev("university_viewed", TODAY, "a", { slug: "mit" }),
    ];
    const result = buildInsights({ events, profiles: [], today: TODAY, days: 7 });
    expect(result.interests.universities.items).toEqual([{ key: "hkust", count: 3 }]);
  });
});
