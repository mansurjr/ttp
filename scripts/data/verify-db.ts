// Checks the migrations and the data load without a server: runs everything in PGlite
// (Postgres inside Node) with small stand-ins for Supabase's auth schema and roles.
// Then checks the security rules: anonymous visitors read shared data, students see only their own rows.

import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { loadAll } from "./load-db";

const SUPABASE_STANDINS = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema public, auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
`;

async function expect(label: string, actual: unknown, expected: unknown): Promise<void> {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`  ${ok ? "PASS" : "FAIL"} ${label}: ${JSON.stringify(actual)}${ok ? "" : ` (expected ${JSON.stringify(expected)})`}`);
  if (!ok) process.exitCode = 1;
}

async function main(): Promise<void> {
  const db = new PGlite();
  await db.exec(SUPABASE_STANDINS);

  const dir = resolve(process.cwd(), "supabase/migrations");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(resolve(dir, file), "utf8"));
    console.log(`Migration OK: ${file}`);
  }

  await loadAll((sql, params) => db.query(sql, params as unknown[]));

  console.log("Checks:");
  const one = async (sql: string) => ((await db.query<Record<string, unknown>>(sql)).rows[0] ?? {}) as Record<string, unknown>;

  const mit = await one(`select data_tier, admit_rate::text from public.universities where slug = 'massachusetts-institute-of-technology'`);
  await expect("MIT is a checked university with admit rate 4.6%", [mit.data_tier, mit.admit_rate], ["checked", "0.0460"]);
  const mitCosts = await one(`select string_agg(category || ':' || amount_min::int, ',' order by category) as c
    from public.costs c join public.universities u on u.id = c.university_id where u.slug = 'massachusetts-institute-of-technology'`);
  await expect("MIT bulk costs replaced by checked 2026-27 costs", mitCosts.c, "other:26040,tuition:66720");
  const mitSat = await one(`select policy, range_low::int as lo, range_high::int as hi from public.requirements r
    join public.universities u on u.id = r.university_id where u.slug = 'massachusetts-institute-of-technology' and r.type = 'sat_total'`);
  await expect("MIT SAT required, 1520-1580 (from Scorecard)", [mitSat.policy, mitSat.lo, mitSat.hi], ["required", 1520, 1580]);

  // Security: anonymous visitors.
  await db.exec(`set role anon`);
  const anonRead = await one(`select count(*)::int as n from public.universities`);
  await expect("Anonymous visitor can read universities", (anonRead.n as number) > 0, true);
  let blocked = false;
  try {
    await db.exec(`insert into public.sources (url, is_official, status, checked_on, checked_by) values ('x', true, 'verified', now(), 'anon')`);
  } catch {
    blocked = true;
  }
  await expect("Anonymous visitor cannot write shared data", blocked, true);
  let stagingBlocked = false;
  try {
    await db.query(`select count(*) from staging.oneprep_institutions`);
  } catch {
    stagingBlocked = true;
  }
  await expect("Anonymous visitor cannot read the OnePrep staging copy", stagingBlocked, true);
  await db.exec(`reset role`);

  // Security: two students (test 12 in spec 8.4).
  const a = "00000000-0000-0000-0000-00000000000a";
  const b = "00000000-0000-0000-0000-00000000000b";
  await db.exec(`insert into auth.users values ('${a}'), ('${b}');
    insert into public.profiles (user_id, first_name) values ('${a}', 'Student A'), ('${b}', 'Student B');`);
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${a}', false);`);
  const seen = await one(`select string_agg(first_name, ',') as names from public.profiles`);
  await expect("Student A sees only their own profile", seen.names, "Student A");
  await db.exec(`insert into public.tasks (profile_id, title, created_by) values (public.my_profile_id(), 'Ask for recommendation letters', 'student')`);
  await db.exec(`select set_config('request.jwt.claim.sub', '${b}', false);`);
  const tasksForB = await one(`select count(*)::int as n from public.tasks`);
  await expect("Student B cannot see Student A's tasks", tasksForB.n, 0);
  await db.exec(`reset role`);

  await db.close();
}

main().catch((error) => {
  console.error(`FAILED: ${(error as Error).message}`);
  process.exit(1);
});
