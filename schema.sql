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

-- ---------- NOTIFICĂRI ----------
create table public.notifications (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  household_id uuid references public.households(id) on delete cascade,
  title        text not null,
  body         text,
  link         text,
  read_at      timestamptz,
  created_at   timestamptz not null default now()
);
create index on public.notifications (user_id, created_at desc);

-- ---------- ASISTENT AI ----------
create table public.ai_conversations (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  title        text not null default 'Conversație nouă',
  created_at   timestamptz not null default now()
);

create table public.ai_messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  role            text not null check (role in ('user', 'assistant')),
  content         text not null,
  created_at      timestamptz not null default now()
);
create index on public.ai_messages (conversation_id, created_at);

-- =====================================================================
-- FUNCȚII AJUTĂTOARE
-- =====================================================================
create or replace function public.is_member(hid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from household_members
    where household_id = hid and user_id = auth.uid()
  );
$$;

create or replace function public.is_owner(hid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from household_members
    where household_id = hid and user_id = auth.uid() and role = 'owner'
  );
$$;

create or replace function public.shares_household_with(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from household_members a
    join household_members b on a.household_id = b.household_id
    where a.user_id = auth.uid() and b.user_id = uid
  );
$$;

-- Împarte o cheltuială în mod egal între toți membrii gospodăriei
create or replace function public.split_expense_equally(p_expense_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  e   expenses%rowtype;
  n   int;
  per numeric(12,2);
  rest numeric(12,2);
begin
  select * into e from expenses where id = p_expense_id;
  if not found or not is_member(e.household_id) then
    raise exception 'Cheltuiala nu există sau nu ai acces.';
  end if;

  select count(*) into n from household_members where household_id = e.household_id;
  per  := trunc(e.amount / n, 2);
  rest := e.amount - per * n;                      -- diferența de bani rămâne la cel care a plătit

  delete from expense_shares where expense_id = p_expense_id;
  insert into expense_shares (expense_id, user_id, share_amount)
  select p_expense_id, m.user_id,
         per + case when m.user_id = e.paid_by then rest else 0 end
  from household_members m where m.household_id = e.household_id;

  update expenses set is_split = true where id = p_expense_id;
end $$;

-- Sold per membru: pozitiv = ceilalți îi datorează, negativ = datorează el
create or replace function public.household_balances(hid uuid)
returns table (user_id uuid, balance numeric)
language sql stable security definer set search_path = public as $$
  select m.user_id,
    coalesce((select sum(e.amount) from expenses e
              where e.household_id = hid and e.is_split and e.paid_by = m.user_id), 0)
  - coalesce((select sum(s.share_amount) from expense_shares s
              join expenses e on e.id = s.expense_id
              where e.household_id = hid and s.user_id = m.user_id), 0)
  + coalesce((select sum(t.amount) from settlements t
              where t.household_id = hid and t.from_user = m.user_id), 0)
  - coalesce((select sum(t.amount) from settlements t
              where t.household_id = hid and t.to_user = m.user_id), 0)
  from household_members m
  where m.household_id = hid and is_member(hid);
$$;

-- Acceptă o invitație (adresa de e-mail trebuie să coincidă cu a contului)
create or replace function public.accept_invite(p_token text)
returns uuid language plpgsql security definer set search_path = public as $$
declare inv household_invites%rowtype;
begin
  select * into inv from household_invites
  where token = p_token and accepted_at is null and expires_at > now()
    and lower(email) = lower(auth.jwt() ->> 'email');
  if not found then
    raise exception 'Invitația este invalidă sau a expirat.';
  end if;

  insert into household_members (household_id, user_id, role)
  values (inv.household_id, auth.uid(), inv.role)
  on conflict do nothing;

  update household_invites set accepted_at = now() where id = inv.id;
  return inv.household_id;
end $$;

-- =====================================================================
-- CONT NOU: profil + gospodărie proprie + categorii în română
-- =====================================================================
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare hid uuid;
begin
  insert into profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;

  insert into households (name, created_by)
  values ('Gospodăria mea', new.id) returning id into hid;

  insert into household_members (household_id, user_id, role)
  values (hid, new.id, 'owner');

  insert into categories (household_id, name, kind)
  select hid, n, 'expense'::public.category_kind
  from unnest(array['Locuință','Utilități','Alimente','Transport','Sănătate',
                    'Abonamente','Educație','Distracție','Haine','Altele']) n;

  insert into categories (household_id, name, kind)
  select hid, n, 'income'::public.category_kind
  from unnest(array['Salariu','Alte venituri']) n;

  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =====================================================================
-- SECURITATE (RLS)
-- =====================================================================
alter table public.profiles          enable row level security;
alter table public.households        enable row level security;
alter table public.household_members enable row level security;
alter table public.household_invites enable row level security;
alter table public.categories        enable row level security;
alter table public.expenses          enable row level security;
alter table public.expense_shares    enable row level security;
alter table public.settlements       enable row level security;
alter table public.bills             enable row level security;
alter table public.documents         enable row level security;
alter table public.events            enable row level security;
alter table public.notifications     enable row level security;
alter table public.ai_conversations  enable row level security;
alter table public.ai_messages       enable row level security;

-- profiles
create policy "profil: propriu sau din aceeași gospodărie" on public.profiles
  for select using (id = auth.uid() or public.shares_household_with(id));
create policy "profil: modificare proprie" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- households
create policy "gospodărie: membrii o văd" on public.households
  for select using (public.is_member(id));
create policy "gospodărie: proprietarul o modifică" on public.households
  for update using (public.is_owner(id)) with check (public.is_owner(id));
create policy "gospodărie: proprietarul o șterge" on public.households
  for delete using (public.is_owner(id));

-- household_members
create policy "membri: văd membrii gospodăriei" on public.household_members
  for select using (public.is_member(household_id));
create policy "membri: proprietarul elimină, oricine pleacă singur" on public.household_members
  for delete using (public.is_owner(household_id) or user_id = auth.uid());
create policy "membri: proprietarul schimbă rolurile" on public.household_members
  for update using (public.is_owner(household_id)) with check (public.is_owner(household_id));

-- household_invites
create policy "invitații: proprietarul le gestionează" on public.household_invites
  for all using (public.is_owner(household_id))
  with check (public.is_owner(household_id) and created_by = auth.uid());

-- tabele cu household_id: acces complet pentru membri
do $$
declare t text;
begin
  foreach t in array array['categories','expenses','settlements','bills','documents','events']
  loop
    execute format(
      'create policy "membri: acces complet" on public.%I
         for all using (public.is_member(household_id))
         with check (public.is_member(household_id))', t);
  end loop;
end $$;

-- expense_shares
create policy "împărțire: membrii gospodăriei" on public.expense_shares
  for all using (exists (select 1 from public.expenses e
                         where e.id = expense_id and public.is_member(e.household_id)))
  with check (exists (select 1 from public.expenses e
                      where e.id = expense_id and public.is_member(e.household_id)));

-- notificări (personale)
create policy "notificări: proprii" on public.notifications
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- AI (conversațiile sunt private, ale utilizatorului)
create policy "AI: conversații proprii" on public.ai_conversations
  for all using (user_id = auth.uid() and public.is_member(household_id))
  with check (user_id = auth.uid() and public.is_member(household_id));
create policy "AI: mesaje proprii" on public.ai_messages
  for all using (exists (select 1 from public.ai_conversations c
                         where c.id = conversation_id and c.user_id = auth.uid()))
  with check (exists (select 1 from public.ai_conversations c
                      where c.id = conversation_id and c.user_id = auth.uid()));

-- =====================================================================
-- STOCARE FIȘIERE (documente): cale = <household_id>/<nume_fișier>
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

create policy "documente: membrii citesc" on storage.objects
  for select using (bucket_id = 'documents'
    and public.is_member(((storage.foldername(name))[1])::uuid));
create policy "documente: membrii încarcă" on storage.objects
  for insert with check (bucket_id = 'documents'
    and public.is_member(((storage.foldername(name))[1])::uuid));
create policy "documente: membrii șterg" on storage.objects
  for delete using (bucket_id = 'documents'
    and public.is_member(((storage.foldername(name))[1])::uuid));
