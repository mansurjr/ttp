// Reads for the university page (spec F4). Server only, public data. The Explorer list is in ./explorer.ts.
import "server-only";
import { MATCHING_DATA_TIER } from "@/config/settings";
import { createClient } from "@/lib/supabase/server";
import {
  evaluateUniversity, groupRecords,
  type CostRow, type DeadlineRow, type PartRow, type ProgramRow, type RequirementRow,
  type ScholarshipRow, type SourceRow, type UniversityCard, type UniversityRecord, type UniversityRow,
} from "@/logic/evaluate";
import { loadRates, loadRecordBySlug } from "./catalog";
import { getStudent, todayIso, type Student } from "./student";

/** How many programs the university page lists (spec F4: "matching programs", kept short). */
export const PROGRAMS_SHOWN = 12;
/** Degree length for the 4-year view when the program data has no length (spec F6, 2.5 part 3). */
export const DEFAULT_DEGREE_YEARS = 4;

async function select<T>(query: PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const { data, error } = await query;
  if (error) throw new Error(`Database read failed: ${error.message}`);
  return data ?? [];
}

async function loadSources(ids: (string | null)[]): Promise<Record<string, SourceRow>> {
  const unique = [...new Set(ids.filter((id): id is string => !!id))];
  if (!unique.length) return {};
  const db = await createClient();
  const rows = await select<SourceRow>(db.from("sources").select("*").in("id", unique));
  return Object.fromEntries(rows.map((s) => [s.id, s]));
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
    card = evaluateUniversity(student.input, found.record, rates, todayIso(student.timeZone));
  }
  return { ...found, isChecked, student, card, rates, rateDates };
}
