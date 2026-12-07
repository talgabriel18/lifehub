-- =====================================================================
-- LifeHub365 · Migrare 05: obiective de economii.
-- Rulează o singură dată în SQL Editor (după migrările 02 și 03).
-- =====================================================================
create table public.goals (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name         text not null,
  emoji        text not null default '🎯',
  target       numeric(12,2) not null check (target > 0),
  saved        numeric(12,2) not null default 0 check (saved >= 0),
  deadline     date,
  created_by   uuid not null references auth.users(id),
  created_at   timestamptz not null default now()
);

alter table public.goals enable row level security;

create policy "membri: acces complet" on public.goals
  for all using (public.is_member(household_id))
  with check (public.is_member(household_id));
