-- "Last active" in the admin panel (user decision, 20 Dec 2026; not in spec v4.0) reads profiles.updated_at, but
-- nothing moved it after the first plan save. Now it follows every save, like email_preferences in 0009.
-- Needs touch_updated_at() from 0009.

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();
