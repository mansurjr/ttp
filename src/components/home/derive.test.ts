// Tests for the Home helpers (spec F22). The demo student starts at 3/6 (spec F22 "Done when").
import { describe, expect, it } from "vitest";
import type { DeadlineRow, UniversityCard } from "@/logic/evaluate";
import type { OpportunityPath, OpportunityResult } from "@/logic/opportunities";
import { bestPath, checklistItems, HOME_TIME_ZONE, partOfDay, smallestGap, upcomingDeadlines, type HomeItem } from "./derive";

const xray = (x: Partial<UniversityCard["xray"]>): UniversityCard["xray"] => ({
  gapToday: null, gapIfFunded: null, yearlyCost: null, costsComplete: true, tuitionWaived: false, ...x,
});

function item(o: {
  slug: string;
  name?: string;
  list?: UniversityCard["list"];
  gap?: { low: number; high: number } | null;
  complete?: boolean;
  next?: UniversityCard["nextDeadline"];
  deadlines?: DeadlineRow[];
}): HomeItem {
  return {
    record: { university: { slug: o.slug, name: o.name ?? o.slug.toUpperCase() }, deadlines: o.deadlines ?? [] },
    card: { list: o.list ?? "match", xray: xray({ gapToday: o.gap ?? null, costsComplete: o.complete ?? true }), nextDeadline: o.next ?? null },
  };
}

const next = (date: string, daysLeft: number, round = "regular"): UniversityCard["nextDeadline"] => ({ date, round, daysLeft, yearConfirmed: true, sourceId: null });

describe("partOfDay", () => {
  // Tashkent is UTC+5 all year.
  it("follows Tashkent time", () => {
    expect(partOfDay(HOME_TIME_ZONE, new Date("2026-12-19T04:00:00Z"))).toBe("morning"); // 09:00
    expect(partOfDay(HOME_TIME_ZONE, new Date("2026-12-19T08:00:00Z"))).toBe("afternoon"); // 13:00
    expect(partOfDay(HOME_TIME_ZONE, new Date("2026-12-19T14:00:00Z"))).toBe("evening"); // 19:00
    expect(partOfDay(HOME_TIME_ZONE, new Date("2026-12-19T21:00:00Z"))).toBe("evening"); // 02:00
  });
});

describe("smallestGap", () => {
  it("prefers a gap with all costs published over a smaller gap with missing costs", () => {
    const result = smallestGap([
      item({ slug: "mbzuai", gap: { low: 4_200_000, high: 4_200_000 }, complete: false }),
      item({ slug: "hkust", name: "The Hong Kong University of Science and Technology (HKUST)", gap: { low: 4_120_000, high: 4_500_000 } }),
      item({ slug: "mit", gap: { low: 8_980_000, high: 8_980_000 } }),
    ]);
    expect(result).toEqual({ slug: "hkust", name: "HKUST", gap: { low: 4_120_000, high: 4_500_000 }, atLeast: false });
  });

  it("falls back to an 'at least' gap when no match has all costs", () => {
    const result = smallestGap([item({ slug: "a", gap: { low: 100, high: 900 }, complete: false }), item({ slug: "b", gap: null })]);
    expect(result?.slug).toBe("a");
    expect(result?.atLeast).toBe(true);
  });

  it("returns null when no gap is known, never $0 (spec 1.6 rule 2)", () => {
    expect(smallestGap([item({ slug: "a", gap: null })])).toBeNull();
    expect(smallestGap([])).toBeNull();
  });
});

describe("upcomingDeadlines", () => {
  it("lists Matches and Not Yet, nearest first, at most five", () => {
    const rows = upcomingDeadlines([
      item({ slug: "mit", next: next("2027-01-04", 16) }),
      item({ slug: "nyuad", list: "not_yet", next: next("2027-01-01", 13, "early_decision_2") }),
      item({ slug: "skip", list: "not_fit", next: next("2026-12-20", 1) }),
      item({ slug: "nodate" }),
      item({ slug: "c", next: next("2027-02-01", 44) }),
      item({ slug: "d", next: next("2027-03-01", 72) }),
      item({ slug: "e", next: next("2027-04-01", 103) }),
      item({ slug: "f", next: next("2027-05-01", 133) }),
    ]);
    expect(rows.map((r) => r.slug)).toEqual(["nyuad", "mit", "c", "d", "e"]);
  });

  it("shows a time only when it was published (spec 4.5)", () => {
    const deadline: DeadlineRow = {
      id: "1", university_id: "u", entry_year: 2027, round: "regular", kind: "application", date: "2027-01-04",
      year_confirmed: true, time: "23:59:00", timezone: "ET", source_id: null,
    };
    const [withTime] = upcomingDeadlines([item({ slug: "mit", next: next("2027-01-04", 16), deadlines: [deadline] })]);
    expect(withTime.time).toBe("23:59");
    expect(withTime.timezone).toBe("ET");
    const [without] = upcomingDeadlines([item({ slug: "mit", next: next("2027-01-04", 16) })]);
    expect(without.time).toBeNull();
  });
});

describe("bestPath", () => {
  const path = (opened: number): OpportunityPath => ({ opened: Array.from({ length: opened }) } as unknown as OpportunityPath);
  const result = (paths: OpportunityPath[]): OpportunityResult => ({ today: { matches: 0, notYet: 0, groups: { 1: 0, 2: 0, 3: 0, 4: 0 } }, paths });

  it("is the first path only when it opens a program", () => {
    expect(bestPath(result([path(1), path(0)]))?.opened).toHaveLength(1);
    expect(bestPath(result([path(0)]))).toBeNull();
    expect(bestPath(null)).toBeNull();
  });
});

describe("checklistItems", () => {
  const demo = { basics: true, tests: true, budget: true, xrayOpened: false, advisorAnswers: 0, roadmapTasks: 0 };

  it("starts a freshly onboarded student at 3/6 (spec F22)", () => {
    const items = checklistItems(demo, "/universities/hkust");
    expect(items).toHaveLength(6);
    expect(items.filter((i) => i.done)).toHaveLength(3);
    expect(items.find((i) => i.key === "xray")).toEqual({ key: "xray", done: false, href: "/universities/hkust" });
  });

  it("ticks Cost X-Ray, advisor, and roadmap from real activity to reach 6/6", () => {
    expect(checklistItems({ ...demo, xrayOpened: true }, "/x").find((i) => i.key === "xray")?.done).toBe(true);
    expect(checklistItems(demo, "/x").find((i) => i.key === "advisor")).toEqual({ key: "advisor", done: false, href: "/advisor" });
    expect(checklistItems({ ...demo, advisorAnswers: 1 }, "/x").find((i) => i.key === "advisor")?.done).toBe(true);
    expect(checklistItems(demo, "/x").find((i) => i.key === "roadmap")).toEqual({ key: "roadmap", done: false, href: "/advisor" });
    expect(checklistItems({ ...demo, roadmapTasks: 2 }, "/x").find((i) => i.key === "roadmap")).toEqual({ key: "roadmap", done: true, href: "/advisor", doneHref: "/roadmap" });
    expect(checklistItems({ ...demo, xrayOpened: true, advisorAnswers: 1, roadmapTasks: 1 }, "/x").filter((i) => i.done)).toHaveLength(6);
  });
});

