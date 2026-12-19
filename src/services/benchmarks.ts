// Median and average of every university in our list, for "How it compares" on the university page.
// Server only. Public data, so one copy is shared by all visitors and rebuilt every few hours.
import "server-only";
import { BENCHMARKS_CACHE_HOURS } from "@/config/settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildBenchmarks, universityFigures, yearlyTuition, type BenchmarkRow, type Benchmarks, type TuitionRow } from "@/logic/benchmarks";
import type { UniversityRecord } from "@/logic/evaluate";
import { loadRates } from "./catalog";

const PAGE = 1000; // PostgREST returns at most 1000 rows per request

async function readAll<T>(fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await fetchPage(from, from + PAGE - 1);
    if (error) throw new Error(`Benchmarks read failed: ${error.message}`);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}

async function build(): Promise<Benchmarks> {
  const db = createAdminClient();
  const [universities, costs, sats, { rates }] = await Promise.all([
    readAll<{ id: string; admit_rate: number | null }>((from, to) => db.from("universities").select("id, admit_rate").order("id").range(from, to)),
    readAll<TuitionRow>((from, to) =>
      db.from("costs").select("university_id, program_id, amount_min, amount_max, currency, payment_frequency")
        .eq("category", "tuition").eq("phase", "yearly").order("id").range(from, to)),
    readAll<{ university_id: string; range_low: number | null; range_high: number | null }>((from, to) =>
      db.from("requirements").select("university_id, range_low, range_high").eq("type", "sat_total").is("program_id", null).order("id").range(from, to)),
    loadRates(),
  ]);

  const tuitionBy = new Map<string, TuitionRow[]>();
  for (const c of costs) tuitionBy.set(c.university_id, [...(tuitionBy.get(c.university_id) ?? []), c]);
  const satBy = new Map(sats.map((s) => [s.university_id, s]));
  const rows: BenchmarkRow[] = universities.map((u) => {
    const sat = satBy.get(u.id);
    return universityFigures({
      admitRate: u.admit_rate == null ? null : Number(u.admit_rate),
      tuition: yearlyTuition(tuitionBy.get(u.id) ?? []),
      satTotal: sat ? { low: sat.range_low == null ? null : Number(sat.range_low), high: sat.range_high == null ? null : Number(sat.range_high) } : null,
      rates,
    });
  });
  return buildBenchmarks(rows);
}

let cached: { at: number; value: Promise<Benchmarks> } | null = null;

export function loadBenchmarks(): Promise<Benchmarks> {
  if (!cached || Date.now() - cached.at > BENCHMARKS_CACHE_HOURS * 3_600_000) {
    const value = build();
    cached = { at: Date.now(), value };
    // A failed read is not kept, so the next visit tries again.
    value.catch(() => { if (cached?.value === value) cached = null; });
  }
  return cached.value;
}

/** This university's figures next to the benchmarks, in the same units. */
export async function loadCompare(record: UniversityRecord): Promise<{ benchmarks: Benchmarks; figures: BenchmarkRow }> {
  const [benchmarks, { rates }] = await Promise.all([loadBenchmarks(), loadRates()]);
  // select("*") also returns program_id, which the shared row types leave out.
  const withProgram = <T extends object>(row: T) => row as T & { program_id?: string | null };
  const tuition = record.costs
    .filter((c) => c.category === "tuition" && c.phase === "yearly")
    .map((c) => ({ ...c, program_id: withProgram(c).program_id ?? null }));
  const sat = record.requirements.find((r) => r.type === "sat_total" && !withProgram(r).program_id);
  const figures = universityFigures({
    admitRate: record.university.admit_rate == null ? null : Number(record.university.admit_rate),
    tuition: yearlyTuition(tuition.map((c) => ({ ...c, amount_min: c.amount_min == null ? null : Number(c.amount_min), amount_max: c.amount_max == null ? null : Number(c.amount_max) }))),
    satTotal: sat ? { low: sat.range_low == null ? null : Number(sat.range_low), high: sat.range_high == null ? null : Number(sat.range_high) } : null,
    rates,
  });
  return { benchmarks, figures };
}
