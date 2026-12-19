// Pure helpers for the Matches screen (spec F5). Data in, result out: no database, no AI.
// They only read the card made by src/logic/evaluate.ts and the published rows. No new money math here.
import type { ProgramRow, StudentInput, UniversityCard, UniversityRecord } from "@/logic/evaluate";
import type { Blocker } from "@/logic/matching";

type Card = UniversityCard;
type Level = Card["level"]["level"];

// ---- Where You Stand (spec F5): published numbers only, never a percentage ----

export type SatStand = "above_range" | "inside_range" | "below_range" | "above_minimum" | "below_minimum" | "not_published" | "no_score";
export type EnglishStand = "above" | "meets" | "below" | "not_published" | "no_score";
export type FundingStand = "policy" | "competitive" | "unclear" | "none";

export interface Stand {
  sat: SatStand;
  english: EnglishStand;
  funding: FundingStand;
}

const ENGLISH_TYPES = ["ielts", "toefl_ibt_2026", "toefl_ibt_legacy", "duolingo"];

/** A missing score is "No score yet", never 0 (spec 1.6 rule 2). */
export function satStand(sat: number | undefined, record: Pick<UniversityRecord, "requirements">): SatStand {
  const req = record.requirements.find((r) => r.type === "sat_total");
  const hasRange = req?.range_low != null && req.range_high != null;
  const hasMinimum = req?.minimum != null;
  if (!req || (!hasRange && !hasMinimum)) return "not_published";
  if (sat == null) return "no_score";
  if (hasRange) {
    if (sat > Number(req.range_high)) return "above_range";
    return sat < Number(req.range_low) ? "below_range" : "inside_range";
  }
  return sat >= Number(req.minimum) ? "above_minimum" : "below_minimum";
}

/** The student's score on the same test and scale as the requirement (same rule as spec 4.1). */
function englishScoreFor(tests: StudentInput["tests"], type: string): number | undefined {
  if (type === "ielts") return tests.ielts;
  if (type === "toefl_ibt_2026") return tests.toefl?.scale === "1-6" ? tests.toefl.score : undefined;
  if (type === "toefl_ibt_legacy") return tests.toefl?.scale === "0-120" ? tests.toefl.score : undefined;
  if (type === "duolingo") return tests.duolingo;
  return undefined;
}

export function englishStand(tests: StudentInput["tests"], record: Pick<UniversityRecord, "requirements">): EnglishStand {
  const published = record.requirements.filter((r) => ENGLISH_TYPES.includes(r.type) && r.minimum != null);
  if (!published.length) return "not_published";
  const hasAny = tests.ielts != null || tests.toefl != null || tests.duolingo != null;
  if (!hasAny) return "no_score";
  const comparable = published
    .map((r) => ({ have: englishScoreFor(tests, r.type), minimum: Number(r.minimum) }))
    .filter((x): x is { have: number; minimum: number } => x.have != null);
  // The student's test has no published minimum here: we cannot compare scales.
  if (!comparable.length) return "not_published";
  if (comparable.some((x) => x.have > x.minimum)) return "above";
  return comparable.some((x) => x.have === x.minimum) ? "meets" : "below";
}

/** The most certain funding the student may still get. The family budget does not count. */
export function fundingStand(card: Pick<Card, "fundingBlocks">): FundingStand {
  const awards = card.fundingBlocks.filter((b) => b.status !== "assumed" && b.status !== "unavailable");
  if (awards.some((b) => b.certainty === "policy")) return "policy";
  if (awards.some((b) => b.certainty === "competitive")) return "competitive";
  return awards.length ? "unclear" : "none";
}

export function whereYouStand(tests: StudentInput["tests"], record: Pick<UniversityRecord, "requirements">, card: Pick<Card, "fundingBlocks">): Stand {
  return { sat: satStand(tests.sat, record), english: englishStand(tests, record), funding: fundingStand(card) };
}

// ---- Program (same choice as src/logic/evaluate.ts) ----

export function pickProgram(student: Pick<StudentInput, "majorGroup" | "secondMajorGroup">, programs: ProgramRow[]): { program: ProgramRow | null; fit: "same" | "related" | "other" } {
  const bachelor = programs.filter((p) => p.degree_level === "bachelor");
  const same = bachelor.find((p) => p.major_group === student.majorGroup);
  if (same) return { program: same, fit: "same" };
  const related = bachelor.find((p) => student.secondMajorGroup && p.major_group === student.secondMajorGroup);
  if (related) return { program: related, fit: "related" };
  return { program: bachelor[0] ?? null, fit: "other" };
}

// ---- Reasons and one warning (spec F5: "three short reasons, one warning") ----

export type Reason =
  | { code: "budget_covers" | "funding_policy" | "funding_competitive" }
  | { code: "sat_above_range" | "sat_inside_range" | "sat_above_minimum" }
  | { code: "english_above" | "english_meets" }
  | { code: "deadline_open"; days: number }
  | { code: "same_major" | "related_major"; program: string };

const MAX_REASONS = 3; // spec F5
// Display only: under 30 days the readiness part already drops (spec 4.2), so we say it out loud.
export const DEADLINE_SOON_DAYS = 30;

export function reasonsFor(card: Pick<Card, "money" | "nextDeadline">, stand: Stand, program: ReturnType<typeof pickProgram>): Reason[] {
  const out: Reason[] = [];
  // Money first: it is 35% of the score (spec 4.2).
  if (card.money.score === 100 && !card.money.provisional) out.push({ code: "budget_covers" });
  else if (stand.funding === "policy") out.push({ code: "funding_policy" });
  else if (stand.funding === "competitive") out.push({ code: "funding_competitive" });

  if (stand.sat === "above_range" || stand.sat === "inside_range" || stand.sat === "above_minimum") out.push({ code: `sat_${stand.sat}` });
  if (stand.english === "above" || stand.english === "meets") out.push({ code: `english_${stand.english}` });
  if (card.nextDeadline && card.nextDeadline.daysLeft >= DEADLINE_SOON_DAYS) out.push({ code: "deadline_open", days: card.nextDeadline.daysLeft });
  if (program.program && program.fit !== "other") out.push({ code: program.fit === "same" ? "same_major" : "related_major", program: program.program.name });
  return out.slice(0, MAX_REASONS);
}

export type CardWarning =
  | { kind: "logic"; code: string }
  | { kind: "costs_incomplete" }
  | { kind: "deadline_soon"; days: number };

/** The first warning from the matching rules; else one we can see on the card. */
export function warningFor(card: Pick<Card, "warnings" | "money" | "nextDeadline">, known: (code: string) => boolean): CardWarning | null {
  const fromLogic = card.warnings.find((w) => known(w.code));
  if (fromLogic) return { kind: "logic", code: fromLogic.code };
  if (card.nextDeadline && card.nextDeadline.daysLeft < DEADLINE_SOON_DAYS) return { kind: "deadline_soon", days: card.nextDeadline.daysLeft };
  if (card.money.provisional) return { kind: "costs_incomplete" };
  return null;
}

// ---- Lists and the list health check (spec F5, end of 2.3) ----

export function groupByList<T extends { card: Pick<Card, "list"> }>(items: T[]): Record<Card["list"], T[]> {
  const lists: Record<Card["list"], T[]> = { match: [], not_yet: [], not_fit: [], not_chosen: [] };
  for (const item of items) lists[item.card.list].push(item);
  return lists;
}

// Spec F5 health check: "Add at least 2 safer options."
export const MIN_MORE_ACCESSIBLE = 2;

export function listHealth(matches: { card: Pick<Card, "level"> }[]): { counts: Record<Level, number>; saferNeeded: number } {
  const counts: Record<Level, number> = { ambitious: 0, target: 0, more_accessible: 0 };
  for (const m of matches) counts[m.card.level.level] += 1;
  return { counts, saferNeeded: Math.max(0, MIN_MORE_ACCESSIBLE - counts.more_accessible) };
}

// ---- Score Targets (spec F5): every Not Yet becomes a goal ----

export interface ScoreTarget {
  /** "sat", "ielts", "toefl_ibt_2026", ... or "english" when the test is not named. */
  test: string;
  target: number | null;
  have: number | null;
  prep: "sat" | "english";
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null);

export function scoreTarget(blocker: Blocker): ScoreTarget | null {
  if (blocker.code === "sat_missing" || blocker.code === "sat_below_minimum") {
    return { test: "sat", target: num(blocker.target), have: num(blocker.have), prep: "sat" };
  }
  if (blocker.code === "english_missing" || blocker.code === "english_below_minimum") {
    const test = typeof blocker.test === "string" ? blocker.test : "english";
    return { test, target: num(blocker.target), have: num(blocker.have), prep: "english" };
  }
  return null;
}

/** "Mohamed bin Zayed University of Artificial Intelligence (MBZUAI)" → "MBZUAI". */
export function shortName(name: string): string {
  const match = /\(([^()]+)\)\s*$/.exec(name);
  return match ? match[1] : name;
}

/** Deadline row behind card.nextDeadline, for its official time (spec 4.5). */
export function deadlineRow(record: Pick<UniversityRecord, "deadlines">, next: Card["nextDeadline"]) {
  if (!next) return null;
  return record.deadlines.find((d) => d.kind === "application" && d.date === next.date && d.round === next.round) ?? null;
}

/** Currencies used by the yearly costs. Not USD means we show the rate date (spec F6). */
export function costCurrencies(record: Pick<UniversityRecord, "costs">): string[] {
  return [...new Set(record.costs.filter((c) => c.phase === "yearly" && c.currency !== "USD").map((c) => c.currency))];
}

/** The source of the main price on the card: tuition first, else the first published cost. */
export function costSourceId(record: Pick<UniversityRecord, "costs">): string | null {
  const tuition = record.costs.find((c) => c.category === "tuition" && c.source_id);
  return tuition?.source_id ?? record.costs.find((c) => c.source_id)?.source_id ?? null;
}
