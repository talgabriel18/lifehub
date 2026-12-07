-- =====================================================================
-- LifeHub365 · Migrare 06: tranzacții recurente (salariu, chirie, abonamente).
-- Rulează o singură dată în SQL Editor (după migrările 02, 03 și 05).
-- =====================================================================
create table public.recurring (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  kind         text not null check (kind in ('expense','income')),
  description  text not null,
  amount       numeric(12,2) not null check (amount >= 0),
  category_id  uuid references public.categories(id) on delete set null,
  day_of_month int not null check (day_of_month between 1 and 28),
  paid_by      uuid references auth.users(id),
  active       boolean not null default true,
  last_run     date,
  created_by   uuid not null references auth.users(id),
  created_at   timestamptz not null default now()
);

alter table public.recurring enable row level security;

create policy "membri: acces complet" on public.recurring
  for all using (public.is_member(household_id))
  with check (public.is_member(household_id));
