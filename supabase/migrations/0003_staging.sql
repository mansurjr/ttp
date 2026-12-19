-- Staging for the OnePrep copy (universities.json). Private: the `staging` schema is not
-- exposed through the Supabase API, and RLS has no policies. These rows are only hints
-- for people who check a university by hand (spec 5.4). They never reach Matches,
-- FutureProof, the engine, the advisor or the public Explorer.
-- Delete this schema when the migration is finished.

create schema if not exists staging;

create table staging.oneprep_institutions (
  oneprep_id        text primary key,
  name              text not null,
  country_code      char(2) not null,
  city              text,
  region            text,
  type              text,
  website           text,
  admit_rate        numeric(6, 4),
  sat_total_p25     numeric(6, 1),
  sat_total_p75     numeric(6, 1),
  tuition_amount    numeric(14, 2),
  tuition_currency  char(3),
  room_board        numeric(14, 2),
  application_fee   numeric(14, 2),
  deadlines         jsonb,
  aid_policy_leads  jsonb,                 -- official URLs found in the file, to check by hand
  scorecard_unitid  integer,               -- set when the row is matched to official data
  fetched_at        timestamptz not null,
  raw               jsonb not null
);

alter table staging.oneprep_institutions enable row level security;
revoke all on schema staging from anon, authenticated;
