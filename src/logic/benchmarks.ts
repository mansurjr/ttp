// "How it compares" (university page): one university next to the median and average of every university
// in our list. Pure: rows in, numbers out. Unknown values are left out, never counted as 0 (spec 1.6 rule 2).
import { toUsdCents } from "./funding";

export interface Summary {
  median: number;
  average: number;
  count: number;
}

export interface BenchmarkRow {
  /** Yearly tuition in US cents. */
  tuitionCents: number | null;
  /** Share of applicants admitted, 0 to 1. */
  admitRate: number | null;
  satLow: number | null;
  satHigh: number | null;
}

export interface Benchmarks {
  tuitionCents: Summary | null;
  admitRate: Summary | null;
  /** Middle of each published SAT middle-50% range. */
  satMid: Summary | null;
}

export function summarize(values: number[], decimals = 0): Summary | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const average = sorted.reduce((sum, v) => sum + v, 0) / sorted.length;
  const round = (v: number) => Number(v.toFixed(decimals));
  return { median: round(median), average: round(average), count: sorted.length };
}

const known = (values: (number | null)[]) => values.filter((v): v is number => v != null && Number.isFinite(v));

export function buildBenchmarks(rows: BenchmarkRow[]): Benchmarks {
  return {
    tuitionCents: summarize(known(rows.map((r) => r.tuitionCents))),
    admitRate: summarize(known(rows.map((r) => r.admitRate)), 4),
    satMid: summarize(known(rows.map((r) => (r.satLow != null && r.satHigh != null ? (r.satLow + r.satHigh) / 2 : null)))),
  };
}

/** One university's figures in the same units as the benchmarks. A currency without a rate gives null. */
export function universityFigures(input: {
  admitRate: number | null;
  /** Yearly tuition lines (tuition and required fees), in their own currency. */
  tuition: { amountMin: number; amountMax: number; currency: string }[];
  satTotal: { low: number | null; high: number | null } | null;
  rates: Record<string, number>;
}): BenchmarkRow {
  let tuitionCents: number | null = input.tuition.length ? 0 : null;
  for (const line of input.tuition) {
    if (tuitionCents == null) break;
    if (line.currency !== "USD" && !input.rates[line.currency]) tuitionCents = null;
    else tuitionCents += toUsdCents((line.amountMin + line.amountMax) / 2, line.currency, input.rates);
  }
  return { tuitionCents, admitRate: input.admitRate, satLow: input.satTotal?.low ?? null, satHigh: input.satTotal?.high ?? null };
}

// Yearly amount from a payment frequency; a one-time charge is not a yearly tuition.
const PER_YEAR: Record<string, number> = { yearly: 1, semester: 2, monthly: 12 };

export interface TuitionRow {
  university_id: string;
  program_id: string | null;
  amount_min: number | null;
  amount_max: number | null;
  currency: string;
  payment_frequency: string | null;
}

/** One yearly tuition line per university: the university-wide price first, then the first program's. */
export function yearlyTuition(rows: TuitionRow[]): { amountMin: number; amountMax: number; currency: string }[] {
  const row = rows.find((r) => r.program_id == null) ?? rows[0];
  if (!row) return [];
  const perYear = PER_YEAR[row.payment_frequency ?? "yearly"];
  const low = row.amount_min ?? row.amount_max;
  const high = row.amount_max ?? row.amount_min;
  if (!perYear || low == null || high == null) return [];
  return [{ amountMin: Number(low) * perYear, amountMax: Number(high) * perYear, currency: row.currency }];
}
