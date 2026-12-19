// Data for Home (spec F22). Server only.
import "server-only";
import { createClient } from "@/lib/supabase/server";
import { evaluateUniversity } from "@/logic/evaluate";
import { findOpportunities, type OpportunityResult } from "@/logic/opportunities";
import { loadCheckedRecords, loadRates } from "./catalog";
import { todayIso, type EvaluatedUniversity, type Student } from "./student";

export interface ChecklistFacts {
  basics: boolean;
  tests: boolean;
  budget: boolean;
  /** Conversations rows count (written by /api/advisor) so profile reports never tick the advisor checklist item. */
  advisorAnswers: number;
}

/** Loads Getting Started checklist state from the student's saved profile, test rows, and advisor conversations. */
async function loadChecklistFacts(student: Student): Promise<ChecklistFacts> {
  const input = student.input;
  const basics = !!input.citizenship && input.graduationYear != null && input.diplomaType != null && !!input.majorGroup;
  const fallback = { tests: Object.keys(input.tests).length > 0, budget: input.budget.amount > 0, advisorAnswers: 0 };
  try {
    const db = await createClient();
    // Read budget presence, test rows, and conversation count in parallel (all RLS-scoped to this user).
    const [profile, tests, conversations] = await Promise.all([
      db.from("profiles").select("budget_amount").eq("id", student.profileId).maybeSingle<{ budget_amount: number | null }>(),
      db.from("test_scores").select("id", { count: "exact", head: true }).eq("profile_id", student.profileId),
      db.from("conversations").select("id", { count: "exact", head: true }).eq("profile_id", student.profileId),
    ]);
    const advisorAnswers = conversations.error ? 0 : (conversations.count ?? 0);
    if (profile.error || tests.error) return { basics, ...fallback, advisorAnswers };
    return {
      basics,
      tests: fallback.tests || (tests.count ?? 0) > 0,
      budget: profile.data?.budget_amount != null,
      advisorAnswers,
    };
  } catch {
    return { basics, ...fallback };
  }
}

export interface HomeData {
  items: EvaluatedUniversity[];
  facts: ChecklistFacts;
  opportunities: OpportunityResult | null;
}

/** Everything Home needs in one university data read; nothing is written here. */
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
