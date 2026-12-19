// Reads for the Explorer (spec F21) and the university page (spec F4). Server only, public data.
import "server-only";
import { MATCHING_DATA_TIER } from "@/config/settings";
import { createClient } from "@/lib/supabase/server";
import {
  evaluateUniversity, groupRecords,
  type CostRow, type DeadlineRow, type PartRow, type ProgramRow, type RequirementRow,
  type ScholarshipRow, type SourceRow, type UniversityCard, type UniversityRecord, type UniversityRow,
} from "@/logic/evaluate";
import { loadRates, loadRecordBySlug, type ExplorerRow } from "./catalog";
import { getStudent, todayIso, type Student } from "./student";

/** How many programs the university page lists (spec F4: "matching programs", kept short). */
export const PROGRAMS_SHOWN = 12;
/** Degree length for the 4-year view when the program data has no length (spec F6, 2.5 part 3). */
export const DEFAULT_DEGREE_YEARS = 4;
/** Rows per Explorer page (spec F21). */
export const EXPLORER_PAGE_SIZE = 30;

async function select<T>(query: PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const { data, error } = await query;
  if (error) throw new Error(`Database read failed: ${error.message}`);
  return data ?? [];
}

export type SourceLite = Pick<SourceRow, "id" | "url" | "status" | "checked_on" | "academic_year">;

async function loadSources(ids: (string | null)[]): Promise<Record<string, SourceRow>> {
  const unique = [...new Set(ids.filter((id): id is string => !!id))];
  if (!unique.length) return {};
  const db = await createClient();
  const rows = await select<SourceRow>(db.from("sources").select("*").in("id", unique));
  return Object.fromEntries(rows.map((s) => [s.id, s]));
}

// ---- Explorer ----

export interface ExplorerExtra {
  tuition: { amountMin: number | null; amountMax: number | null; currency: string; academicYear: string | null; frequency: string | null; source: SourceLite | null } | null;
  deadline: { date: string; round: string; yearConfirmed: boolean; source: SourceLite | null } | null;
  /** Funding labels for hand-checked universities; null = not confirmed (bulk data has no award data). */
  funding: string[] | null;
  tuitionWaived: boolean;
}

/** Source labels for each price and deadline in the list (spec F4 "Done when"), plus funding of checked rows. */
export async function loadExplorerExtras(rows: ExplorerRow[]): Promise<Record<string, ExplorerExtra>> {
  const ids = rows.map((r) => r.id);
  if (!ids.length) return {};
  const checkedIds = rows.filter((r) => r.data_tier === MATCHING_DATA_TIER).map((r) => r.id);
  const db = await createClient();
  const today = todayIso();
  const [tuition, deadlines, scholarships] = await Promise.all([
    select<Pick<CostRow, "university_id" | "amount_min" | "amount_max" | "currency" | "academic_year" | "payment_frequency" | "source_id">>(
      db.from("costs").select("university_id, amount_min, amount_max, currency, academic_year, payment_frequency, source_id").in("university_id", ids).eq("category", "tuition"),
    ),
    select<Pick<DeadlineRow, "university_id" | "date" | "round" | "year_confirmed" | "source_id">>(
      db.from("deadlines").select("university_id, date, round, year_confirmed, source_id").in("university_id", ids).eq("kind", "application").gte("date", today).order("date"),
    ),
    checkedIds.length
      ? select<Pick<ScholarshipRow, "university_id" | "type" | "amount_kind">>(db.from("scholarships").select("university_id, type, amount_kind").in("university_id", checkedIds))
      : Promise.resolve([]),
  ]);
  const sources = await loadSources([...tuition, ...deadlines].map((r) => r.source_id));
  const source = (id: string | null) => (id ? sources[id] ?? null : null);

  const extras: Record<string, ExplorerExtra> = {};
  for (const row of rows) {
    const cost = tuition.find((c) => c.university_id === row.id);
    const next = deadlines.find((d) => d.university_id === row.id);
    const awards = scholarships.filter((s) => s.university_id === row.id);
    const isChecked = checkedIds.includes(row.id);
    const labels = [...new Set(awards.map((a) => (a.amount_kind === "full_need" ? "full_need" : a.type)).filter((x): x is string => !!x))];
    extras[row.id] = {
      tuition: cost
        ? { amountMin: cost.amount_min, amountMax: cost.amount_max, currency: cost.currency, academicYear: cost.academic_year, frequency: cost.payment_frequency, source: source(cost.source_id) }
        : null,
      deadline: next ? { date: next.date, round: next.round, yearConfirmed: next.year_confirmed, source: source(next.source_id) } : null,
      funding: isChecked && labels.length ? labels : null,
      tuitionWaived: awards.some((a) => a.type === "tuition_waiver"),
    };
  }
  return extras;
}

// ---- University page ----

/** One university with all its rows. Works for both data tiers (spec F4). */
async function loadAnyRecord(slug: string): Promise<{ record: UniversityRecord; programTotal: number } | null> {
  const checked = await loadRecordBySlug(slug);
  if (checked) return { record: checked, programTotal: checked.programs.length };

  // Official bulk data (College Scorecard): not in the checked list, so read it here.
  const db = await createClient();
  const { data: university, error } = await db.from("universities").select("*").eq("slug", slug).maybeSingle<UniversityRow>();
  if (error) throw new Error(`Database read failed: ${error.message}`);
  if (!university) return null;
  const id = university.id;
  const programsQuery = db.from("programs").select("*", { count: "exact" }).eq("university_id", id).order("name").limit(PROGRAMS_SHOWN);
  const [programsResult, requirements, deadlines, costs, scholarships, parts] = await Promise.all([
    programsQuery,
    select<RequirementRow>(db.from("requirements").select("*").eq("university_id", id)),
    select<DeadlineRow>(db.from("deadlines").select("*").eq("university_id", id).order("date")),
    select<CostRow>(db.from("costs").select("*").eq("university_id", id)),
    select<ScholarshipRow>(db.from("scholarships").select("*").eq("university_id", id)),
    select<PartRow>(db.from("application_parts").select("*").eq("university_id", id)),
  ]);
  if (programsResult.error) throw new Error(`Database read failed: ${programsResult.error.message}`);
  const programs = (programsResult.data ?? []) as ProgramRow[];
  const sources = await loadSources([
    university.admit_rate_source_id,
    ...[programs, requirements, deadlines, costs, scholarships, parts].flat().map((r) => r.source_id),
  ]);
  const [record] = groupRecords({
    sources: Object.values(sources), universities: [university], programs, requirements, deadlines, costs, scholarships, application_parts: parts,
  });
  return { record, programTotal: programsResult.count ?? programs.length };
}

export interface UniversityPageData {
  record: UniversityRecord;
  programTotal: number;
  isChecked: boolean;
  student: Student | null;
  /** Only for a logged-in student and a hand-checked university (MATCHING_DATA_TIER). */
  card: UniversityCard | null;
  rates: Record<string, number>;
  rateDates: Record<string, string>;
}

export async function loadUniversityPage(slug: string): Promise<UniversityPageData | null> {
  const [found, student] = await Promise.all([loadAnyRecord(slug), getStudent()]);
  if (!found) return null;
  const isChecked = found.record.university.data_tier === MATCHING_DATA_TIER;
  let card: UniversityCard | null = null;
  let rates: Record<string, number> = {};
  let rateDates: Record<string, string> = {};
  if (student && isChecked) {
    const loaded = await loadRates();
    rates = loaded.rates;
    rateDates = loaded.dates;
    card = evaluateUniversity(student.input, found.record, rates, todayIso());
  }
  return { ...found, isChecked, student, card, rates, rateDates };
}
