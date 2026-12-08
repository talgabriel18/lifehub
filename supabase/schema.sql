-- =====================================================================
-- LifeHub365 · schema completă (pentru un proiect Supabase GOL).
-- Rulează tot fișierul o singură dată în SQL Editor.
-- Atenție: pe o bază deja creată dă eroarea „already exists”.
-- =====================================================================

-- ---------- Baza de date, funcții, securitate (RLS) și stocare fișiere ----------
-- =====================================================================
-- Schemă Supabase: aplicație personală / de familie (română, RON)
-- Rulează tot scriptul în Supabase → SQL Editor → New query → Run
-- ATENȚIE: doar pe un proiect gol. A doua rulare dă eroare ("already exists").
-- Nume tehnice în engleză; textele vizibile implicite sunt în română.
-- =====================================================================

-- ---------- TIPURI ----------
create type public.household_role as enum ('owner', 'member');
create type public.category_kind  as enum ('expense', 'income');
create type public.recurrence     as enum ('none', 'monthly', 'quarterly', 'yearly');

-- ---------- PROFILURI ----------
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null default '',
  locale      text not null default 'ro',
  timezone    text not null default 'Europe/Bucharest',
  currency    text not null default 'RON',
  created_at  timestamptz not null default now()
);

-- ---------- GOSPODĂRII ȘI MEMBRI ----------
create table public.households (
  id          uuid primary key default gen_random_uuid(),
  name        text not null default 'Gospodăria mea',
  currency    text not null default 'RON',
  created_by  uuid not null references auth.users(id),
  created_at  timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  role         public.household_role not null default 'member',
  joined_at    timestamptz not null default now(),
  primary key (household_id, user_id)
);
create index on public.household_members (user_id);

create table public.household_invites (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  email        text not null,
  role         public.household_role not null default 'member',
  token        text not null unique default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  expires_at   timestamptz not null default now() + interval '7 days',
  accepted_at  timestamptz,
  created_by   uuid not null references auth.users(id),
  created_at   timestamptz not null default now()
);

-- ---------- CATEGORII ----------
create table public.categories (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name         text not null,
  kind         public.category_kind not null default 'expense',
  color        text,
  icon         text,
  unique (household_id, kind, name)
);

-- ---------- CHELTUIELI ȘI ÎMPĂRȚIRE ----------
create table public.expenses (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  category_id  uuid references public.categories(id) on delete set null,
  description  text not null,
  amount       numeric(12,2) not null check (amount >= 0),
  currency     text not null default 'RON',
  vat_rate     numeric(4,2),                       -- opțional (ex. 21.00)
  expense_date date not null default current_date,
  paid_by      uuid not null references auth.users(id),
  is_split     boolean not null default false,
  notes        text,
  created_by   uuid not null references auth.users(id),
  created_at   timestamptz not null default now()
);
create index on public.expenses (household_id, expense_date desc);

create table public.expense_shares (
  expense_id   uuid not null references public.expenses(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  share_amount numeric(12,2) not null check (share_amount >= 0),
  primary key (expense_id, user_id)
);

-- Achitări între membri (cine a dat bani cui)
create table public.settlements (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  from_user    uuid not null references auth.users(id),
  to_user      uuid not null references auth.users(id),
  amount       numeric(12,2) not null check (amount > 0),
  settled_on   date not null default current_date,
  note         text,
  check (from_user <> to_user)
);

-- ---------- FACTURI / SCADENȚE ----------
create table public.bills (
  id             uuid primary key default gen_random_uuid(),
  household_id   uuid not null references public.households(id) on delete cascade,
  category_id    uuid references public.categories(id) on delete set null,
  title          text not null,
  amount         numeric(12,2),
  currency       text not null default 'RON',
  due_date       date not null,
  recurrence     public.recurrence not null default 'none',
  remind_days    int not null default 3,
  paid           boolean not null default false,
  paid_at        timestamptz,
  document_id    uuid,
  created_by     uuid not null references auth.users(id),
  created_at     timestamptz not null default now()
);
create index on public.bills (household_id, due_date);

-- ---------- DOCUMENTE ----------
create table public.documents (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  title        text not null,
  category     text,
  file_path    text not null,                      -- în bucket-ul "documents"
  expires_on   date,                               -- garanții, acte, asigurări
  remind_days  int not null default 30,
  notes        text,
  created_by   uuid not null references auth.users(id),
  created_at   timestamptz not null default now()
);
create index on public.documents (household_id, expires_on);

-- ---------- CALENDAR ----------
create table public.events (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  title         text not null,
  starts_at     timestamptz not null,
  ends_at       timestamptz,
  all_day       boolean not null default false,
  remind_minutes int,
  notes         text,
  created_by    uuid not null references auth.users(id),
  created_at    timestamptz not null default now()
);
create index on public.events (household_id, starts_at);

-- ---------- Utilități, citiri contoare, mementouri, gospodării multiple ----------
alter table public.profiles add column if not exists first_name text not null default '';
alter table public.profiles add column if not exists last_name  text not null default '';

create table public.utilities (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  kind         text not null check (kind in ('apa','electricitate','gaze','internet_tv','telefonie','intretinere','salubritate','altele')),
  name         text not null,
  unit         text,                                   -- kWh sau m³; gol = sumă fixă lunară
  unit_price   numeric(12,4) not null default 0,
  fixed_fee    numeric(12,2) not null default 0,
  vat_rate     numeric(5,2)  not null default 0,
  meter_label  text,
  created_by   uuid not null references auth.users(id),
  created_at   timestamptz not null default now()
);

create table public.utility_readings (
  id           uuid primary key default gen_random_uuid(),
  utility_id   uuid not null references public.utilities(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  period       date not null,                          -- prima zi a lunii
  meter_index  numeric(14,3),
  consumption  numeric(14,3),
  unit_price   numeric(12,4) not null default 0,
  fixed_fee    numeric(12,2) not null default 0,
  vat_rate     numeric(5,2)  not null default 0,
  amount       numeric(12,2) not null default 0,
  paid         boolean not null default false,
  note         text,
  created_at   timestamptz not null default now(),
  unique (utility_id, period)
);
create index on public.utility_readings (household_id, period desc);

create table public.reminders (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  utility_id   uuid references public.utilities(id) on delete cascade,
  kind         text not null check (kind in ('meter','price','bill','custom')),
  title        text,
  day_of_month int  not null check (day_of_month between 1 and 28),
  active       boolean not null default true,
  last_done    date,
  created_at   timestamptz not null default now()
);

alter table public.utilities         enable row level security;
alter table public.utility_readings  enable row level security;
alter table public.reminders         enable row level security;

do $$
declare t text;
begin
  foreach t in array array['utilities','utility_readings','reminders']
  loop
    execute format(
      'create policy "membri: acces complet" on public.%I
         for all using (public.is_member(household_id))
         with check (public.is_member(household_id))', t);
  end loop;
end $$;

-- Gospodărie nouă (cu categorii în română), pentru utilizatorul curent
create or replace function public.create_household(p_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare hid uuid;
begin
  if auth.uid() is null then
    raise exception 'Trebuie să fii autentificat.';
  end if;
  insert into households (name, created_by)
  values (coalesce(nullif(trim(p_name), ''), 'Gospodăria mea'), auth.uid())
  returning id into hid;
  insert into household_members (household_id, user_id, role) values (hid, auth.uid(), 'owner');
  insert into categories (household_id, name, kind)
  select hid, n, 'expense'::public.category_kind
  from unnest(array['Locuință','Utilități','Alimente','Transport','Sănătate',
                    'Abonamente','Educație','Distracție','Haine','Altele']) n;
  insert into categories (household_id, name, kind)
  select hid, n, 'income'::public.category_kind
  from unnest(array['Salariu','Alte venituri']) n;
  return hid;
end $$;

-- ---------- Venituri și bugete lunare ----------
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

-- ---------- Obiective de economii ----------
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

-- ---------- Tranzacții recurente ----------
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
