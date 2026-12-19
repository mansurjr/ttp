-- Shared data (spec 7.3): everyone can read, nobody can change from the app.
-- Writes happen only with the service role (seed and import scripts).
-- Money is numeric, never float (spec 4.5).


-- Every important fact points to one source row (spec F4 status labels).
create table public.sources (
  id            uuid primary key default gen_random_uuid(),
  url           text not null,
  page_title    text,
  publisher     text,                      -- e.g. 'MIT', 'US Department of Education (College Scorecard)'
  is_official   boolean not null,
  academic_year text,                      -- e.g. '2025-26'; null when the page does not say
  status        text not null check (status in ('verified', 'last_cycle', 'unverified', 'not_confirmed')),
  checked_on    date not null,
  checked_by    text not null,             -- a person, or 'script:<name>' for automatic imports
  note          text,
  created_at    timestamptz not null default now()
);

create table public.universities (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique,
  name             text not null,
  country_code     char(2) not null,
  country          text not null,
  city             text,
  region           text,                   -- US state, province
  type             text check (type in ('public', 'private_nonprofit', 'private_for_profit', 'unknown')),
  website          text,
  admissions_url   text,
  net_price_calculator_url text,
  admit_rate       numeric(6, 4) check (admit_rate between 0 and 1),
  admit_rate_source_id uuid references public.sources (id),
  highly_selective boolean,                -- null = not confirmed
  highly_selective_source_id uuid references public.sources (id),
  -- 'checked': hand-checked (spec 5.4), used by matching, FutureProof, the engine and the advisor.
  -- 'official_bulk': loaded from an official bulk file (College Scorecard). Explorer only.
  data_tier        text not null default 'official_bulk' check (data_tier in ('checked', 'official_bulk')),
  scorecard_unitid integer unique,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index universities_country_idx on public.universities (country_code);
create index universities_tier_idx on public.universities (data_tier);

create table public.programs (
  id             uuid primary key default gen_random_uuid(),
  university_id  uuid not null references public.universities (id) on delete cascade,
  name           text not null,
  degree_level   text not null check (degree_level in ('bachelor', 'master', 'phd', 'foundation', 'other')),
  major_group    text,                     -- our own group, e.g. 'computer_science'
  cip_code       text,                     -- US classification code, when known
  language       text,
  duration_years numeric(3, 1),
  source_id      uuid references public.sources (id),
  unique (university_id, name, degree_level)
);
create index programs_university_idx on public.programs (university_id);

-- Requirements can belong to the whole university or to one program.
create table public.requirements (
  id            uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.universities (id) on delete cascade,
  program_id    uuid references public.programs (id) on delete cascade,
  type          text not null check (type in (
                  'sat_total', 'sat_math', 'sat_reading_writing', 'act_composite',
                  'ielts', 'toefl_ibt_2026', 'toefl_ibt_legacy', 'duolingo',
                  'step', 'diploma', 'own_exam', 'graduation_window', 'age', 'residence')),
  policy        text not null check (policy in ('required', 'recommended', 'considered', 'optional', 'not_used', 'unknown')),
  minimum       numeric(8, 2),
  range_low     numeric(8, 2),             -- published middle 50%: 25th percentile
  range_high    numeric(8, 2),             -- published middle 50%: 75th percentile
  range_is_derived boolean not null default false,  -- true when we add section ranges together
  accepted_diplomas text[],
  rule          jsonb,                     -- e.g. {"graduated_within_years": 2} or {"must_live_outside": "SA"}
  source_id     uuid references public.sources (id)
);
create index requirements_university_idx on public.requirements (university_id);

create table public.deadlines (
  id            uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.universities (id) on delete cascade,
  program_id    uuid references public.programs (id) on delete cascade,
  entry_year    integer,
  round         text not null,             -- 'early_decision_1', 'regular', 'rolling_final', 'sat_track', ...
  kind          text not null check (kind in ('application', 'aid', 'opens')),
  date          date not null,
  year_confirmed boolean not null default true,  -- false when the page shows only day and month
  time          time,                      -- only when officially published (spec 4.5)
  timezone      text,
  source_id     uuid references public.sources (id)
);
create index deadlines_university_idx on public.deadlines (university_id);

create table public.costs (
  id                uuid primary key default gen_random_uuid(),
  university_id     uuid not null references public.universities (id) on delete cascade,
  program_id        uuid references public.programs (id) on delete cascade,
  category          text not null check (category in (
                      'tuition', 'fees', 'books', 'housing', 'food', 'room_board', 'transport', 'personal',
                      'insurance', 'visa', 'flight', 'housing_deposit', 'enrollment_deposit', 'first_weeks',
                      'application_fee', 'other')),
  phase             text not null default 'yearly' check (phase in ('yearly', 'arrival')),
  applies_to_years  integer[],             -- null = every year of the degree
  amount_min        numeric(14, 2),
  amount_max        numeric(14, 2),
  currency          char(3) not null,
  payment_frequency text check (payment_frequency in ('once', 'monthly', 'semester', 'yearly')),
  payment_timing    text,
  is_mandatory      boolean not null default true,
  academic_year     text,
  note              text,
  source_id         uuid references public.sources (id),
  check (amount_min is not null or amount_max is not null)
);
create index costs_university_idx on public.costs (university_id);

-- The scholarships table IS the list of funding sources (spec 7.3, FutureProof).
create table public.scholarships (
  id                    uuid primary key default gen_random_uuid(),
  university_id         uuid references public.universities (id) on delete cascade,  -- null for government programs
  name                  text not null,
  organization          text,
  type                  text check (type in ('full_ride', 'full_tuition', 'partial', 'need_based', 'tuition_waiver', 'stipend', 'travel_grant')),
  covers                text[] not null default '{}',  -- tuition, housing, food, travel, stipend, insurance, books
  amount_kind           text check (amount_kind in ('fixed', 'full_tuition', 'full_need')),
  amount_max            numeric(14, 2),
  currency              char(3),
  duration_years        integer,
  renewal_type          text not null default 'unknown' check (renewal_type in ('one_time', 'renewable', 'conditional', 'unknown')),
  renewal_conditions    text,
  combine_rule          text not null default 'unknown' check (combine_rule in ('can', 'cannot', 'limit', 'unknown')),
  cannot_combine_with   uuid[],
  combine_limit_amount  numeric(14, 2),
  payment_timing        text,
  certainty             text not null default 'unclear' check (certainty in ('policy', 'competitive', 'unclear')),
  citizenship_rule      text not null default 'not_confirmed' check (citizenship_rule in ('all', 'listed', 'not_confirmed')),
  eligible_citizenships char(2)[],         -- used when citizenship_rule = 'listed'
  obligations           text,              -- e.g. 'work in the home country for 5 years'
  rules                 jsonb,
  deadline              date,
  application_needed    boolean,
  -- Government programs: the universities where the award can be used.
  partner_university_ids uuid[],
  source_id             uuid references public.sources (id)
);
create index scholarships_university_idx on public.scholarships (university_id);

create table public.application_parts (
  id              uuid primary key default gen_random_uuid(),
  university_id   uuid not null references public.universities (id) on delete cascade,
  part            text not null check (part in (
                    'personal_statement', 'supplemental', 'short_answers', 'resume', 'achievements',
                    'portfolio', 'recommendation', 'video', 'exam', 'interview')),
  status          text not null check (status in ('required', 'recommended', 'optional', 'not_stated')),
  count           integer,
  limit_value     integer,
  limit_unit      text check (limit_unit in ('words', 'characters')),
  required_topics text[],
  source_id       uuid references public.sources (id)
);

create table public.opportunities (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  kind         text not null,
  field        text,
  who_can_join text,
  cost         text,
  deadline     date,
  dates        text,
  place        text,
  link         text,
  source_id    uuid references public.sources (id)
);

create table public.rankings (
  id               uuid primary key default gen_random_uuid(),
  university_id    uuid not null references public.universities (id) on delete cascade,
  publisher        text not null,
  edition_year     integer,
  rank_text        text,
  official_link    text not null,
  can_show_number  boolean not null default false,
  source_id        uuid references public.sources (id)
);

-- units_per_usd: how many units of the currency one US dollar buys (UZS ~ 12,000).
create table public.exchange_rates (
  currency      char(3) not null,
  rate_date     date not null,
  units_per_usd numeric(20, 8) not null check (units_per_usd > 0),
  kind          text not null check (kind in ('official', 'peg')),
  source_url    text not null,
  primary key (currency, rate_date)
);

-- Read access for everyone (also anonymous visitors). No write policies:
-- only the service role, which bypasses RLS, can write.
do $$
declare t text;
begin
  foreach t in array array['sources', 'universities', 'programs', 'requirements', 'deadlines', 'costs',
                           'scholarships', 'application_parts', 'opportunities', 'rankings', 'exchange_rates']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to anon, authenticated using (true)', t || '_read', t);
  end loop;
end $$;
