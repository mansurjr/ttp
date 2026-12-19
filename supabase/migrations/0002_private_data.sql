-- Private data (spec 7.3): each student sees only their own rows.
-- Deleting a profile deletes everything below it (spec 7.5 "Delete my account").
-- Anonymous demo users are 'authenticated' in Supabase, so the same rules cover them.

create table public.profiles (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null unique references auth.users (id) on delete cascade,
  first_name         text,
  citizenship        char(2),
  residence_country  char(2),
  birth_year         integer,
  graduation_year    integer,
  entry_year         integer,
  gpa_value          numeric(6, 2),        -- saved exactly as entered (spec F3)
  gpa_scale          text,                 -- '4', '5', '10', '100' or 'other'
  diploma_type       text check (diploma_type in ('national', 'a_level', 'ib', 'ap', 'other')),
  major              text,
  second_major       text,
  degree_level       text not null default 'bachelor',
  budget_amount      numeric(14, 2),
  budget_currency    char(3),
  funding_need       text check (funding_need in ('none', 'partial', 'nearly_full')),
  wanted_countries   char(2)[] not null default '{}',
  avoided_countries  char(2)[] not null default '{}',
  onboarding_step    integer not null default 0,
  is_demo_copy       boolean not null default false,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

-- The profile of the logged-in user. Used by every private policy.
create or replace function public.my_profile_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.profiles where user_id = auth.uid()
$$;

create table public.test_scores (
  id             uuid primary key default gen_random_uuid(),
  profile_id     uuid not null references public.profiles (id) on delete cascade,
  test_type      text not null check (test_type in ('sat', 'ielts', 'toefl', 'duolingo', 'act')),
  status         text not null check (status in ('taken', 'planned', 'not_taken')),
  overall        numeric(6, 2),            -- never 0 for "not taken" (spec F3)
  section_scores jsonb,
  score_scale    text,                     -- e.g. 'toefl_1_6' or 'toefl_0_120'
  test_date      date,
  check (status = 'taken' or overall is null)
);

create table public.activities (
  id              uuid primary key default gen_random_uuid(),
  profile_id      uuid not null references public.profiles (id) on delete cascade,
  name            text not null,
  category        text,
  role            text,
  organization    text,
  description     text,
  hours_per_week  numeric(5, 1),
  weeks_per_year  integer,
  start_date      date,
  end_date        date,
  number_result   text,
  recognition     text,
  proof_url       text,
  linked_to_major boolean,
  sort_order      integer not null default 0
);

create table public.portfolio_items (
  id             uuid primary key default gen_random_uuid(),
  profile_id     uuid not null references public.profiles (id) on delete cascade,
  kind           text not null check (kind in ('project', 'award', 'certificate')),
  title          text not null,
  description    text,
  role           text,
  tools          text,
  link           text,
  level          text check (level in ('school', 'city', 'national', 'international')),
  date           date,
  proof_url      text,
  sort_order     integer not null default 0,
  show_in_resume boolean not null default true
);

create table public.honors (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  title      text not null,
  level      text check (level in ('school', 'city', 'national', 'international')),
  year       integer
);

create table public.essays (
  id            uuid primary key default gen_random_uuid(),
  profile_id    uuid not null references public.profiles (id) on delete cascade,
  university_id uuid references public.universities (id),
  type          text not null,
  question_text text,
  limit_value   integer,
  limit_unit    text check (limit_unit in ('words', 'characters')),
  status        text not null default 'draft' check (status in ('draft', 'checked', 'final')),
  updated_at    timestamptz not null default now()
);

create table public.essay_versions (
  id         uuid primary key default gen_random_uuid(),
  essay_id   uuid not null references public.essays (id) on delete cascade,
  number     integer not null,
  draft_text text not null,
  word_count integer not null,
  saved_at   timestamptz not null default now(),
  unique (essay_id, number)
);

create table public.checks (
  id                    uuid primary key default gen_random_uuid(),
  profile_id            uuid not null references public.profiles (id) on delete cascade,
  kind                  text not null check (kind in ('essay', 'activity', 'activity_list', 'portfolio', 'application')),
  target_id             uuid,
  input_key             text not null,
  rubric_version        text,
  model_version         text,
  code_result           jsonb,
  ai_result             jsonb,
  wrong_comment_reports jsonb not null default '[]',
  created_at            timestamptz not null default now()
);

create table public.consents (
  profile_id         uuid primary key references public.profiles (id) on delete cascade,
  share_for_training boolean not null default false,
  guardian_confirmed boolean not null default false,
  changed_at         timestamptz not null default now()
  -- The under-18 rule (spec 6.11) is checked in code, because it needs the student's age.
);

create table public.matches (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  program_id  uuid not null references public.programs (id) on delete cascade,
  list        text not null check (list in ('match', 'not_yet', 'not_fit')),
  score       integer,
  part_scores jsonb,
  level       text check (level in ('ambitious', 'target', 'more_accessible')),
  confidence  text check (confidence in ('high', 'medium', 'low')),
  reasons     jsonb,
  created_at  timestamptz not null default now()
);

create table public.funding_plans (
  id                   uuid primary key default gen_random_uuid(),
  profile_id           uuid not null references public.profiles (id) on delete cascade,
  university_id        uuid not null references public.universities (id),
  degree_years         integer,
  family_yearly_amount numeric(14, 2),
  family_currency      char(3),
  cash_before_travel   numeric(14, 2),
  cash_currency        char(3),
  cash_date            date,
  own_estimates        jsonb not null default '[]',
  unique (profile_id, university_id)
);

create table public.funding_items (
  id             uuid primary key default gen_random_uuid(),
  plan_id        uuid not null references public.funding_plans (id) on delete cascade,
  scholarship_id uuid references public.scholarships (id),
  name           text not null,
  status         text not null check (status in ('confirmed', 'potential', 'assumed', 'unavailable')),
  amount         numeric(14, 2),
  currency       char(3),
  first_year     integer,
  last_year      integer,
  switched_on    boolean not null default true
);

create table public.funding_scenarios (
  id         uuid primary key default gen_random_uuid(),
  plan_id    uuid not null references public.funding_plans (id) on delete cascade,
  name       text not null,
  type       text not null check (type in ('best', 'my_plan', 'stress')),
  settings   jsonb not null,
  result     jsonb not null,
  created_at timestamptz not null default now()
);

create table public.tasks (
  id            uuid primary key default gen_random_uuid(),
  profile_id    uuid not null references public.profiles (id) on delete cascade,
  university_id uuid references public.universities (id),
  title         text not null,
  description   text,
  due_date      date,
  priority      text check (priority in ('urgent', 'high', 'normal', 'low')),
  status        text not null default 'not_started' check (status in ('not_started', 'in_progress', 'done')),
  created_by    text not null check (created_by in ('student', 'ai', 'code')),
  completed_at  timestamptz
);

create table public.ai_reports (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid not null references public.profiles (id) on delete cascade,
  profile_hash text not null,
  report       jsonb not null,
  is_saved_example boolean not null default false,  -- spec 6.7
  created_at   timestamptz not null default now()
);

create table public.ai_usage (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  date       date not null,
  questions  integer not null default 0,
  tokens     integer not null default 0,
  primary key (profile_id, date)
);

create table public.chosen_paths (
  id                 uuid primary key default gen_random_uuid(),
  profile_id         uuid not null references public.profiles (id) on delete cascade,
  scenario_type      text not null,
  change             jsonb not null,
  opened_program_ids uuid[] not null default '{}',
  approved_at        timestamptz not null default now()
);

create table public.conversations (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  role            text not null check (role in ('user', 'assistant')),
  content         jsonb not null,
  created_at      timestamptz not null default now()
);

create table public.saved_universities (
  profile_id    uuid not null references public.profiles (id) on delete cascade,
  university_id uuid not null references public.universities (id) on delete cascade,
  status        text not null default 'planning' check (status in ('planning', 'applying', 'submitted', 'decision')),
  primary key (profile_id, university_id)
);

-- Usage counters for the pitch ("real users", spec 1.7). No personal data.
create table public.usage_events (
  id         bigint generated always as identity primary key,
  event      text not null check (event in ('demo_started', 'signed_up', 'onboarding_done', 'cost_xray_opened', 'advisor_question', 'feedback')),
  detail     jsonb,
  created_at timestamptz not null default now()
);

-- Row Level Security --------------------------------------------------------

alter table public.profiles enable row level security;
create policy profiles_own on public.profiles for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Tables with a profile_id column.
do $$
declare t text;
begin
  foreach t in array array['test_scores', 'activities', 'portfolio_items', 'honors', 'essays', 'checks',
                           'consents', 'matches', 'funding_plans', 'tasks', 'ai_reports', 'ai_usage',
                           'chosen_paths', 'conversations', 'saved_universities']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for all to authenticated using (profile_id = public.my_profile_id()) with check (profile_id = public.my_profile_id())', t || '_own', t);
  end loop;
end $$;

-- Tables that belong to a parent row.
alter table public.essay_versions enable row level security;
create policy essay_versions_own on public.essay_versions for all to authenticated
  using (essay_id in (select id from public.essays where profile_id = public.my_profile_id()))
  with check (essay_id in (select id from public.essays where profile_id = public.my_profile_id()));

alter table public.funding_items enable row level security;
create policy funding_items_own on public.funding_items for all to authenticated
  using (plan_id in (select id from public.funding_plans where profile_id = public.my_profile_id()))
  with check (plan_id in (select id from public.funding_plans where profile_id = public.my_profile_id()));

alter table public.funding_scenarios enable row level security;
create policy funding_scenarios_own on public.funding_scenarios for all to authenticated
  using (plan_id in (select id from public.funding_plans where profile_id = public.my_profile_id()))
  with check (plan_id in (select id from public.funding_plans where profile_id = public.my_profile_id()));

alter table public.messages enable row level security;
create policy messages_own on public.messages for all to authenticated
  using (conversation_id in (select id from public.conversations where profile_id = public.my_profile_id()))
  with check (conversation_id in (select id from public.conversations where profile_id = public.my_profile_id()));

-- Usage events: written by the server only (service role). Nobody reads them from the app.
alter table public.usage_events enable row level security;

-- Team-only tables (spec 7.3): RLS on, no policies, so only the service role can use them.
create table public.test_items (
  id             uuid primary key default gen_random_uuid(),
  kind           text not null,
  type           text,
  text           text not null,
  labels         jsonb not null default '{}',
  origin         text not null,
  rubric_version text
);
create table public.eval_runs (
  id             uuid primary key default gen_random_uuid(),
  model_version  text not null,
  prompt_version text not null,
  rubric_version text not null,
  numbers        jsonb not null,
  run_at         timestamptz not null default now()
);
create table public.training_examples (
  id              uuid primary key default gen_random_uuid(),
  cleaned_text    text not null,
  approved_answer jsonb not null,
  origin          text not null check (origin in ('team_practice', 'student_consented'))
);
alter table public.test_items enable row level security;
alter table public.eval_runs enable row level security;
alter table public.training_examples enable row level security;
