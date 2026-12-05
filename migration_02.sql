-- =====================================================================
-- LifeHub365 · Migrare 02: utilități, citiri contoare, mementouri,
-- gospodării multiple, nume/prenume. Rulează o singură dată în SQL Editor.
-- =====================================================================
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
