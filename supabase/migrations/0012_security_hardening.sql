-- Security hardening for direct PostgREST access (authenticated role):
-- 1. Prevent students from flipping profiles.is_demo_copy on their own row.
-- 2. Restrict ai_reports writes to the server (service_role), matching 0005_server_only_writes.sql.
-- 3. Bound payload sizes on messages and tasks so direct PostgREST inserts cannot bloat storage.

create or replace function public.protect_profile_flags()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' then
    if tg_op = 'INSERT' then
      new.is_demo_copy := false;
    elsif tg_op = 'UPDATE' then
      new.is_demo_copy := old.is_demo_copy;
    end if;
  end if;
  return new;
end
$$;

drop trigger if exists profiles_protect_flags on public.profiles;
create trigger profiles_protect_flags
  before insert or update on public.profiles
  for each row execute function public.protect_profile_flags();

revoke insert, update, delete on public.ai_reports from authenticated;

alter table public.messages
  drop constraint if exists messages_content_size_check,
  add constraint messages_content_size_check check (octet_length(content::text) <= 65536) not valid;

alter table public.tasks
  drop constraint if exists tasks_title_length_check,
  add constraint tasks_title_length_check check (char_length(title) <= 200) not valid,
  drop constraint if exists tasks_description_length_check,
  add constraint tasks_description_length_check check (description is null or char_length(description) <= 1000) not valid;
