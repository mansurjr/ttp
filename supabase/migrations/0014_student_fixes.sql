-- Student workflow fixes (audit follow-up):
-- 1. Idempotent AI task proposals via proposal_key on public.tasks (no duplicate rows on reload or double-click).
-- 2. Unique chosen_paths per student + path_id so Next Best Move selections persist independently of the profile.
-- 3. Atomic save_student_plan() RPC so profile + test_scores update in one transaction with full rollback on error.

alter table public.tasks
  add column if not exists proposal_key text check (proposal_key is null or char_length(proposal_key) <= 200);

create unique index if not exists tasks_profile_proposal_key_idx
  on public.tasks (profile_id, proposal_key)
  where proposal_key is not null;

alter table public.chosen_paths
  add column if not exists path_id text check (path_id is null or char_length(path_id) <= 100);

create unique index if not exists chosen_paths_profile_path_id_idx
  on public.chosen_paths (profile_id, path_id)
  where path_id is not null;

-- Saves the student's plan and test scores in a single transaction (spec F3).
-- Runs as SECURITY INVOKER so RLS, auth.uid(), and protect_profile_flags apply identically to table writes.
create or replace function public.save_student_plan(p_profile jsonb, p_tests jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_profile_id uuid;
  v_wanted char(2)[];
  v_avoided char(2)[];
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select coalesce(array_agg(x::char(2)), '{}'::char(2)[])
    into v_wanted
    from jsonb_array_elements_text(coalesce(p_profile->'wanted_countries', '[]'::jsonb)) as t(x);

  select coalesce(array_agg(x::char(2)), '{}'::char(2)[])
    into v_avoided
    from jsonb_array_elements_text(coalesce(p_profile->'avoided_countries', '[]'::jsonb)) as t(x);

  select id into v_profile_id from public.profiles where user_id = v_uid;

  if v_profile_id is not null then
    update public.profiles
       set first_name        = nullif(p_profile->>'first_name', ''),
           citizenship       = nullif(p_profile->>'citizenship', '')::char(2),
           residence_country = nullif(p_profile->>'residence_country', '')::char(2),
           graduation_year   = (p_profile->>'graduation_year')::integer,
           entry_year        = (p_profile->>'entry_year')::integer,
           gpa_value         = (p_profile->>'gpa_value')::numeric(6, 2),
           gpa_scale         = nullif(p_profile->>'gpa_scale', ''),
           diploma_type      = nullif(p_profile->>'diploma_type', ''),
           major             = nullif(p_profile->>'major', ''),
           second_major      = nullif(p_profile->>'second_major', ''),
           budget_amount     = (p_profile->>'budget_amount')::numeric(14, 2),
           budget_currency   = nullif(p_profile->>'budget_currency', '')::char(3),
           funding_need      = nullif(p_profile->>'funding_need', ''),
           wanted_countries  = v_wanted,
           avoided_countries = v_avoided,
           onboarding_step   = coalesce((p_profile->>'onboarding_step')::integer, onboarding_step)
     where id = v_profile_id;
  else
    insert into public.profiles (
      user_id, first_name, citizenship, residence_country, graduation_year, entry_year,
      gpa_value, gpa_scale, diploma_type, major, second_major,
      budget_amount, budget_currency, funding_need, wanted_countries, avoided_countries,
      onboarding_step, is_demo_copy
    )
    values (
      v_uid,
      nullif(p_profile->>'first_name', ''),
      nullif(p_profile->>'citizenship', '')::char(2),
      nullif(p_profile->>'residence_country', '')::char(2),
      (p_profile->>'graduation_year')::integer,
      (p_profile->>'entry_year')::integer,
      (p_profile->>'gpa_value')::numeric(6, 2),
      nullif(p_profile->>'gpa_scale', ''),
      nullif(p_profile->>'diploma_type', ''),
      nullif(p_profile->>'major', ''),
      nullif(p_profile->>'second_major', ''),
      (p_profile->>'budget_amount')::numeric(14, 2),
      nullif(p_profile->>'budget_currency', '')::char(3),
      nullif(p_profile->>'funding_need', ''),
      v_wanted,
      v_avoided,
      coalesce((p_profile->>'onboarding_step')::integer, 4),
      false
    )
    returning id into v_profile_id;
  end if;

  delete from public.test_scores where profile_id = v_profile_id;

  insert into public.test_scores (profile_id, test_type, status, overall, score_scale)
  select
    v_profile_id,
    t->>'test_type',
    t->>'status',
    (t->>'overall')::numeric(6, 2),
    nullif(t->>'score_scale', '')
  from jsonb_array_elements(coalesce(p_tests, '[]'::jsonb)) as t;

  return v_profile_id;
end
$$;

grant execute on function public.save_student_plan(jsonb, jsonb) to authenticated;
grant execute on function public.save_student_plan(jsonb, jsonb) to service_role;
