-- Explicit table access for the Supabase API roles. Newer Supabase versions do not grant
-- access to new tables automatically. Row Level Security still decides which rows a role sees.
--   anon          = visitor without a session
--   authenticated = logged-in student (also anonymous demo users, spec F2)
--   service_role  = our server and scripts

grant usage on schema public to anon, authenticated, service_role;

-- Shared data: read-only for everyone.
grant select on
  public.sources, public.universities, public.programs, public.requirements, public.deadlines,
  public.costs, public.scholarships, public.application_parts, public.opportunities,
  public.rankings, public.exchange_rates
to anon, authenticated;

-- Private data: students only, and RLS limits them to their own rows.
grant select, insert, update, delete on
  public.profiles, public.test_scores, public.activities, public.portfolio_items, public.honors,
  public.essays, public.essay_versions, public.checks, public.consents, public.matches,
  public.funding_plans, public.funding_items, public.funding_scenarios, public.tasks,
  public.ai_reports, public.ai_usage, public.chosen_paths, public.conversations, public.messages,
  public.saved_universities
to authenticated;

grant execute on function public.my_profile_id() to authenticated;

-- The server can do everything (usage_events and the team-only tables are server-only).
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant all on all functions in schema public to service_role;
