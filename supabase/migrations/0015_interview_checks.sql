-- The daily limit of Interview practice checks (INTERVIEW.checksPerDay in src/config/settings.ts).
-- ai_usage stays server-only (0005): only the admin client on the server changes this count.
alter table public.ai_usage add column if not exists interview_checks integer not null default 0 check (interview_checks >= 0);
