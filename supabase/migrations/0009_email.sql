-- Email reminders (spec 10.2) and the email log. Sign-in mail (spec F2) is sent by Supabase Auth itself.
-- Both tables hang off auth.users, so "Delete my account" removes them too (spec 7.5). At the end, the cleanup of
-- Supabase Auth's audit log for deleted users, which nothing else removes.
-- Opt-in only: no row, or false, means no reminder email.

create table public.email_preferences (
  user_id           uuid primary key references auth.users (id) on delete cascade,
  reminders         boolean not null default false,   -- deadline reminders, 30/14/7/3/1 days before
  digest            boolean not null default false,   -- the short weekly plan email
  -- For the one-click unsubscribe link (no sign-in needed). 64 hex characters from two random UUIDs.
  unsubscribe_token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  updated_at        timestamptz not null default now()  -- when the student last changed a switch (consent record)
);

-- One row per email and idempotency key, so a reminder is never sent twice. Written only by the server.
-- No address, subject or body is stored: the user id and a short error code are enough to debug.
create table public.email_log (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users (id) on delete cascade,
  kind                text not null check (kind in ('deadline_reminder', 'weekly_digest')),
  key                 text not null unique,           -- e.g. reminder:<user>:<university>:<kind>:<round>:<date>:<days>
  status              text not null check (status in ('sent', 'skipped', 'failed')),
  attempts            integer not null default 0 check (attempts >= 0),  -- real send attempts; a skip is not one
  provider_message_id text,
  error_code          text,                           -- e.g. 'smtp_550', 'ETIMEDOUT'; never the provider's text
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index email_log_user_time_idx on public.email_log (user_id, created_at);

-- updated_at follows every change, so the student cannot set it and it always tells the truth.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end
$$;

create trigger email_preferences_touch before update on public.email_preferences
  for each row execute function public.touch_updated_at();
create trigger email_log_touch before update on public.email_log
  for each row execute function public.touch_updated_at();

-- Row Level Security ----------------------------------------------------------
-- Anonymous demo users are 'authenticated' too. They may save switches, but the server sends only to
-- accounts with a confirmed email, so they never get mail.

alter table public.email_preferences enable row level security;
create policy email_preferences_select_own on public.email_preferences for select to authenticated
  using (user_id = (select auth.uid()));
create policy email_preferences_insert_own on public.email_preferences for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy email_preferences_update_own on public.email_preferences for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table public.email_log enable row level security;
create policy email_log_select_own on public.email_log for select to authenticated
  using (user_id = (select auth.uid()));

-- Grants (like 0004 and 0005) ---------------------------------------------------
-- A student reads their own row and changes only the two switches. user_id is in the list because an upsert
-- writes it; the policies above still pin it to the student. The token and updated_at are not theirs to set.
grant select on public.email_preferences to authenticated;
grant insert (user_id, reminders, digest), update (user_id, reminders, digest) on public.email_preferences to authenticated;
grant select on public.email_log to authenticated;

grant all on public.email_preferences, public.email_log to service_role;
grant execute on function public.touch_updated_at() to service_role;

-- "Delete my account" really deletes everything (spec 7.5) ----------------------
-- Supabase Auth keeps its own audit log (auth.audit_log_entries) with the email and IP address of every sign-in,
-- sign-up and password change. Those rows are not linked to auth.users, so deleting a user leaves them behind.
-- This removes the rows of every user who no longer exists. It never touches a user who still exists, so the
-- server cannot use it to erase a live account's history. deleteAccount (src/app/account/actions.ts) calls it right
-- after deleting the user; it also catches users deleted another way (for example in Studio).
create or replace function public.forget_deleted_auth_users()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  removed integer;
begin
  delete from auth.audit_log_entries a
  where (
      a.payload ->> 'actor_id' is not null
      -- The all-zero id is the service role (an admin action), not a person.
      and a.payload ->> 'actor_id' <> '00000000-0000-0000-0000-000000000000'
      and not exists (select 1 from auth.users u where u.id::text = a.payload ->> 'actor_id')
    )
    or (
      -- Admin actions ("user_deleted", users made by the server) name the user here, with their email.
      a.payload -> 'traits' ->> 'user_id' is not null
      and not exists (select 1 from auth.users u where u.id::text = a.payload -> 'traits' ->> 'user_id')
    );
  get diagnostics removed = row_count;
  return removed;
end
$$;

-- Server only. Supabase gives new functions in public to anon and authenticated by default, so take that back.
revoke all on function public.forget_deleted_auth_users() from public, anon, authenticated;
grant execute on function public.forget_deleted_auth_users() to service_role;

-- Once now, for the users deleted before this function existed. Where GoTrue's table is missing or this role may not
-- delete from it, only a notice: the email tables above still apply.
do $$
begin
  perform public.forget_deleted_auth_users();
exception
  when undefined_table or insufficient_privilege then
    raise notice 'auth.audit_log_entries not cleaned: %', sqlerrm;
end
$$;
