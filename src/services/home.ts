// Data for Home (spec F22). Server only.
import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { currencyFor, type DisplayCurrency } from "@/lib/format";
import { evaluateUniversity } from "@/logic/evaluate";
import { findOpportunities, type OpportunityResult } from "@/logic/opportunities";
import { loadCheckedRecords, loadRates } from "./catalog";
import { todayIso, type EvaluatedUniversity, type Student } from "./student";
import { visitorHash } from "./tracking";

export interface ChecklistFacts {
  basics: boolean;
  tests: boolean;
  budget: boolean;
  xrayOpened: boolean;
  /** Conversations rows count (written by /api/advisor) so profile reports never tick the advisor checklist item. */
  advisorAnswers: number;
  /** Saved roadmap tasks count in public.tasks (added from the AI advisor). */
  roadmapTasks: number;
}

/** Loads Getting Started checklist state from real saved profile, test, Cost X-Ray, advisor, and task rows. */
async function loadChecklistFacts(student: Student): Promise<ChecklistFacts> {
  const input = student.input;
  const baseBasics = !!input.citizenship && !!input.majorGroup;
  const fallback: ChecklistFacts = {
    basics: baseBasics && input.entryYear > 0,
    tests: Object.keys(input.tests).length > 0,
    budget: input.budget.amount > 0,
    xrayOpened: false,
    advisorAnswers: 0,
    roadmapTasks: 0,
  };
  try {
    const db = await createClient();
    const { data: auth } = await db.auth.getUser();
    const visitor = auth.user ? visitorHash(auth.user.id) : "";

    // Read all checklist sources in parallel (private tables via RLS, usage_events via server role by visitor hash).
    const [profile, tests, conversations, tasks, xray] = await Promise.all([
      db.from("profiles").select("entry_year, budget_amount").eq("id", student.profileId).maybeSingle<{ entry_year: number | null; budget_amount: number | null }>(),
      db.from("test_scores").select("id", { count: "exact", head: true }).eq("profile_id", student.profileId),
      db.from("conversations").select("id", { count: "exact", head: true }).eq("profile_id", student.profileId),
      db.from("tasks").select("id", { count: "exact", head: true }).eq("profile_id", student.profileId),
      visitor
        ? createAdminClient().from("usage_events").select("id", { count: "exact", head: true }).eq("event", "cost_xray_opened").eq("visitor", visitor)
        : Promise.resolve({ count: 0, error: null }),
    ]);

    const advisorAnswers = conversations.error ? 0 : (conversations.count ?? 0);
    const roadmapTasks = tasks.error ? 0 : (tasks.count ?? 0);
    const xrayOpened = !xray.error && (xray.count ?? 0) > 0;
    if (profile.error || tests.error) return { ...fallback, xrayOpened, advisorAnswers, roadmapTasks };

    return {
      basics: baseBasics && profile.data?.entry_year != null,
      tests: fallback.tests || (tests.count ?? 0) > 0,
      budget: profile.data?.budget_amount != null,
      xrayOpened,
      advisorAnswers,
      roadmapTasks,
    };
  } catch {
    return fallback;
  }
}

export interface HomeTaskSummary {
  id: string;
  title: string;
  dueDate: string | null;
  status: string;
  priority: string | null;
}

export interface HomeData {
  currency: DisplayCurrency;
  items: EvaluatedUniversity[];
  facts: ChecklistFacts;
  opportunities: OpportunityResult | null;
  tasks: HomeTaskSummary[];
}

/** Everything Home needs in one university data read; nothing is written here. */
export async function loadHome(student: Student): Promise<HomeData> {
  const db = await createClient();
  const [records, { rates, dates }, facts, tasksRes] = await Promise.all([
    loadCheckedRecords(),
    loadRates(),
    loadChecklistFacts(student),
    db
      .from("tasks")
      .select("id, title, due_date, status, priority")
      .eq("profile_id", student.profileId)
      .order("due_date", { ascending: true, nullsFirst: false })
      .limit(10)
      .returns<{ id: string; title: string; due_date: string | null; status: string; priority: string | null }[]>(),
  ]);
  const today = todayIso(student.timeZone);
  const items = records
    .map((record) => ({ record, card: evaluateUniversity(student.input, record, rates, today) }))
    .sort((a, b) => b.card.match.exact - a.card.match.exact);
  let opportunities: OpportunityResult | null = null;
  try {
    opportunities = findOpportunities({ student: student.input, records, rates, today });
  } catch {
    opportunities = null;
  }
  const tasks: HomeTaskSummary[] = (tasksRes.data ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    dueDate: row.due_date,
    status: row.status,
    priority: row.priority,
  }));
  return { items, facts, opportunities, tasks, currency: currencyFor(student.input.budget.currency, rates, dates) };
}
