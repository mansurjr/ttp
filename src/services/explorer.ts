// The University Explorer index (spec F21): every university in one compact list, read once and kept in
// server memory. The shared data only changes when the import script runs (spec 7.3). Server only, public data.
import "server-only";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { EXPLORER } from "@/config/settings";
import { listOptions, toExplorerItem, type ExplorerItem, type ExplorerOptions, type ExplorerRow } from "@/logic/explorer";
import { todayIso } from "./student";

/** What a source label needs (SourceLabel in src/components/ui/ui.tsx). */
export interface SourceLite {
  id: string;
  url: string;
  status: string;
  checked_on: string;
  academic_year: string | null;
}

export interface ExplorerIndex {
  items: ExplorerItem[];
  /** Sources of every tuition, waiver and deadline in the list, by ID (spec F4: every fact keeps its source). */
  sources: Record<string, SourceLite>;
  options: ExplorerOptions;
  rates: Record<string, number>;
  /** The date of each saved rate, shown next to every converted amount (spec 4.5). */
  rateDates: Record<string, string>;
}

/**
 * The index is shared by every visitor, so it is read with the public key and no cookies: one visitor's
 * expired session must never break the list for everyone. The shared tables are readable by anon (0001).
 */
function publicClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
type Db = ReturnType<typeof publicClient>;

// Only the columns the list needs. Embedded rows are filtered on the server, so programs stay small.
const SOURCE = "source:sources(id, url, status, checked_on, academic_year)";
const COLUMNS = [
  "id, slug, name, country, country_code, city, data_tier, type, website, logo_url, admit_rate",
  `costs(category, amount_min, amount_max, currency, academic_year, payment_frequency, source_id, ${SOURCE})`,
  "requirements(type, policy, minimum, range_low, range_high)",
  `deadlines(kind, date, round, source_id, ${SOURCE})`,
  "programs(major_group)",
  `scholarships(type, certainty, covers, amount_kind, source_id, ${SOURCE})`,
].join(", ");

// PostgREST may send numeric columns as strings, so numbers are read with care.
const num = z.preprocess((v) => (typeof v === "string" ? Number(v) : v), z.number().finite()).nullable();
const Source = z.object({ id: z.string(), url: z.string(), status: z.string(), checked_on: z.string(), academic_year: z.string().nullable() }).nullable();
const Row = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  country: z.string(),
  country_code: z.string(),
  city: z.string().nullable(),
  data_tier: z.string(),
  type: z.string().nullable(),
  website: z.string().nullable(),
  logo_url: z.string().nullable().optional(),
  admit_rate: num,
  costs: z.array(z.object({
    category: z.string(), amount_min: num, amount_max: num, currency: z.string(), academic_year: z.string().nullable(),
    payment_frequency: z.string().nullable(), source_id: z.string().nullable(), source: Source,
  })),
  requirements: z.array(z.object({ type: z.string(), policy: z.string(), minimum: num, range_low: num, range_high: num })),
  deadlines: z.array(z.object({ kind: z.string(), date: z.string(), round: z.string(), source_id: z.string().nullable(), source: Source })),
  programs: z.array(z.object({ major_group: z.string().nullable() })),
  scholarships: z.array(z.object({
    type: z.string().nullable(), certainty: z.string(), covers: z.array(z.string()), amount_kind: z.string().nullable(),
    source_id: z.string().nullable(), source: Source,
  })),
});
type LoadedRow = z.infer<typeof Row>;

const Rate = z.object({ currency: z.string(), rate_date: z.string(), units_per_usd: num });

/** PostgREST sends at most 1000 rows per request, so we read the list in pages. */
const REQUEST_ROWS = 1000;

async function loadRows(db: Db): Promise<LoadedRow[]> {
  const page = (from: number, to: number, count = false) =>
    db
      .from("universities")
      .select(COLUMNS, count ? { count: "exact" } : undefined)
      .eq("costs.category", "tuition")
      .eq("requirements.type", "sat_total")
      .is("requirements.program_id", null)
      .eq("deadlines.kind", "application")
      .eq("programs.degree_level", "bachelor")
      .order("id")
      .range(from, to);

  const read = async (request: ReturnType<typeof page>) => {
    const { data, error, count } = await request;
    if (error) throw new Error(`Database read failed: ${error.message}`);
    return { rows: z.array(Row).parse(data ?? []), count };
  };

  // The first page also tells us the total. The server may cap a page below what we ask for,
  // so the next pages use the size it really sent.
  const head = await read(page(0, REQUEST_ROWS - 1, true));
  const total = head.count ?? head.rows.length;
  const step = head.rows.length;
  if (!step || step >= total) return head.rows;
  const offsets = Array.from({ length: Math.ceil((total - step) / step) }, (_, i) => step * (i + 1));
  const rest = await Promise.all(offsets.map((from) => read(page(from, from + step - 1))));
  return [...head.rows, ...rest.flatMap((r) => r.rows)];
}

/** Latest official rate for each currency, as units per US dollar (spec 4.5), like loadRates in catalog.ts. */
async function loadPublicRates(db: Db): Promise<{ rates: Record<string, number>; dates: Record<string, string> }> {
  const { data, error } = await db.from("exchange_rates").select("currency, rate_date, units_per_usd").order("rate_date", { ascending: false });
  if (error) throw new Error(`Database read failed: ${error.message}`);
  const rates: Record<string, number> = { USD: 1 };
  const dates: Record<string, string> = {};
  for (const r of z.array(Rate).parse(data ?? [])) {
    if (r.currency === "USD" || rates[r.currency] != null || r.units_per_usd == null) continue; // newest first
    rates[r.currency] = r.units_per_usd;
    dates[r.currency] = r.rate_date;
  }
  return { rates, dates };
}

async function buildIndex(today: string): Promise<ExplorerIndex> {
  const db = publicClient();
  const [rows, { rates, dates }] = await Promise.all([loadRows(db), loadPublicRates(db)]);
  const sources: Record<string, SourceLite> = {};
  for (const row of rows) {
    for (const fact of [...row.costs, ...row.deadlines, ...row.scholarships]) if (fact.source) sources[fact.source.id] = fact.source;
  }
  const items = rows.map((row) => toExplorerItem(row satisfies ExplorerRow, rates, today));
  return { items, sources, options: listOptions(items), rates, rateDates: dates };
}

let cached: { promise: Promise<ExplorerIndex>; expires: number; day: string } | null = null;

/**
 * The whole list, read at most once every EXPLORER.indexTtlMs and again when the date changes
 * (the next open deadline depends on today). Visitors at the same moment share one read.
 */
export function getExplorerIndex(): Promise<ExplorerIndex> {
  const now = Date.now();
  const today = todayIso();
  if (cached && cached.expires > now && cached.day === today) return cached.promise;
  const promise = buildIndex(today);
  const entry = { promise, expires: now + EXPLORER.indexTtlMs, day: today };
  cached = entry;
  // A failed read is never kept: the next visitor tries again.
  promise.catch(() => {
    if (cached === entry) cached = null;
  });
  return promise;
}

/** The sources of the tuition (or tuition waiver) and deadline shown for these universities. */
export function sourcesFor(index: ExplorerIndex, items: ExplorerItem[]): Record<string, SourceLite> {
  const ids = items.flatMap((i) => [i.tuition?.original.sourceId, i.tuitionWaived?.sourceId, i.nextDeadline?.sourceId]);
  return Object.fromEntries(ids.filter((id): id is string => !!id && !!index.sources[id]).map((id) => [id, index.sources[id]]));
}
