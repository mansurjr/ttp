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

  // The daily AI limit and the parent's confirmation are written only by the server (spec 6.6, 6.11).
  const refused = async (sql: string) => {
    try {
      await db.exec(sql);
      return false;
    } catch {
      return true;
    }
  };
  await expect("Student cannot write their own AI usage counter", await refused(`insert into public.ai_usage (profile_id, date, questions) values (public.my_profile_id(), current_date, 0)`), true);
  await expect("Student cannot set the parent's confirmation", await refused(`insert into public.consents (profile_id, share_for_training, guardian_confirmed) values (public.my_profile_id(), true, true)`), true);
  await expect("Student cannot read usage events", await refused(`select count(*) from public.usage_events`), true);
  await expect("Student cannot write usage events", await refused(`insert into public.usage_events (event) values ('demo_started')`), true);
  await db.exec(`reset role`);

  // A scholarship removed from the checked data must not break a student's funding plan.
  const [scholarship] = (await db.query<{ id: string; university_id: string }>(`select id, university_id from public.scholarships limit 1`)).rows;
  const [plan] = (await db.query<{ id: string }>(`insert into public.funding_plans (profile_id, university_id) select id, '${scholarship.university_id}' from public.profiles where user_id = '${a}' returning id`)).rows;
  await db.exec(`insert into public.funding_items (plan_id, scholarship_id, name, status) values ('${plan.id}', '${scholarship.id}', 'Test award', 'potential')`);
  const removed = !(await refused(`delete from public.scholarships where id = '${scholarship.id}'`));
  const kept = await one(`select count(*)::int as n from public.funding_items where plan_id = '${plan.id}' and scholarship_id is null`);
  await expect("Removing a scholarship keeps the student's funding item", [removed, kept.n], [true, 1]);

  // Usage events for the Insights dashboard (spec 1.7): the server records what people use, without personal data.
  const recorded = !(await refused(`insert into public.usage_events (event, visitor, detail) values ('university_viewed', 'v-hash', '{"slug":"hkust"}')`));
  await expect("Server records a university view with a hashed visitor", recorded, true);
  await expect("Unknown event names are refused", await refused(`insert into public.usage_events (event) values ('anything_else')`), true);

  // The welcome email (0010): one email_log row per account, and a second one for the same key is refused.
  const welcomed = !(await refused(`insert into public.email_log (user_id, kind, key, status) values ('${a}', 'welcome', 'welcome:${a}', 'sent')`));
  const twice = await refused(`insert into public.email_log (user_id, kind, key, status) values ('${a}', 'welcome', 'welcome:${a}', 'sent')`);
  await expect("Server logs one welcome email per account", [welcomed, twice], [true, true]);
  await expect("Unknown email kinds are refused", await refused(`insert into public.email_log (user_id, kind, key, status) values ('${a}', 'other', 'other:${a}', 'sent')`), true);

  // "Last active" in the admin panel (0011): a student's plan save moves updated_at, even if they send an old one.
  const c = "00000000-0000-0000-0000-00000000000c";
  await db.exec(`insert into auth.users values ('${c}');
    insert into public.profiles (user_id, first_name, updated_at) values ('${c}', 'Student C', '2000-01-01T00:00:00Z');`);
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${c}', false);
    update public.profiles set major = 'business', updated_at = '2000-01-01T00:00:00Z' where user_id = '${c}';
    reset role;`);
  const touched = await one(`select updated_at > '2001-01-01'::timestamptz as moved from public.profiles where user_id = '${c}'`);
  await expect("A plan save moves the profile's updated_at", touched.moved, true);

  // Essay Studio (0013): saved essays, versions, checks and "this comment is wrong" reports are private (spec 7.5).
  // The student saves the essay and the version; the server writes the check (AI results are server-only).
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${a}', false);`);
  const [essay] = (await db.query<{ id: string }>(`insert into public.essays (profile_id, type, focus) values (public.my_profile_id(), 'supplemental', 'why_us') returning id`)).rows;
  const [version] = (await db.query<{ id: string }>(`insert into public.essay_versions (essay_id, number, draft_text, word_count, char_count, questions, content)
    values ('${essay.id}', 1, 'My draft.', 2, 9, array['Why us?'], '{"type":"doc","content":[]}') returning id`)).rows;
  await expect("Student cannot write an essay check", await refused(`insert into public.checks (profile_id, kind, input_key, essay_version_id)
    values (public.my_profile_id(), 'essay', 'key-a', '${version.id}')`), true);
  await db.exec(`reset role`);
  const [check] = (await db.query<{ id: string }>(`insert into public.checks (profile_id, kind, input_key, rubric_version, essay_version_id)
    select id, 'essay', 'key-a', 'essay-rubric-v1', '${version.id}' from public.profiles where user_id = '${a}' returning id`)).rows;
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${a}', false);`);
  const reported = !(await refused(`insert into public.check_reports (profile_id, check_id, input_key, rubric_version, section, item_id, item_text)
    values (public.my_profile_id(), '${check.id}', 'key-a', 'essay-rubric-v1', 'comment', 'c1', 'A comment')`));
  const ownCheck = await one(`select count(*)::int as n from public.checks`);
  await expect("Student A reads their check and reports a comment", [ownCheck.n, reported], [1, true]);
  await expect("Unknown essay kinds are refused", await refused(`insert into public.essays (profile_id, type) values (public.my_profile_id(), 'novel')`), true);
  await db.exec(`select set_config('request.jwt.claim.sub', '${b}', false);`);
  const studioForB = await one(`select (select count(*) from public.essays)::int + (select count(*) from public.essay_versions)::int
    + (select count(*) from public.checks)::int + (select count(*) from public.check_reports)::int as n`);
  await expect("Student B sees none of Student A's essays, versions, checks or reports", studioForB.n, 0);
  await expect("Student B cannot add a version to Student A's essay", await refused(`insert into public.essay_versions (essay_id, number, draft_text, word_count)
    values ('${essay.id}', 2, 'Not mine.', 2)`), true);
  await expect("Student B cannot report on Student A's check", await refused(`insert into public.check_reports (profile_id, check_id, input_key, rubric_version, section, item_id, item_text)
    values (public.my_profile_id(), '${check.id}', 'key-a', 'essay-rubric-v1', 'comment', 'c2', 'A comment')`), true);
  await expect("Student cannot write their own essay check counter", await refused(`update public.ai_usage set essay_checks = 0`), true);
  await db.exec(`select set_config('request.jwt.claim.sub', '${a}', false); delete from public.essays where id = '${essay.id}';`);
  const left = await one(`select (select count(*) from public.essay_versions)::int + (select count(*) from public.checks)::int
    + (select count(*) from public.check_reports)::int as n`);
  await expect("Deleting an essay deletes its versions, checks and reports", left.n, 0);

  // Student workflow fixes (0014): idempotent proposal keys, unique chosen_paths, and atomic plan save rollback.
  const firstTask = !(await refused(`insert into public.tasks (profile_id, title, created_by, proposal_key)
    values (public.my_profile_id(), 'Submit MIT application', 'ai', 'mit:submit')`));
  const duplicateTask = await refused(`insert into public.tasks (profile_id, title, created_by, proposal_key)
    values (public.my_profile_id(), 'Submit MIT application', 'ai', 'mit:submit')`);
  await expect("Task proposal_key prevents duplicate saved tasks", [firstTask, duplicateTask], [true, true]);

  const firstPath = !(await refused(`insert into public.chosen_paths (profile_id, path_id, scenario_type, change)
    values (public.my_profile_id(), 'country_SA', 'countries', '{"kind":"country","add":"SA"}')`));
  const duplicatePath = await refused(`insert into public.chosen_paths (profile_id, path_id, scenario_type, change)
    values (public.my_profile_id(), 'country_SA', 'countries', '{"kind":"country","add":"SA"}')`);
  await expect("Chosen path_id prevents duplicate selections for the same path", [firstPath, duplicatePath], [true, true]);

  // Atomic save_student_plan: valid call saves profile and test scores together.
  const planOk = !(await refused(`select public.save_student_plan(
    '{"first_name":"Aziza","citizenship":"UZ","residence_country":"UZ","graduation_year":2027,"entry_year":2027,"gpa_value":4.8,"gpa_scale":"5","diploma_type":"national","major":"computer_science","second_major":"mathematics","budget_amount":3000,"budget_currency":"USD","funding_need":"nearly_full","wanted_countries":["US","HK"],"avoided_countries":[],"onboarding_step":4}'::jsonb,
    '[{"test_type":"sat","status":"taken","overall":1480,"score_scale":"400-1600"},{"test_type":"ielts","status":"taken","overall":7.5,"score_scale":"0-9"}]'::jsonb
  )`));
  const savedAfterOk = await one(`select p.major, p.graduation_year, p.second_major, (select count(*)::int from public.test_scores t where t.profile_id = p.id) as score_count from public.profiles p where p.user_id = '${a}'`);
  await expect("save_student_plan saves profile and scores atomically", [planOk, savedAfterOk.major, savedAfterOk.graduation_year, savedAfterOk.second_major, savedAfterOk.score_count], [true, "computer_science", 2027, "mathematics", 2]);

  // Failed test insert inside save_student_plan rolls back both the profile update and old test_scores delete.
  const badPlan = await refused(`select public.save_student_plan(
    '{"first_name":"Broken","citizenship":"UZ","residence_country":"UZ","graduation_year":2028,"entry_year":2028,"gpa_value":4.0,"gpa_scale":"4","diploma_type":"national","major":"law","second_major":null,"budget_amount":0,"budget_currency":"USD","funding_need":"nearly_full","wanted_countries":["DE"],"avoided_countries":[],"onboarding_step":4}'::jsonb,
    '[{"test_type":"sat","status":"not_taken","overall":1500,"score_scale":"400-1600"}]'::jsonb
  )`);
  const afterRollback = await one(`select p.first_name, p.major, (select count(*)::int from public.test_scores t where t.profile_id = p.id) as score_count from public.profiles p where p.user_id = '${a}'`);
  await expect("Failed test insert rolls back profile and preserves old test scores", [badPlan, afterRollback.first_name, afterRollback.major, afterRollback.score_count], [true, "Aziza", "computer_science", 2]);
  await db.exec(`reset role`);

  await db.close();
}

main().catch((error) => {
  console.error(`FAILED: ${(error as Error).message}`);
  process.exit(1);
});
