-- The welcome email (spec F2): one per account, after sign-up. It is logged in email_log under the key
-- welcome:<user id>, so it is never sent twice. 0009 allowed only the two reminder kinds, so add 'welcome'.
-- A plain drop (no "if exists"): if the name were different, this fails instead of leaving the old check in place.

alter table public.email_log drop constraint email_log_kind_check;
alter table public.email_log add constraint email_log_kind_check
  check (kind in ('deadline_reminder', 'weekly_digest', 'welcome'));
