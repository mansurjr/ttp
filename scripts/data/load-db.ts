// Loads the generated data into Postgres (Supabase). Safe to run again: rows have stable IDs.
// Needs DATABASE_URL in .env.local (Supabase → Project Settings → Database → Connection string).
// Run the migrations in supabase/migrations first.

import { Client } from "pg";
import { buildChecked } from "./checked";
import { mergeDatasets, paths, readJson, type Dataset, type ExchangeRateRow } from "./lib";

export type Query = (sql: string, params?: unknown[]) => Promise<unknown>;

const CHUNK = 2000;

async function upsert(query: Query, table: string, rows: object[], conflict = "id"): Promise<void> {
  if (!rows.length) return;
  const columns = Object.keys(rows[0]);
  const list = columns.map((c) => `"${c}"`).join(", ");
  const keys = conflict.split(",").map((k) => k.trim());
  const updates = columns.filter((c) => !keys.includes(c)).map((c) => `"${c}" = excluded."${c}"`).join(", ");
  for (let i = 0; i < rows.length; i += CHUNK) {
    await query(
      `insert into ${table} (${list})
       select ${list} from json_populate_recordset(null::${table}, $1::json)
       on conflict (${conflict}) do update set ${updates}`,
      [JSON.stringify(rows.slice(i, i + CHUNK))],
    );
  }
  console.log(`  ${table}: ${rows.length}`);
}

export async function loadAll(query: Query): Promise<void> {
  const scorecard = readJson<Dataset>(paths.scorecardOut);
  const rates = readJson<{ rows: ExchangeRateRow[] }>(paths.ratesOut);
  const staging = readJson<Record<string, unknown>[]>(paths.stagingOut);
  if (!scorecard || !rates) throw new Error("Run npm run data:all first");
  const ds = mergeDatasets(scorecard, buildChecked());

  console.log("Loading shared data...");
  await upsert(query, "public.sources", ds.sources);
  await upsert(query, "public.universities", ds.universities);

  // Rows that the checked data replaced (for example MIT's bulk costs) are removed.
  const checkedIds = ds.universities.filter((u) => u.data_tier === "checked").map((u) => u.id);
  for (const [table, rows] of [
    ["costs", ds.costs], ["requirements", ds.requirements], ["deadlines", ds.deadlines],
    ["programs", ds.programs], ["scholarships", ds.scholarships], ["application_parts", ds.application_parts],
  ] as const) {
    const keep = rows.filter((r) => checkedIds.includes(r.university_id ?? "")).map((r) => r.id);
    await query(`delete from public.${table} where university_id = any($1::uuid[]) and not (id = any($2::uuid[]))`, [checkedIds, keep]);
  }

  await upsert(query, "public.programs", ds.programs);
  await upsert(query, "public.requirements", ds.requirements);
  await upsert(query, "public.deadlines", ds.deadlines);
  await upsert(query, "public.costs", ds.costs);
  await upsert(query, "public.scholarships", ds.scholarships);
  await upsert(query, "public.application_parts", ds.application_parts);
  await upsert(query, "public.exchange_rates", rates.rows, "currency, rate_date");

  if (staging) {
    console.log("Loading private staging (OnePrep copy)...");
    await upsert(query, "staging.oneprep_institutions", staging, "oneprep_id");
  }
}

async function main(): Promise<void> {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // no .env.local: use the environment as it is
  }
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set. Add it to .env.local (see .env.example), then run: npm run db:load");
    process.exit(1);
  }
  // TLS follows ?sslmode= in DATABASE_URL. The self-hosted pool on ttp_old has no TLS (sslmode=disable).
  const db = new Client({ connectionString: url });
  await db.connect();
  try {
    await db.query("begin");
    await loadAll((sql, params) => db.query(sql, params as unknown[]));
    await db.query("commit");
    console.log("Done.");
  } catch (error) {
    await db.query("rollback");
    throw error;
  } finally {
    await db.end();
  }
}

if (process.argv[1]?.endsWith("load-db.ts")) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
