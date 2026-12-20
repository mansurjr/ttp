// Opportunity Engine (spec 2.4, F29): "What should I change to get more real options?"
// Pure code. No new math: it runs the same matching, funding and Cost X-Ray code (evaluateUniversity)
// again with one value changed, on a copy of the profile. The saved profile is never changed.
import { OPPORTUNITY_ENGINE } from "@/config/settings";
import type { AwardCheck } from "./eligibility";
import { evaluateUniversity, isRequestedMatch, type DeadlineRow, type StudentInput, type UniversityCard, type UniversityRecord } from "./evaluate";
import { costXray, type FundingBlock } from "./funding";
import type { Blocker } from "./matching";

const { minDaysForScorePath, effortPoints } = OPPORTUNITY_ENGINE;

// Test scales, not product settings.
const SAT_MAX = 1600;
const IELTS_MAX = 9;
const IELTS_STEP = 0.5;
const SAT_STEPS = [
  { delta: 25, effort: effortPoints.sat25 },
  { delta: 50, effort: effortPoints.sat50 },
  { delta: 100, effort: effortPoints.sat100 },
] as const;
const ENGLISH_TYPES = ["ielts", "toefl_ibt_2026", "toefl_ibt_legacy", "duolingo", "step"];
const DAY_MS = 86_400_000;

// ---- Output ----

/** Spec 2.4 "Funding groups": 1 within reach by policy, 2 only if you win, 3 gap remains, 4 cost not confirmed. */
export type FundingGroup = 1 | 2 | 3 | 4;
export type PathKind = "scores" | "countries" | "timing" | "program";

export type Change =
  | { kind: "sat"; from: number; to: number }
  | { kind: "ielts"; from: number; to: number }
  | { kind: "country"; add: string; name: string }
  | { kind: "year"; from: number; to: number }
  | { kind: "major"; from: string | null; to: string };

export interface PathDeadline {
  date: string;
  round: string;
  daysLeft: number;
  yearConfirmed: boolean;
  /** Only when officially published (spec 4.5). */
  time: string | null;
  timezone: string | null;
  sourceId: string | null;
}

export type ConfirmedFact =
  | { code: "sat_minimum"; minimum: number; have: number; sourceId: string | null }
  | { code: "sat_range"; low: number; high: number; have: number; sourceId: string | null }
  | { code: "sat_optional"; sourceId: string | null }
  | { code: "english_minimum"; test: string; minimum: number; have: number; sourceId: string | null };

/** Codes: living_costs, costs, english_rule, deadline_year, award_citizenship, rule_unknown, or a matching warning code. */
export interface NotConfirmedFact {
  code: string;
  detail?: string;
}

export interface FundingOption {
  id: string;
  name: string;
  kind: "waiver" | FundingBlock["amount"]["kind"];
  /** Fixed awards only, in US cents. null = amount not published. */
  cents: number | null;
  certainty: FundingBlock["certainty"];
  eligibility: AwardCheck["result"];
  openToMyCitizenship: AwardCheck["openToMyCitizenship"];
  sourceId: string | null;
}

export interface OpenedProgram {
  slug: string;
  name: string;
  countryCode: string;
  country: string;
  programId: string | null;
  programName: string | null;
  from: "not_yet" | "not_chosen" | "not_fit";
  group: FundingGroup;
  /** "Full need": the university decides the family's share (spec 2.4 group 1 note). */
  decidedByUniversity: boolean;
  tuitionWaived: boolean;
  deadline: PathDeadline | null;
  /** When no date is published for this start year: the last cycle's date, labelled "Last cycle" (spec 2.4 C). */
  lastCycle: PathDeadline | null;
  funding: FundingOption[];
  confirmed: ConfirmedFact[];
  notConfirmed: NotConfirmedFact[];
}

export interface WaitingProgram {
  slug: string;
  name: string;
  countryCode: string;
  country: string;
  blockers: Blocker[];
}

export interface OpportunityPath {
  id: string;
  kind: PathKind;
  change: Change;
  effort: number;
  /** Moved into Matches for this start year. */
  opened: OpenedProgram[];
  /** Would move into Matches, but the deadline is too close for a new score (spec 2.4 step 8). */
  tooLate: OpenedProgram[];
  /** New in Not Yet: now in the student's countries, but a requirement is still missing. */
  newNotYet: WaitingProgram[];
  /** Would meet the rules after this change, but the country is not chosen yet (spec 8.4 test 27). */
  blockedByCountry: WaitingProgram[];
  groups: Record<FundingGroup, number>;
  /** The earliest deadline among the opened programs. */
  deadline: PathDeadline | null;
  /** True when the change opens no program now or for a later start year (spec 2.4). */
  opensNothing: boolean;
}

export interface OpportunityResult {
  today: { matches: number; notYet: number; groups: Record<FundingGroup, number> };
  paths: OpportunityPath[];
}

// ---- Funding group ----

/** A program is never called affordable only because a competitive award exists (spec 2.4). */
export function fundingGroup(card: UniversityCard): FundingGroup {
  const { costsComplete, gapIfFunded } = card.xray;
  if (!costsComplete || gapIfFunded == null) return 4;
  if ("decidedByUniversity" in gapIfFunded) return gapIfFunded.certainty === "policy" ? 1 : 2;
  // Family money plus awards with published policy funding only (certainty 0.9 in spec 4.3).
  const byPolicy = card.fundingBlocks.filter((b) => b.status !== "unavailable" && (b.status === "assumed" || b.certainty === "policy"));
  const policyGap = costXray({ costs: card.costLines, blocks: byPolicy }).gapIfFunded;
  if ("high" in policyGap && policyGap.high === 0) return 1;
  return gapIfFunded.high === 0 ? 2 : 3;
}

const emptyGroups = (): Record<FundingGroup, number> => ({ 1: 0, 2: 0, 3: 0, 4: 0 });

// ---- Scenarios (spec 2.4 table) ----

interface Scenario {
  id: string;
  kind: PathKind;
  change: Change;
  effort: number;
  /** Days a score path needs before the deadline. 0 = no time check. */
  minDays: number;
  student: StudentInput;
}

function scenarios(student: StudentInput, records: UniversityRecord[]): Scenario[] {
  const list: Scenario[] = [];
  const { sat, ielts } = student.tests;

  // A. Scores, only for tests the student has taken.
  if (sat != null) {
    const seen = new Set<number>();
    for (const step of SAT_STEPS) {
      const to = Math.min(SAT_MAX, sat + step.delta);
      if (to <= sat || seen.has(to)) continue;
      seen.add(to);
      list.push({
        id: `sat_${step.delta}`, kind: "scores", change: { kind: "sat", from: sat, to }, effort: step.effort,
        minDays: minDaysForScorePath.sat, student: { ...student, tests: { ...student.tests, sat: to } },
      });
    }
  }
  if (ielts != null) {
    const to = Math.min(IELTS_MAX, Math.round((ielts + IELTS_STEP) * 10) / 10);
    if (to > ielts) {
      list.push({
        id: "ielts_05", kind: "scores", change: { kind: "ielts", from: ielts, to }, effort: effortPoints.ielts05,
        minDays: minDaysForScorePath.ielts, student: { ...student, tests: { ...student.tests, ielts: to } },
      });
    }
  }

  // B. Countries. Never an avoided one. An empty wanted list already means "every country".
  if (student.wantedCountries.length) {
    const names = new Map(records.map((r) => [r.university.country_code, r.university.country]));
    const codes = [...names.keys()].filter((c) => !student.wantedCountries.includes(c) && !student.avoidedCountries.includes(c)).sort();
    for (const code of codes) {
      list.push({
        id: `country_${code}`, kind: "countries", change: { kind: "country", add: code, name: names.get(code) ?? code },
        effort: effortPoints.addCountry, minDays: 0, student: { ...student, wantedCountries: [...student.wantedCountries, code] },
      });
    }
  }

  // C. Timing: the next start year.
  const nextYear = student.entryYear + 1;
  list.push({
    id: "year_next", kind: "timing", change: { kind: "year", from: student.entryYear, to: nextYear },
    effort: effortPoints.nextYear, minDays: 0, student: { ...student, entryYear: nextYear },
  });

  // D. Program path: the second-choice major, if it is different.
  const second = student.secondMajorGroup;
  if (second && second !== student.majorGroup) {
    list.push({
      id: `major_${second}`, kind: "program", change: { kind: "major", from: student.majorGroup, to: second },
      effort: effortPoints.relatedMajor, minDays: 0, student: { ...student, majorGroup: second, secondMajorGroup: student.majorGroup },
    });
  }
  return list;
}

// ---- One program ----

const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);

function toDeadline(d: DeadlineRow, today: string): PathDeadline {
  return { date: d.date, round: d.round, daysLeft: daysBetween(today, d.date), yearConfirmed: d.year_confirmed, time: d.time, timezone: d.timezone, sourceId: d.source_id };
}

const byDate = (a: DeadlineRow, b: DeadlineRow) => a.date.localeCompare(b.date) || a.round.localeCompare(b.round);

/** Open application deadlines for the start year, earliest first (spec 2.4 step 7). */
function openDeadlines(record: UniversityRecord, entryYear: number, today: string): DeadlineRow[] {
  return record.deadlines.filter((d) => d.kind === "application" && d.entry_year === entryYear && d.date >= today).sort(byDate);
}

function lastCycleDeadline(record: UniversityRecord, entryYear: number, today: string): PathDeadline | null {
  const past = record.deadlines.filter((d) => d.kind === "application" && d.entry_year != null && d.entry_year < entryYear).sort(byDate);
  const last = past[past.length - 1];
  return last ? toDeadline(last, today) : null;
}

function programName(student: StudentInput, record: UniversityRecord): string | null {
  const bachelor = record.programs.filter((p) => p.degree_level === "bachelor");
  const program = bachelor.find((p) => p.major_group === student.majorGroup)
    ?? bachelor.find((p) => student.secondMajorGroup != null && p.major_group === student.secondMajorGroup)
    ?? bachelor[0];
  return program?.name ?? null;
}

function fundingOptions(record: UniversityRecord, card: UniversityCard): FundingOption[] {
  return record.scholarships.flatMap((s) => {
    const block = card.fundingBlocks.find((b) => b.id === s.id);
    const award = card.awards.find((a) => a.id === s.id);
    if (!block || !award || block.status === "unavailable") return [];
    return [{
      id: s.id,
      name: s.name,
      kind: s.type === "tuition_waiver" ? "waiver" : block.amount.kind,
      cents: block.amount.kind === "fixed" && s.amount_max != null ? block.amount.cents : null,
      certainty: s.certainty,
      eligibility: award.check.result,
      openToMyCitizenship: award.check.openToMyCitizenship,
      sourceId: s.source_id,
    }];
  });
}

function englishHave(student: StudentInput, type: string): number | undefined {
  const t = student.tests;
  if (type === "ielts") return t.ielts;
  if (type === "toefl_ibt_2026") return t.toefl?.scale === "1-6" ? t.toefl.score : undefined;
  if (type === "toefl_ibt_legacy") return t.toefl?.scale === "0-120" ? t.toefl.score : undefined;
  if (type === "duolingo") return t.duolingo;
  return undefined;
}

/** The "Confirmed / Not confirmed" line of a card (spec 2.4 screen). */
function facts(student: StudentInput, record: UniversityRecord, card: UniversityCard, deadline: PathDeadline | null, funding: FundingOption[]) {
  const confirmed: ConfirmedFact[] = [];
  const notConfirmed: NotConfirmedFact[] = [];

  const sat = record.requirements.find((r) => r.type === "sat_total");
  const have = student.tests.sat;
  if (sat && (sat.policy === "optional" || sat.policy === "not_used")) confirmed.push({ code: "sat_optional", sourceId: sat.source_id });
  else if (sat && have != null && sat.minimum != null && have >= sat.minimum) confirmed.push({ code: "sat_minimum", minimum: sat.minimum, have, sourceId: sat.source_id });
  else if (sat && have != null && sat.range_low != null && sat.range_high != null) confirmed.push({ code: "sat_range", low: sat.range_low, high: sat.range_high, have, sourceId: sat.source_id });

  const english = record.requirements.filter((r) => ENGLISH_TYPES.includes(r.type));
  for (const r of english) {
    const score = englishHave(student, r.type);
    if (r.policy === "required" && r.minimum != null && score != null && score >= r.minimum) {
      confirmed.push({ code: "english_minimum", test: r.type, minimum: r.minimum, have: score, sourceId: r.source_id });
    }
  }

  if (!card.xray.costsComplete) {
    const hasTuition = card.xray.tuitionWaived || card.costLines.some((l) => l.kind === "tuition");
    notConfirmed.push({ code: hasTuition ? "living_costs" : "costs" });
  }
  if (english.every((r) => r.policy === "unknown")) notConfirmed.push({ code: "english_rule" });
  for (const r of record.requirements) {
    if (r.policy === "unknown" && !ENGLISH_TYPES.includes(r.type)) notConfirmed.push({ code: "rule_unknown", detail: r.type });
  }
  for (const w of card.warnings) notConfirmed.push({ code: w.code });
  if (deadline && !deadline.yearConfirmed) notConfirmed.push({ code: "deadline_year" });
  if (funding.some((f) => f.openToMyCitizenship === "not_confirmed")) notConfirmed.push({ code: "award_citizenship" });

  const seen = new Set<string>();
  return {
    confirmed,
    notConfirmed: notConfirmed.filter((n) => {
      const key = `${n.code}:${n.detail ?? ""}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }),
  };
}

function openedProgram(scenario: Scenario, record: UniversityRecord, from: OpenedProgram["from"], after: UniversityCard, deadline: PathDeadline | null, today: string): OpenedProgram {
  const u = record.university;
  const funding = fundingOptions(record, after);
  const gap = after.xray.gapIfFunded;
  return {
    slug: u.slug,
    name: u.name,
    countryCode: u.country_code,
    country: u.country,
    programId: after.programMatch.programId,
    programName: after.programMatch.programName ?? programName(scenario.student, record),
    from,
    group: fundingGroup(after),
    decidedByUniversity: gap != null && "decidedByUniversity" in gap,
    tuitionWaived: after.xray.tuitionWaived,
    deadline,
    lastCycle: deadline ? null : lastCycleDeadline(record, scenario.student.entryYear, today),
    funding,
    ...facts(scenario.student, record, after, deadline, funding),
  };
}

function waiting(record: UniversityRecord, card: UniversityCard): WaitingProgram {
  const u = record.university;
  return { slug: u.slug, name: u.name, countryCode: u.country_code, country: u.country, blockers: card.blockers };
}

// ---- One scenario ----

function runScenario(scenario: Scenario, records: UniversityRecord[], base: UniversityCard[], rates: Record<string, number>, today: string): OpportunityPath {
  const opened: OpenedProgram[] = [];
  const tooLate: OpenedProgram[] = [];
  const newNotYet: WaitingProgram[] = [];
  const blockedByCountry: WaitingProgram[] = [];

  records.forEach((record, i) => {
    const before = base[i];
    const after = evaluateUniversity(scenario.student, record, rates, today);

    // Unrelated-major fallbacks (e.g. Computer Science for a Law student) are never counted as newly opened programs.
    if (isRequestedMatch(after) && !isRequestedMatch(before)) {
      const from: OpenedProgram["from"] = before.list === "match" ? "not_fit" : before.list;
      const open = openDeadlines(record, scenario.student.entryYear, today);
      // Score paths need time to sit the test and send the result (spec 2.4 step 8).
      const reachable = open.find((d) => daysBetween(today, d.date) >= scenario.minDays);
      if (open.length && !reachable) {
        tooLate.push(openedProgram(scenario, record, from, after, toDeadline(open[open.length - 1], today), today));
      } else {
        opened.push(openedProgram(scenario, record, from, after, reachable ? toDeadline(reachable, today) : null, today));
      }
    } else if (!after.programMatch.isAlternative && after.list === "not_yet" && before.list !== "not_yet" && !isRequestedMatch(before)) {
      newNotYet.push(waiting(record, after));
    } else if (!after.programMatch.isAlternative && after.list === "not_chosen" && before.list === "not_chosen" && before.blockers.length && !after.blockers.length) {
      blockedByCountry.push(waiting(record, after));
    }
  });

  const order = (a: { slug: string }, b: { slug: string }) => a.slug.localeCompare(b.slug);
  opened.sort((a, b) => a.group - b.group || order(a, b));
  [tooLate, newNotYet, blockedByCountry].forEach((list) => list.sort(order));

  const groups = emptyGroups();
  for (const o of opened) groups[o.group] += 1;
  const deadlines = opened.map((o) => o.deadline).filter((d): d is PathDeadline => d != null).sort((a, b) => a.daysLeft - b.daysLeft);

  return {
    id: scenario.id,
    kind: scenario.kind,
    change: scenario.change,
    effort: scenario.effort,
    opened,
    tooLate,
    newNotYet,
    blockedByCountry,
    groups,
    deadline: deadlines[0] ?? null,
    opensNothing: !opened.length && !tooLate.length,
  };
}

// ---- Ranking (spec 2.4 "Ranking the paths") ----

// Paths that open something this year come first, then paths that open something only for a later year,
// then paths that open nothing (shown at the bottom, spec 2.4). Within each part, the five spec rules apply.
const part = (p: OpportunityPath) => (p.opened.length ? 0 : p.tooLate.length ? 1 : 2);

function comparePaths(a: OpportunityPath, b: OpportunityPath): number {
  return part(a) - part(b)
    || b.groups[1] - a.groups[1] // 1. more new programs in group 1
    || b.groups[2] - a.groups[2] // 2. more new programs in group 2
    || b.opened.length - a.opened.length // 3. more new programs that meet published requirements
    || a.effort - b.effort // 4. less effort
    || (b.deadline?.daysLeft ?? -1) - (a.deadline?.daysLeft ?? -1) // 5. more time before the deadline
    || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); // same input, same order
}

/** Tries one change at a time on a copy of the student and ranks the paths (spec 2.4). */
export function findOpportunities(input: { student: StudentInput; records: UniversityRecord[]; rates: Record<string, number>; today: string }): OpportunityResult {
  const { student, records, rates, today } = input;
  const base = records.map((record) => evaluateUniversity(student, record, rates, today));

  const groups = emptyGroups();
  for (const card of base) if (isRequestedMatch(card)) groups[fundingGroup(card)] += 1;

  const paths = scenarios(student, records)
    .map((scenario) => runScenario(scenario, records, base, rates, today))
    .sort(comparePaths);

  return {
    today: {
      matches: base.filter((c) => isRequestedMatch(c)).length,
      notYet: base.filter((c) => c.list === "not_yet" && !c.programMatch.isAlternative).length,
      groups,
    },
    paths,
  };
}
