// Pure helpers for Home (spec F22). Data in, result out: no database, no AI.
// They only pick from the cards made by src/logic. No new money or date math here.
import { deadlineRow, shortName } from "@/components/matches/derive";
import type { DeadlineRow, UniversityCard, UniversityRow } from "@/logic/evaluate";
import type { Range } from "@/logic/funding";
import type { OpportunityPath, OpportunityResult } from "@/logic/opportunities";
import type { ChecklistFacts } from "@/services/home";

/** Our first users live in Central Asia, so the greeting follows Tashkent time (spec 1.5). */
export const HOME_TIME_ZONE = "Asia/Tashkent";
/** At most this many rows in the Deadlines list. Display only. */
export const HOME_DEADLINES = 5;

/** The parts of an evaluated university that Home reads. EvaluatedUniversity fits this shape. */
export interface HomeItem {
  record: { university: Pick<UniversityRow, "slug" | "name">; deadlines: DeadlineRow[] };
  card: Pick<UniversityCard, "list" | "xray" | "nextDeadline">;
}

// ---- Greeting ----

export type PartOfDay = "morning" | "afternoon" | "evening";

// Hours (0 to 23) where each part of the day starts. Before 5:00 is still evening.
const MORNING_FROM = 5;
const AFTERNOON_FROM = 12;
const EVENING_FROM = 18;

export function partOfDay(timeZone: string, now: Date = new Date()): PartOfDay {
  const hourPart = new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone }).formatToParts(now).find((p) => p.type === "hour");
  const hour = Number(hourPart?.value ?? 0);
  if (hour >= MORNING_FROM && hour < AFTERNOON_FROM) return "morning";
  if (hour >= AFTERNOON_FROM && hour < EVENING_FROM) return "afternoon";
  return "evening";
}

// ---- Plan cards ----

export interface SmallestGap {
  slug: string;
  name: string;
  gap: Range;
  /** Some costs are not published, so the real gap can be bigger (spec F6: "at least"). */
  atLeast: boolean;
}

/**
 * The match with the smallest gap today. Matches with all costs published come first: a gap with missing
 * costs can look small only because a cost is missing (spec 1.6 rule 2). null = no gap is known.
 */
export function smallestGap(matches: HomeItem[]): SmallestGap | null {
  const known = matches.filter((m) => m.card.xray.gapToday);
  const complete = known.filter((m) => m.card.xray.costsComplete);
  const pool = complete.length ? complete : known;
  let best: HomeItem | null = null;
  for (const m of pool) {
    const gap = m.card.xray.gapToday!;
    const top = best?.card.xray.gapToday;
    if (!top || gap.high < top.high || (gap.high === top.high && gap.low < top.low)) best = m;
  }
  if (!best || !best.card.xray.gapToday) return null;
  return {
    slug: best.record.university.slug,
    name: shortName(best.record.university.name),
    gap: best.card.xray.gapToday,
    atLeast: !best.card.xray.costsComplete,
  };
}

/** The best path only if it opens a program for this start year, the same rule as the Next Best Move page. */
export function bestPath(result: OpportunityResult | null): OpportunityPath | null {
  const first = result?.paths[0];
  return first && first.opened.length ? first : null;
}

// ---- Deadlines ----

export interface PlannerRow {
  slug: string;
  name: string;
  date: string;
  round: string;
  daysLeft: number;
  yearConfirmed: boolean;
  /** Only when officially published (spec 4.5). */
  time: string | null;
  timezone: string | null;
}

/** The next open deadline of each university in Matches and Not Yet, nearest first. */
export function upcomingDeadlines(items: HomeItem[], limit: number = HOME_DEADLINES): PlannerRow[] {
  return items
    .filter((i) => (i.card.list === "match" || i.card.list === "not_yet") && i.card.nextDeadline && i.card.nextDeadline.daysLeft >= 0)
    .map((i) => {
      const next = i.card.nextDeadline!;
      const row = deadlineRow(i.record, next);
      return {
        slug: i.record.university.slug,
        name: i.record.university.name,
        date: next.date,
        round: next.round,
        daysLeft: next.daysLeft,
        yearConfirmed: next.yearConfirmed,
        time: row?.time ? row.time.slice(0, 5) : null,
        timezone: row?.time ? row.timezone : null,
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name))
    .slice(0, limit);
}

// ---- Getting started ----

export type ChecklistKey = "basics" | "tests" | "budget" | "xray" | "advisor" | "roadmap";

export interface ChecklistItem {
  key: ChecklistKey;
  done: boolean;
  /** Where "Start" goes. null = the screen is not built yet. */
  href: string | null;
  /** Optional link shown even when done (e.g. managing saved roadmap tasks). */
  doneHref?: string | null;
}

/** The six Getting Started items of spec F22, all ticked automatically from real saved student data. */
export function checklistItems(facts: ChecklistFacts, xrayHref: string): ChecklistItem[] {
  return [
    { key: "basics", done: facts.basics, href: "/start" },
    { key: "tests", done: facts.tests, href: "/start" },
    { key: "budget", done: facts.budget, href: "/start" },
    { key: "xray", done: facts.xrayOpened, href: xrayHref },
    { key: "advisor", done: facts.advisorAnswers > 0, href: "/advisor" },
    { key: "roadmap", done: facts.roadmapTasks > 0, href: "/advisor", ...(facts.roadmapTasks > 0 ? { doneHref: "/roadmap" } : {}) },
  ];
}
