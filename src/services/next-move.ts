// Loads what Next Best Move needs and runs the Opportunity Engine (spec 2.4). Server only.
// The engine works on a copy of the saved profile; nothing is written here (spec 2.4 step 1).
import "server-only";
import { createClient } from "@/lib/supabase/server";
import { currencyFor, type DisplayCurrency } from "@/lib/format";
import type { SourceRow } from "@/logic/evaluate";
import { toUsdCentsOrNull } from "@/logic/funding";
import { findOpportunities, type Change, type OpportunityResult } from "@/logic/opportunities";
import { loadCheckedRecords, loadRates } from "./catalog";
import { getStudent, todayIso, type Student } from "./student";

export interface SavedChosenPath {
  id: string;
  pathId: string | null;
  scenarioType: string;
  change: Change | null;
  openedProgramIds: string[];
  approvedAt: string;
}

export interface NextMoveData {
  student: Student;
  currency: DisplayCurrency;
  result: OpportunityResult;
  chosenPaths: SavedChosenPath[];
  sources: Record<string, SourceRow>;
  countryNames: Record<string, string>;
  /** The family budget in US cents, or null when there is no budget or no rate for its currency (spec 4.5). */
  budgetUsdCents: number | null;
  rateDate: string | null;
  universityCount: number;
}

interface ChosenPathRow {
  id: string;
  path_id: string | null;
  scenario_type: string;
  change: unknown;
  opened_program_ids: string[] | null;
  approved_at: string;
}

/** null = no student in this session. */
export async function loadNextMove(): Promise<NextMoveData | null> {
  const student = await getStudent();
  if (!student) return null;
  const db = await createClient();
  const [records, { rates, dates }, chosenRes] = await Promise.all([
    loadCheckedRecords(),
    loadRates(),
    db
      .from("chosen_paths")
      .select("id, path_id, scenario_type, change, opened_program_ids, approved_at")
      .eq("profile_id", student.profileId)
      .order("approved_at", { ascending: false })
      .returns<ChosenPathRow[]>(),
  ]);
  const { amount, currency } = student.input.budget;
  // null when there is no budget or no rate for its currency (spec 4.5): never a crash.
  const budgetUsdCents = student.budgetKnown ? toUsdCentsOrNull(amount, currency, rates) : null;
  const result = findOpportunities({ student: student.input, records, rates, today: todayIso(student.timeZone) });

  const chosenPaths: SavedChosenPath[] = (chosenRes.data ?? []).map((row) => ({
    id: row.id,
    pathId: row.path_id,
    scenarioType: row.scenario_type,
    change: row.change && typeof row.change === "object" && "kind" in row.change ? (row.change as Change) : null,
    openedProgramIds: row.opened_program_ids ?? [],
    approvedAt: row.approved_at,
  }));

  const sources: Record<string, SourceRow> = {};
  const countryNames: Record<string, string> = {};
  for (const r of records) {
    Object.assign(sources, r.sources);
    countryNames[r.university.country_code] = r.university.country;
  }

  return {
    student,
    currency: currencyFor(currency, rates, dates),
    result,
    chosenPaths,
    sources,
    countryNames,
    budgetUsdCents,
    rateDate: currency === "USD" ? null : dates[currency] ?? null,
    universityCount: records.length,
  };
}
