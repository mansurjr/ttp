// Insights dashboard math (spec 1.7: real users). Pure aggregation over anonymous events and profiles.
// Privacy: a group smaller than INSIGHTS_MIN_GROUP is never shown, and a missing budget is never counted as 0.
import { INSIGHTS_BUDGET_BOUNDS_USD, INSIGHTS_MIN_GROUP } from "@/config/insights";

export interface InsightEvent { event: string; createdAt: string; visitor: string | null; detail: Record<string, unknown> | null }
export interface InsightProfile { citizenship: string | null; major: string | null; wantedCountries: string[]; budgetUsd: number | null; isDemo: boolean }

export interface Group { items: { key: string; count: number }[]; hiddenGroups: number }

export interface Insights {
  kpis: { students: number; ownProfiles: number; demosStarted: number; plansSubmitted: number; advisorQuestions: number; visitors: number };
  daily: { date: string; events: number }[];
  interests: {
    countries: Group;
    majors: Group;
    citizenships: Group;
    budgets: Group & { notGiven: number };
    universities: Group;
    filters: Group;
  };
}

const DAY_MS = 86_400_000;
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/** Counts → visible groups (largest first), hiding the ones that are too small. */
function toGroup(counts: Map<string, number>): Group {
  const all = [...counts.entries()].map(([key, count]) => ({ key, count }));
  const items = all.filter((g) => g.count >= INSIGHTS_MIN_GROUP).sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
  return { items, hiddenGroups: all.length - items.length };
}

function add(counts: Map<string, number>, key: string | null | undefined, by = 1): void {
  if (key) counts.set(key, (counts.get(key) ?? 0) + by);
}

function budgetLabel(amount: number): string {
  const bounds = INSIGHTS_BUDGET_BOUNDS_USD;
  if (amount < bounds[0]) return `Under ${usd.format(bounds[0])}`;
  for (let i = 1; i < bounds.length; i++) {
    if (amount < bounds[i]) return `${usd.format(bounds[i - 1])} to ${usd.format(bounds[i])}`;
  }
  return `${usd.format(bounds[bounds.length - 1])} or more`;
}

/** Unique visitors per key, for events that carry a detail value (a slug, a filter name). */
function uniqueVisitorsBy(events: InsightEvent[], name: string, keysOf: (detail: Record<string, unknown>) => string[]): Map<string, number> {
  const seen = new Map<string, Set<string>>();
  for (const e of events) {
    if (e.event !== name || !e.detail) continue;
    for (const key of keysOf(e.detail)) {
      const set = seen.get(key) ?? new Set<string>();
      set.add(e.visitor ?? `anonymous-${e.createdAt}`);
      seen.set(key, set);
    }
  }
  return new Map([...seen.entries()].map(([key, set]) => [key, set.size]));
}

export function buildInsights(input: { events: InsightEvent[]; profiles: InsightProfile[]; today: string; days: number }): Insights {
  const { events, profiles } = input;
  const count = (name: string) => events.filter((e) => e.event === name).length;

  const end = Date.parse(`${input.today}T00:00:00Z`);
  const perDay = new Map<string, number>();
  for (const e of events) add(perDay, e.createdAt.slice(0, 10));
  const daily = Array.from({ length: input.days }, (_, i) => {
    const date = new Date(end - (input.days - 1 - i) * DAY_MS).toISOString().slice(0, 10);
    return { date, events: perDay.get(date) ?? 0 };
  });

  const countries = new Map<string, number>();
  const majors = new Map<string, number>();
  const citizenships = new Map<string, number>();
  const budgets = new Map<string, number>();
  let notGiven = 0;
  // Demo copies hold the fictional demo student's answers, so they say nothing about real interests.
  for (const p of profiles.filter((x) => !x.isDemo)) {
    for (const c of new Set(p.wantedCountries)) add(countries, c);
    add(majors, p.major);
    add(citizenships, p.citizenship);
    if (p.budgetUsd == null) notGiven++;
    else add(budgets, budgetLabel(p.budgetUsd));
  }

  return {
    kpis: {
      students: profiles.length,
      ownProfiles: profiles.filter((p) => !p.isDemo).length,
      demosStarted: count("demo_started"),
      plansSubmitted: count("onboarding_done"),
      advisorQuestions: count("advisor_question"),
      visitors: new Set(events.map((e) => e.visitor).filter(Boolean)).size,
    },
    daily,
    interests: {
      countries: toGroup(countries),
      majors: toGroup(majors),
      citizenships: toGroup(citizenships),
      budgets: { ...toGroup(budgets), notGiven },
      universities: toGroup(uniqueVisitorsBy(events, "university_viewed", (d) => (typeof d.slug === "string" ? [d.slug] : []))),
      filters: toGroup(uniqueVisitorsBy(events, "explorer_searched", (d) => Object.keys(d).filter((k) => d[k] != null && d[k] !== ""))),
    },
  };
}
