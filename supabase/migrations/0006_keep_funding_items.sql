-- When the checked data removes a scholarship, a student's funding item keeps its name and amount
-- and loses only the link, instead of blocking the data reload.
alter table public.funding_items drop constraint funding_items_scholarship_id_fkey;
alter table public.funding_items
  add constraint funding_items_scholarship_id_fkey
  foreign key (scholarship_id) references public.scholarships (id) on delete set null;
