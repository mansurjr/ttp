// Data for the landing page (spec F1) and Home (spec F22). Server only.
import "server-only";
import { EXAMPLE_PROFILE, EXAMPLE_TESTS } from "@/config/example-student";
import { createClient } from "@/lib/supabase/server";
import { evaluateUniversity, toCostLines, type CostRow, type StudentInput, type UniversityCard, type UniversityRecord } from "@/logic/evaluate";
import type { CostLine } from "@/logic/funding";
import { findOpportunities, type OpportunityResult } from "@/logic/opportunities";
import { loadCheckedRecords, loadRates, loadRecordBySlug } from "./catalog";
import { todayIso, type EvaluatedUniversity, type Student } from "./student";

/** The university of the landing page example (spec F1, 9.2: HKUST). */
const LANDING_EXAMPLE_SLUG = "hkust";

/** The sample student (spec 9.1) as matching input, for the landing page example. */
export function exampleStudentInput(): StudentInput {
  const score = (type: string) => EXAMPLE_TESTS.find((test) => test.test_type === type)?.overall;
  const sat = score("sat");
  const ielts = score("ielts");
  return {
    citizenship: EXAMPLE_PROFILE.citizenship,
    residenceCountry: EXAMPLE_PROFILE.residence_country,
    birthYear: EXAMPLE_PROFILE.birth_year,
    graduationYear: EXAMPLE_PROFILE.graduation_year,
    entryYear: EXAMPLE_PROFILE.entry_year,
    diplomaType: EXAMPLE_PROFILE.diploma_type,
    majorGroup: EXAMPLE_PROFILE.major,
    secondMajorGroup: EXAMPLE_PROFILE.second_major,
    tests: { ...(sat != null ? { sat } : {}), ...(ielts != null ? { ielts } : {}) },
    wantedCountries: [...EXAMPLE_PROFILE.wanted_countries],
    avoidedCountries: [...EXAMPLE_PROFILE.avoided_countries],
    fundingNeed: EXAMPLE_PROFILE.funding_need,
    budget: { amount: EXAMPLE_PROFILE.budget_amount, currency: EXAMPLE_PROFILE.budget_currency },
  };
}

export interface LandingExample {
  student: StudentInput;
  record: UniversityRecord;
  card: UniversityCard;
  /** Year-1 cost lines in US cents, each with its row, so every price can show its own source (spec F4, F6). */
  lines: { row: CostRow; line: CostLine }[];
  rateDates: Record<string, string>;
}

/** One real Cost X-Ray for the landing page. null = the data could not load (the page still works). */
export async function loadLandingExample(): Promise<LandingExample | null> {
  try {
    const [record, { rates, dates }] = await Promise.all([loadRecordBySlug(LANDING_EXAMPLE_SLUG), loadRates()]);
    if (!record) return null;
    const student = exampleStudentInput();
    const card = evaluateUniversity(student, record, rates, todayIso());
    const lines = record.costs
      .map((row) => ({ row, line: toCostLines([row], rates)[0] }))
      .filter((x): x is { row: CostRow; line: CostLine } => !!x.line && (!x.line.years || x.line.years.includes(1)));
    return { student, record, card, lines, rateDates: dates };
  } catch {
    return null;
  }
}

export interface ChecklistFacts {
  basics: boolean;
  tests: boolean;
  budget: boolean;
  /**
   * Advisor answers this student got (one conversations row each, written by /api/advisor). Counted directly, so a
   * profile report, which uses the same daily AI count, never ticks "Ask the advisor one question".
   */
  advisorAnswers: number;
}

/** The student's own conversations rows (RLS: own rows only). Zero when they cannot be read. */
async function countAdvisorAnswers(db: Awaited<ReturnType<typeof createClient>>, profileId: string): Promise<number> {
  const { count, error } = await db.from("conversations").select("id", { count: "exact", head: true }).eq("profile_id", profileId);
  return error ? 0 : (count ?? 0);
}

/**
 * The Getting started items that come from data (spec F22). The budget and "Not taken yet" answers are read from
 * the rows, because the matching input turns a missing budget into 0 and drops tests that were not taken.
 */
export async function loadChecklistFacts(student: Student): Promise<ChecklistFacts> {
  const input = student.input;
  const basics = !!input.citizenship && input.graduationYear != null && input.diplomaType != null && !!input.majorGroup;
  const fromInput = { tests: Object.keys(input.tests).length > 0, budget: input.budget.amount > 0, advisorAnswers: 0 };
  try {
    const db = await createClient();
    const [profile, tests, advisorAnswers] = await Promise.all([
      db.from("profiles").select("budget_amount").eq("id", student.profileId).maybeSingle<{ budget_amount: number | null }>(),
      db.from("test_scores").select("id", { count: "exact", head: true }).eq("profile_id", student.profileId),
      countAdvisorAnswers(db, student.profileId),
    ]);
    if (profile.error || tests.error) return { basics, ...fromInput, advisorAnswers };
    return {
      basics,
      tests: fromInput.tests || (tests.count ?? 0) > 0,
      budget: profile.data?.budget_amount != null,
      advisorAnswers,
    };
  } catch {
    return { basics, ...fromInput };
  }
}

export interface HomeData {
  /** Every checked university evaluated for this student, best match first (same order as evaluateAll). */
  items: EvaluatedUniversity[];
  facts: ChecklistFacts;
  /** The Opportunity Engine result (spec 2.4), or null when it could not run. Home still shows the rest. */
  opportunities: OpportunityResult | null;
}

/**
 * Everything Home needs (spec F22), with one read of the university data. The engine runs on the same
 * records as the Next Best Move page, so Home names the same best path. Nothing is written here.
 */
export async function loadHome(student: Student): Promise<HomeData> {
  const [records, { rates }, facts] = await Promise.all([loadCheckedRecords(), loadRates(), loadChecklistFacts(student)]);
  const today = todayIso();
  const items = records
    .map((record) => ({ record, card: evaluateUniversity(student.input, record, rates, today) }))
    .sort((a, b) => b.card.match.exact - a.card.match.exact);
  let opportunities: OpportunityResult | null = null;
  try {
    opportunities = findOpportunities({ student: student.input, records, rates, today });
  } catch {
    opportunities = null;
  }
  return { items, facts, opportunities };
}
