// Turns the database rows of one university + the student into a match card (spec F5, F6, F7, 4.x).
// Pure code: the rows come from src/services, the math comes from the other logic modules.
import { DEFAULT_DEGREE_YEARS } from "@/config/settings";
import { checkAward, type AwardCheck } from "./eligibility";
import {
  LIVING_COSTS, applyPreset, costXray, toUsdCentsOrNull, yearlyGap,
  type CostKind, type CostLine, type FundingBlock, type Range,
} from "./funding";
import { classifyProgram, type Blocker, type ProgramFacts, type StudentProfile, type Warning } from "./matching";
import { dataConfidence, englishScore, level, matchScore, moneyScore, readinessScore, satScore, studiesScore } from "./scores";

export interface StudentInput extends StudentProfile {
  secondMajorGroup: string | null;
  budget: { amount: number; currency: string };
}

// ---- Rows, with the same columns as the database (supabase/migrations/0001) ----

export interface SourceRow {
  id: string;
  url: string;
  page_title: string | null;
  academic_year: string | null;
  status: "verified" | "last_cycle" | "unverified" | "not_confirmed";
  checked_on: string;
  checked_by: string;
  note: string | null;
}
export interface UniversityRow {
  id: string;
  slug: string;
  name: string;
  country_code: string;
  country: string;
  city: string | null;
  website: string | null;
  logo_url?: string | null;
  admissions_url: string | null;
  admit_rate: number | null;
  admit_rate_source_id: string | null;
  highly_selective: boolean | null;
  data_tier: string;
}
export interface ProgramRow { id: string; university_id: string; name: string; degree_level: string; major_group: string | null; source_id: string | null }
export interface RequirementRow {
  id: string; university_id: string; type: string; policy: ProgramFacts["requirements"][number]["policy"];
  minimum: number | null; range_low: number | null; range_high: number | null; range_is_derived: boolean;
  accepted_diplomas: string[] | null; rule: Record<string, unknown> | null; source_id: string | null;
}
export interface DeadlineRow { id: string; university_id: string; entry_year: number | null; round: string; kind: string; date: string; year_confirmed: boolean; time: string | null; timezone: string | null; source_id: string | null }
export interface CostRow {
  id: string; university_id: string; category: string; phase: string; applies_to_years: number[] | null;
  amount_min: number | null; amount_max: number | null; currency: string; payment_frequency: string | null;
  academic_year: string | null; note: string | null; source_id: string | null;
}
export interface ScholarshipRow {
  id: string; university_id: string | null; name: string; type: string | null; covers: string[];
  amount_kind: "fixed" | "full_tuition" | "full_need" | null; amount_max: number | null; currency: string | null;
  renewal_type: FundingBlock["renewal"]; renewal_conditions: string | null; cannot_combine_with: string[] | null;
  certainty: FundingBlock["certainty"]; citizenship_rule: "all" | "listed" | "not_confirmed"; eligible_citizenships: string[] | null;
  rules: Record<string, unknown> | null; deadline: string | null; source_id: string | null;
}
export interface PartRow { id: string; university_id: string; part: string; status: string; count: number | null; limit_value: number | null; limit_unit: string | null; required_topics: string[] | null; source_id: string | null }

export interface Rows {
  sources: SourceRow[];
  universities: UniversityRow[];
  programs: ProgramRow[];
  requirements: RequirementRow[];
  deadlines: DeadlineRow[];
  costs: CostRow[];
  scholarships: ScholarshipRow[];
  application_parts: PartRow[];
}

export interface UniversityRecord {
  university: UniversityRow;
  programs: ProgramRow[];
  requirements: RequirementRow[];
  deadlines: DeadlineRow[];
  costs: CostRow[];
  scholarships: ScholarshipRow[];
  parts: PartRow[];
  sources: Record<string, SourceRow>;
}

/** Groups flat rows by university. Sources are shared by ID. */
export function groupRecords(rows: Rows): UniversityRecord[] {
  const sources = Object.fromEntries(rows.sources.map((s) => [s.id, s]));
  const by = <T extends { university_id: string | null }>(list: T[], id: string) => list.filter((x) => x.university_id === id);
  return rows.universities.map((university) => ({
    university,
    programs: by(rows.programs, university.id),
    requirements: by(rows.requirements, university.id),
    deadlines: by(rows.deadlines, university.id),
    costs: by(rows.costs, university.id),
    scholarships: by(rows.scholarships, university.id),
    parts: by(rows.application_parts, university.id),
    sources,
  }));
}

// ---- The card ----

export type GapIfFunded = Range | { decidedByUniversity: true; certainty: FundingBlock["certainty"] } | null;

export interface AwardView {
  id: string;
  name: string;
  check: AwardCheck;
  sourceId: string | null;
}

export type ProgramMatchKind = "same" | "related" | "other" | "none";

export interface ProgramMatch {
  kind: ProgramMatchKind;
  programId: string | null;
  programName: string | null;
  majorGroup: string | null;
  requestedMajor: string | null;
  /** True when the student chose a major and this university has no confirmed program in that major or second choice. */
  isAlternative: boolean;
}

export interface UniversityCard {
  list: "match" | "not_yet" | "not_fit" | "not_chosen";
  programMatch: ProgramMatch;
  blockers: Blocker[];
  warnings: Warning[];
  level: { level: "ambitious" | "target" | "more_accessible"; lowData: boolean };
  match: { exact: number; shown: number };
  confidence: "high" | "medium" | "low";
  money: { score: number; provisional: boolean };
  xray: {
    /** null = costs not published: show "Not confirmed", never $0 (spec 1.6 rule 2). */
    gapToday: Range | null;
    gapIfFunded: GapIfFunded;
    yearlyCost: Range | null;
    /** false = some costs are not published: write "at least" before the totals (spec F6). */
    costsComplete: boolean;
    tuitionWaived: boolean;
  };
  nextDeadline: { date: string; round: string; daysLeft: number; yearConfirmed: boolean; sourceId: string | null } | null;
  awards: AwardView[];
  /** Inputs for FutureProof (spec 2.5), so its numbers use the same code as the card. */
  costLines: CostLine[];
  fundingBlocks: FundingBlock[];
}

const COST_KINDS: CostKind[] = ["tuition", "fees", "books", "housing", "food", "room_board", "transport", "personal", "insurance", "other"];
const PER_YEAR: Record<string, number> = { yearly: 1, semester: 2, monthly: 12 };
const COVERS_TO_KINDS: Record<string, CostKind[]> = {
  tuition: ["tuition", "fees"],
  housing: ["housing", "room_board"],
  food: ["food", "room_board"],
  books: ["books"],
  insurance: ["insurance"],
  personal: ["personal"],
  stipend: LIVING_COSTS,
};
const DAY_MS = 86_400_000;

/**
 * Yearly cost lines in US cents. One-time and arrival costs are not part of the yearly total.
 * A cost in a currency without a saved rate is left out, so the totals say "at least" (spec F6), never a crash.
 */
export function toCostLines(costs: CostRow[], rates: Record<string, number>): CostLine[] {
  const lines: CostLine[] = [];
  for (const c of costs) {
    const perYear = PER_YEAR[c.payment_frequency ?? "yearly"];
    if (c.phase !== "yearly" || !perYear || c.category === "application_fee") continue;
    const kind = (COST_KINDS as string[]).includes(c.category) ? (c.category as CostKind) : "other";
    const low = c.amount_min ?? c.amount_max ?? 0;
    const high = c.amount_max ?? c.amount_min ?? 0;
    const lowCents = toUsdCentsOrNull(low * perYear, c.currency, rates);
    const highCents = toUsdCentsOrNull(high * perYear, c.currency, rates);
    if (lowCents == null || highCents == null) continue;
    lines.push({ kind, low: lowCents, high: highCents, ...(c.applies_to_years ? { years: c.applies_to_years } : {}) });
  }
  return lines;
}

function coversToKinds(covers: string[]): CostKind[] | "any" {
  if (!covers.length) return "any";
  return [...new Set(covers.flatMap((c) => COVERS_TO_KINDS[c] ?? []))];
}

/**
 * Scholarships of this university as funding blocks, plus the family budget (spec 2.5).
 * budgetKnown is false when the budget's currency has no saved rate: the gaps are then "Not confirmed".
 */
export function toFundingBlocks(student: StudentInput, scholarships: ScholarshipRow[], rates: Record<string, number>, today: string): { blocks: FundingBlock[]; awards: AwardView[]; budgetKnown: boolean } {
  const awards: AwardView[] = [];
  const budgetCents = toUsdCentsOrNull(student.budget.amount, student.budget.currency, rates);
  const blocks: FundingBlock[] = [
    {
      id: "family", name: "Family contribution", status: "assumed", certainty: "policy", covers: "any",
      amount: { kind: "fixed", cents: budgetCents ?? 0 },
      renewal: "renewable", switchedOn: true,
    },
  ];
  for (const s of scholarships) {
    const check = checkAward(student, { citizenshipRule: s.citizenship_rule, eligibleCitizenships: s.eligible_citizenships, rules: s.rules, deadline: s.deadline }, today);
    awards.push({ id: s.id, name: s.name, check, sourceId: s.source_id });
    const amount: FundingBlock["amount"] =
      s.amount_kind === "full_need" || (s.type === "need_based" && s.amount_kind == null) ? { kind: "full_need" }
        : s.amount_kind === "full_tuition" || s.type === "tuition_waiver" ? { kind: "full_tuition" }
          : { kind: "fixed", cents: s.amount_max != null && s.currency ? (toUsdCentsOrNull(s.amount_max, s.currency, rates) ?? 0) : 0 };
    blocks.push({
      id: s.id,
      name: s.name,
      status: check.result === "closed" || check.result === "not_eligible" ? "unavailable" : "potential",
      certainty: s.certainty,
      covers: amount.kind === "full_need" ? "any" : coversToKinds(s.covers),
      amount,
      renewal: s.renewal_type,
      switchedOn: true,
      cannotCombineWith: s.cannot_combine_with ?? undefined,
    });
  }
  return { blocks, awards, budgetKnown: budgetCents != null };
}

function chosenProgram(student: StudentInput, programs: ProgramRow[]): { program: ProgramRow | null; fit: number; kind: ProgramMatchKind } {
  const bachelor = programs.filter((p) => p.degree_level === "bachelor");
  const same = student.majorGroup ? bachelor.find((p) => p.major_group === student.majorGroup) : undefined;
  if (same) return { program: same, fit: 100, kind: "same" };
  const related = student.secondMajorGroup ? bachelor.find((p) => p.major_group === student.secondMajorGroup) : undefined;
  if (related) return { program: related, fit: 70, kind: "related" };
  if (bachelor[0]) return { program: bachelor[0], fit: 30, kind: "other" };
  return { program: null, fit: 30, kind: "none" };
}

/** True when this university counts as a match for the student's requested major (never an unrelated fallback). */
export function isRequestedMatch(card: Pick<UniversityCard, "list" | "programMatch">): boolean {
  return card.list === "match" && !card.programMatch.isAlternative;
}

export function evaluateUniversity(student: StudentInput, record: UniversityRecord, rates: Record<string, number>, today: string): UniversityCard {
  const u = record.university;
  const { program, fit, kind } = chosenProgram(student, record.programs);
  const isAlternative = Boolean(student.majorGroup) && kind === "other";
  const programMatch: ProgramMatch = {
    kind,
    programId: program?.id ?? null,
    programName: program?.name ?? null,
    majorGroup: program?.major_group ?? null,
    requestedMajor: student.majorGroup,
    isAlternative,
  };

  // Step 1: blockers (spec 4.1).
  const facts: ProgramFacts = {
    countryCode: u.country_code,
    degreeLevel: program ? "bachelor" : "none",
    majorGroup: program?.major_group ?? null,
    requirements: record.requirements.map((r) => ({ type: r.type, policy: r.policy, minimum: r.minimum, rangeLow: r.range_low, rangeHigh: r.range_high, acceptedDiplomas: r.accepted_diplomas, rule: r.rule })),
    applicationDeadlines: record.deadlines.filter((d) => d.kind === "application" && d.entry_year != null).map((d) => ({ entryYear: d.entry_year!, date: d.date })),
  };
  const classification = classifyProgram(student, facts, today);

  // Money (spec F6, 4.3).
  const costLines = toCostLines(record.costs, rates);
  const { blocks, awards, budgetKnown } = toFundingBlocks(student, record.scholarships, rates, today);
  const budgetCents = blocks[0].amount.kind === "fixed" ? blocks[0].amount.cents : 0;
  const hasTuition = costLines.some((l) => l.kind === "tuition");
  const tuitionWaived = record.scholarships.some((s) => s.type === "tuition_waiver" && blocks.find((b) => b.id === s.id)?.status === "potential");
  const hasLiving = costLines.some((l) => LIVING_COSTS.includes(l.kind));
  const costsComplete = (hasTuition || tuitionWaived) && hasLiving;

  let gapToday: Range | null = null;
  let gapIfFunded: GapIfFunded = null;
  let yearlyCost: Range | null = null;
  let possibleFunding = 0;
  const available = blocks.filter((b) => b.status !== "unavailable");
  const fullNeed = available.find((b) => b.amount.kind === "full_need");
  const best = applyPreset({ blocks: available, costs: costLines, years: DEFAULT_DEGREE_YEARS }, "best").filter((b) => b.switchedOn && b.status !== "assumed");

  if (costLines.length) {
    const xray = costXray({ costs: costLines, blocks });
    yearlyCost = yearlyGap({ costs: costLines, blocks: [], year: 1 }).cost;
    gapToday = xray.gapToday;
    gapIfFunded = "decidedByUniversity" in xray.gapIfFunded ? { decidedByUniversity: true, certainty: fullNeed?.certainty ?? "unclear" } : xray.gapIfFunded;
    possibleFunding = fullNeed ? yearlyCost.high : Math.max(0, yearlyCost.high - ("low" in xray.gapIfFunded ? xray.gapIfFunded.high : 0) - budgetCents);
  }
  // Without a rate for the budget's currency, a gap that needs the budget is not known (spec 1.6 rule 2).
  if (!budgetKnown) {
    gapToday = null;
    if (gapIfFunded && "low" in gapIfFunded) gapIfFunded = null;
  }

  const certainties = (fullNeed ? [fullNeed] : best).map((b) => b.certainty);
  const certainty = !certainties.length ? "none" : certainties.includes("policy") ? "policy" : certainties.includes("competitive") ? "competitive" : "unclear";
  const money = moneyScore({
    yearlyCost: yearlyCost?.high ?? 0,
    budget: budgetCents,
    possibleFunding,
    certainty,
    costConfirmed: costsComplete,
    tuitionWaivedOtherCostsUnknown: tuitionWaived && !hasLiving,
  });

  // Studies, program, preferences, readiness (spec 4.2).
  const req = (type: string) => record.requirements.find((r) => r.type === type);
  const checks: number[] = [];
  const sat = req("sat_total");
  if (student.tests.sat != null && sat && (sat.range_low != null || sat.minimum != null)) {
    checks.push(satScore(student.tests.sat, { rangeLow: sat.range_low ?? undefined, rangeHigh: sat.range_high ?? undefined, minimum: sat.minimum ?? undefined }));
  }
  const ielts = req("ielts");
  const toeflNew = req("toefl_ibt_2026");
  const toeflOld = req("toefl_ibt_legacy");
  if (student.tests.ielts != null && ielts?.minimum != null) checks.push(englishScore(student.tests.ielts, ielts.minimum));
  else if (student.tests.toefl?.scale === "1-6" && toeflNew?.minimum != null) checks.push(englishScore(student.tests.toefl.score, toeflNew.minimum));
  else if (student.tests.toefl?.scale === "0-120" && toeflOld?.minimum != null) {
    checks.push(student.tests.toefl.score >= toeflOld.minimum + 10 ? 100 : student.tests.toefl.score >= toeflOld.minimum ? 85 : 40);
  }

  const openDeadlines = record.deadlines
    .filter((d) => d.kind === "application" && d.entry_year === student.entryYear && d.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  const next = openDeadlines[0] ?? null;
  const daysLeft = (date: string) => Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY_MS);
  const latest = openDeadlines[openDeadlines.length - 1];

  const chosen = !student.wantedCountries.length || student.wantedCountries.includes(u.country_code);
  const match = matchScore({
    money: money.score,
    studies: studiesScore(checks),
    program: fit,
    preferences: chosen ? 100 : 50,
    readiness: readinessScore({ daysToDeadline: latest ? daysLeft(latest.date) : null, missingRequired: 0 }),
  });

  const satBelowRange = student.tests.sat != null && sat?.range_low != null && student.tests.sat < sat.range_low;
  const lvl = level({
    admitRate: u.admit_rate,
    highlySelective: u.highly_selective ?? undefined,
    satBelowRange,
    needsFunding: student.fundingNeed !== "none",
    fundingCertainty: certainty,
  });

  // Data confidence (spec 4.2): how many key facts are Verified.
  const tuitionCost = record.costs.find((c) => c.category === "tuition");
  const keyFactSources = [
    u.admit_rate_source_id,
    tuitionCost?.source_id ?? null,
    record.costs.find((c) => LIVING_COSTS.includes(c.category as CostKind))?.source_id ?? null,
    next?.source_id ?? null,
    sat?.source_id ?? null,
    record.scholarships[0]?.source_id ?? null,
  ];
  const verified = keyFactSources.filter((id) => id && record.sources[id]?.status === "verified").length;

  const warnings: Warning[] = [
    ...classification.warnings,
    ...(isAlternative ? [{ code: "major_not_confirmed", requested: student.majorGroup, alternative: program?.name ?? null }] : []),
    ...(budgetKnown ? [] : [{ code: "budget_rate_missing" }]),
  ];

  return {
    list: classification.list,
    programMatch,
    blockers: classification.blockers,
    warnings,
    level: lvl,
    match,
    confidence: dataConfidence({ verified, total: keyFactSources.length }),
    money,
    xray: { gapToday, gapIfFunded, yearlyCost, costsComplete, tuitionWaived },
    nextDeadline: next ? { date: next.date, round: next.round, daysLeft: daysLeft(next.date), yearConfirmed: next.year_confirmed, sourceId: next.source_id } : null,
    awards,
    costLines,
    fundingBlocks: blocks,
  };
}
