-- Application Studio v1, Essay Studio (spec 2.6 Part 1, 6.8, 6.9, 7.3). Adds what the essay tables of 0002 miss.
-- Nothing here stores a draft by itself: an essay and its versions are written only when the student presses
-- Save version (spec 7.5), and an essay check is kept only with a saved version (spec 7.3).
-- Everything hangs off profiles, so "Delete my account" removes it too (spec 7.5).
-- 0012 is security_hardening, so this is 0013.

-- essays: the "What you must send" row it answers (spec 5.6), a slot for parts with more than one essay
-- (short answers), the student's own label, and what the question is about (it picks the rubric's extra point, 6.8).
alter table public.essays
  add column part_id    uuid references public.application_parts (id) on delete set null,
  add column slot       integer not null default 1 check (slot between 1 and 20),
  add column title      text check (char_length(title) <= 120),
  add column focus      text not null default 'other'
    check (focus in ('why_us', 'why_major', 'community', 'activity', 'challenge', 'other')),
  add column created_at timestamptz not null default now();

-- Kinds of spec 2.6 Part 1. No essay exists before this migration (no screen wrote one), so the check is validated.
alter table public.essays add constraint essays_type_check
  check (type in ('personal_statement', 'supplemental', 'short_answer', 'statement_of_purpose', 'scholarship', 'ucas'));
-- The limit the student entered when none is published (spec 5.6). The question is pasted by the student.
alter table public.essays add constraint essays_limit_value_check check (limit_value is null or limit_value between 1 and 100000);
alter table public.essays add constraint essays_question_text_check check (char_length(question_text) <= 2000);

-- One essay for each part and slot: two quick saves cannot make two "Personal statement" rows.
create unique index essays_part_slot_idx on public.essays (profile_id, part_id, slot) where part_id is not null;
create index essays_profile_id_idx on public.essays (profile_id);
create index essays_university_id_idx on public.essays (university_id);
create index essays_part_id_idx on public.essays (part_id);

-- essay_versions: the rich text (owner decision, 20 Dec 2026: a rich text editor instead of the plain box) as
-- JSON that the app draws with React, never as HTML (spec 7.5). draft_text stays the plain text the checks read.
-- questions = the question(s) the student pasted at save time. A UCAS statement has 3 (spec 2.6).
alter table public.essay_versions
  add column content    jsonb check (content is null or octet_length(content::text) <= 200000),
  add column questions  text[] not null default '{}' check (cardinality(questions) <= 3),
  add column char_count integer check (char_count >= 0);
alter table public.essay_versions add constraint essay_versions_draft_text_check check (char_length(draft_text) <= 30000);

-- checks: an essay check belongs to one saved version and goes with it (spec 7.3).
-- input_key = hash of the draft, the question, the rubric version and the model version (spec 6.9 "Stored result").
alter table public.checks
  add column essay_version_id uuid references public.essay_versions (id) on delete cascade;
create unique index checks_essay_version_idx on public.checks (essay_version_id) where essay_version_id is not null;
create index checks_lookup_idx on public.checks (profile_id, kind, input_key);

-- AI results are written only by the server (service role), like ai_reports in 0012, so a student cannot store a
-- made-up check. Students still read and delete their own checks (checks_own from 0002).
revoke insert, update on public.checks from authenticated;

-- The daily limit of essay checks (spec 6.6: 10 a day, AI_LIMITS.essayChecksPerDay). ai_usage stays server-only (0005).
alter table public.ai_usage add column essay_checks integer not null default 0 check (essay_checks >= 0);

-- "This comment is wrong" (spec 2.6, 6.10). One row per comment. check_id is empty when the draft was never saved:
-- then the row keeps only the AI's comment and the key, no words of the draft (spec 7.5).
create table public.check_reports (
  id             uuid primary key default gen_random_uuid(),
  profile_id     uuid not null references public.profiles (id) on delete cascade,
  check_id       uuid references public.checks (id) on delete cascade,
  input_key      text not null check (char_length(input_key) <= 128),
  rubric_version text not null check (char_length(rubric_version) <= 40),
  model_version  text check (char_length(model_version) <= 300),
  section        text not null check (section in ('point', 'fix', 'comment', 'language', 'fact', 'topic', 'any_university')),
  item_id        text not null check (char_length(item_id) <= 40),
  item_text      text not null check (char_length(item_text) <= 600),
  created_at     timestamptz not null default now(),
  unique (profile_id, input_key, item_id)
);
create index check_reports_check_id_idx on public.check_reports (check_id);

alter table public.check_reports enable row level security;
create policy check_reports_own on public.check_reports for all to authenticated
  using (profile_id = (select public.my_profile_id()))
  with check (
    profile_id = (select public.my_profile_id())
    and (check_id is null or check_id in (select id from public.checks where profile_id = (select public.my_profile_id())))
  );

-- No update: a report is sent or taken back.
grant select, insert, delete on public.check_reports to authenticated;
grant all on public.check_reports to service_role;
