-- University logos (shown in the Explorer list and on the university page). A link to an image, nothing else.
alter table public.universities add column if not exists logo_url text check (logo_url is null or logo_url ~ '^https://');
