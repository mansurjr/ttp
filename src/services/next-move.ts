// Loads what Next Best Move needs and runs the Opportunity Engine (spec 2.4). Server only.
// The engine works on a copy of the saved profile; nothing is written here (spec 2.4 step 1).
import "server-only";
import type { SourceRow } from "@/logic/evaluate";
import { toUsdCentsOrNull } from "@/logic/funding";
import { findOpportunities, type OpportunityResult } from "@/logic/opportunities";
import { loadCheckedRecords, loadRates } from "./catalog";
import { getStudent, todayIso, type Student } from "./student";

export interface NextMoveData {
  student: Student;
  result: OpportunityResult;
  sources: Record<string, SourceRow>;
  countryNames: Record<string, string>;
  /** The family budget in US cents, or null when there is no budget or no rate for its currency (spec 4.5). */
  budgetUsdCents: number | null;
  rateDate: string | null;
  universityCount: number;
}

/** null = no student in this session. */
export async function loadNextMove(): Promise<NextMoveData | null> {
  const student = await getStudent();
  if (!student) return null;
  const [records, { rates, dates }] = await Promise.all([loadCheckedRecords(), loadRates()]);
  const { amount, currency } = student.input.budget;
  // null when there is no budget or no rate for its currency (spec 4.5): never a crash.
  const budgetUsdCents = student.budgetKnown ? toUsdCentsOrNull(amount, currency, rates) : null;
  const result = findOpportunities({ student: student.input, records, rates, today: todayIso() });

  const sources: Record<string, SourceRow> = {};
  const countryNames: Record<string, string> = {};
  for (const r of records) {
    Object.assign(sources, r.sources);
    countryNames[r.university.country_code] = r.university.country;
  }

  return {
    student,
    result,
    sources,
    countryNames,
    budgetUsdCents,
    rateDate: currency === "USD" ? null : dates[currency] ?? null,
    universityCount: records.length,
  };
}
