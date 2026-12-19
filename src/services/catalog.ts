// Reads the shared university data (public, read-only, spec 7.3). Server only.
import "server-only";
import { MATCHING_DATA_TIER } from "@/config/settings";
import { createClient } from "@/lib/supabase/server";
import { groupRecords, type Rows, type SourceRow, type UniversityRecord } from "@/logic/evaluate";

async function select<T>(query: PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const { data, error } = await query;
  if (error) throw new Error(`Database read failed: ${error.message}`);
  return data ?? [];
}

/** All hand-checked universities with their programs, rules, deadlines, costs, awards and sources. */
export async function loadCheckedRecords(): Promise<UniversityRecord[]> {
  const db = await createClient();
  const universities = await select<Rows["universities"][number]>(db.from("universities").select("*").eq("data_tier", MATCHING_DATA_TIER).order("name"));
  const ids = universities.map((u) => u.id);
  const [programs, requirements, deadlines, costs, scholarships, parts] = await Promise.all([
    select<Rows["programs"][number]>(db.from("programs").select("*").in("university_id", ids)),
    select<Rows["requirements"][number]>(db.from("requirements").select("*").in("university_id", ids)),
    select<Rows["deadlines"][number]>(db.from("deadlines").select("*").in("university_id", ids)),
    select<Rows["costs"][number]>(db.from("costs").select("*").in("university_id", ids)),
    select<Rows["scholarships"][number]>(db.from("scholarships").select("*").in("university_id", ids)),
    select<Rows["application_parts"][number]>(db.from("application_parts").select("*").in("university_id", ids)),
  ]);
  const sourceIds = [...new Set([
    ...universities.map((u) => u.admit_rate_source_id),
    ...[programs, requirements, deadlines, costs, scholarships, parts].flat().map((r) => r.source_id),
  ].filter((id): id is string => !!id))];
  const sources = await select<SourceRow>(db.from("sources").select("*").in("id", sourceIds));
  return groupRecords({ sources, universities, programs, requirements, deadlines, costs, scholarships, application_parts: parts });
}

/** Latest official rate for each currency, as units per US dollar (spec 4.5). */
export async function loadRates(): Promise<{ rates: Record<string, number>; dates: Record<string, string> }> {
  const db = await createClient();
  const rows = await select<{ currency: string; rate_date: string; units_per_usd: number }>(
    db.from("exchange_rates").select("currency, rate_date, units_per_usd").order("rate_date", { ascending: false }),
  );
  const rates: Record<string, number> = { USD: 1 };
  const dates: Record<string, string> = {};
  for (const r of rows) {
    if (rates[r.currency] != null && r.currency !== "USD") continue;
    rates[r.currency] = Number(r.units_per_usd);
    dates[r.currency] = r.rate_date;
  }
  return { rates, dates };
}

export interface ExplorerRow {
  id: string;
  slug: string;
  name: string;
  country: string;
  country_code: string;
  city: string | null;
  data_tier: string;
  admit_rate: number | null;
  costs: { category: string; amount_min: number | null; currency: string; academic_year: string | null }[];
  requirements: { type: string; policy: string; minimum: number | null }[];
  deadlines: { kind: string; date: string; entry_year: number | null }[];
}

/** The public Explorer list (spec F21): hand-checked first, then official bulk data, with search. */
export async function searchUniversities(params: { q?: string; page?: number; pageSize?: number }): Promise<{ rows: ExplorerRow[]; total: number }> {
  const db = await createClient();
  const pageSize = params.pageSize ?? 30;
  const page = Math.max(0, params.page ?? 0);
  let query = db
    .from("universities")
    .select("id, slug, name, country, country_code, city, data_tier, admit_rate, costs(category, amount_min, currency, academic_year), requirements(type, policy, minimum), deadlines(kind, date, entry_year)", { count: "exact" })
    .order("data_tier", { ascending: true }) // 'checked' before 'official_bulk'
    .order("name")
    .range(page * pageSize, page * pageSize + pageSize - 1);
  const q = params.q?.trim();
  if (q) query = query.ilike("name", `%${q.replace(/[%_]/g, "")}%`);
  const { data, error, count } = await query;
  if (error) throw new Error(`Database read failed: ${error.message}`);
  return { rows: (data ?? []) as ExplorerRow[], total: count ?? 0 };
}

export async function loadRecordBySlug(slug: string): Promise<UniversityRecord | null> {
  const records = await loadCheckedRecords();
  return records.find((r) => r.university.slug === slug) ?? null;
}
