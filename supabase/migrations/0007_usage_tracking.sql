-- Real usage tracking for the Insights dashboard (spec 1.7: "a real problem and real users").
-- Written only by the server (service role). No personal data: the visitor is a one-way hash of the session,
-- and detail holds only things like a university slug or the filters used.

alter table public.usage_events drop constraint usage_events_event_check;
alter table public.usage_events add constraint usage_events_event_check check (event in (
  'demo_started', 'signed_up', 'onboarding_done', 'cost_xray_opened', 'advisor_question', 'feedback',
  'university_viewed', 'explorer_searched', 'matches_opened', 'next_move_opened', 'path_chosen',
  'futureproof_used', 'report_opened'
));

alter table public.usage_events add column visitor text;  -- sha256 of the session user id, never the id itself

create index usage_events_event_time_idx on public.usage_events (event, created_at);
create index usage_events_time_idx on public.usage_events (created_at);
