-- =====================================================================
-- LifeHub365 · Migrare 03: venituri și bugete lunare pe categorii.
-- Rulează o singură dată în SQL Editor (după migration_02.sql).
-- =====================================================================
create table public.incomes (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  category_id  uuid references public.categories(id) on delete set null,
  description  text not null,
  amount       numeric(12,2) not null check (amount >= 0),
  income_date  date not null default current_date,
  notes        text,
  created_by   uuid not null references auth.users(id),
  created_at   timestamptz not null default now()
);
create index on public.incomes (household_id, income_date desc);

create table public.budgets (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  category_id   uuid not null references public.categories(id) on delete cascade,
  monthly_limit numeric(12,2) not null check (monthly_limit >= 0),
  unique (household_id, category_id)
);

alter table public.incomes enable row level security;
alter table public.budgets enable row level security;

do $$
declare t text;
begin
  foreach t in array array['incomes','budgets']
  loop
    execute format(
      'create policy "membri: acces complet" on public.%I
         for all using (public.is_member(household_id))
         with check (public.is_member(household_id))', t);
  end loop;
end $$;
