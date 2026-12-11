-- DueNorth schema.
-- Every table in public has row level security. Authenticated users only see
-- their own rows. The secret key (service role) is used by the Next.js server
-- for public invoice links, Stripe webhooks, and the demo seed.

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;

revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Profiles. One row per auth user. Plan and Stripe ids are not user-editable.
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null default '',
  full_name text not null default '',
  business_name text not null default '',
  address_line text not null default '',
  city text not null default '',
  province text not null default 'ON',
  postal_code text not null default '',
  country text not null default 'Canada',
  phone text not null default '',
  website text not null default '',
  tax_number text not null default '',
  default_tax_code text not null default 'hst_on',
  default_tax_ppm integer not null default 130000,
  default_currency text not null default 'CAD',
  payment_instructions text not null default '',
  timezone text not null default 'America/Toronto',
  plan text not null default 'free',
  subscription_status text not null default 'inactive',
  stripe_customer_id text,
  stripe_subscription_id text,
  next_invoice_number integer not null default 1001,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_plan_check check (plan in ('free', 'pro')),
  constraint profiles_currency_check check (default_currency in ('CAD', 'USD', 'EUR', 'GBP')),
  constraint profiles_tax_ppm_check check (default_tax_ppm >= 0 and default_tax_ppm <= 300000),
  constraint profiles_next_invoice_check check (next_invoice_number > 0)
);

create unique index profiles_stripe_customer_idx
  on public.profiles (stripe_customer_id)
  where stripe_customer_id is not null;

create table public.companies (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  website text not null default '',
  city text not null default '',
  province text not null default '',
  created_at timestamptz not null default now(),
  constraint companies_name_check check (char_length(btrim(name)) > 0)
);

create unique index companies_user_name_idx on public.companies (user_id, lower(name));
create index companies_user_id_idx on public.companies (user_id);

create table public.contacts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  company_id bigint references public.companies (id) on delete set null,
  name text not null,
  email text not null default '',
  phone text not null default '',
  role text not null default '',
  status text not null default 'lead',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint contacts_name_check check (char_length(btrim(name)) > 0),
  constraint contacts_status_check check (status in ('lead', 'active', 'paid', 'overdue'))
);

create index contacts_user_id_idx on public.contacts (user_id);
create index contacts_user_status_idx on public.contacts (user_id, status);
create index contacts_company_id_idx on public.contacts (company_id);

create table public.invoices (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  contact_id bigint references public.contacts (id) on delete set null,
  public_token text not null unique default encode(extensions.gen_random_bytes(16), 'hex'),
  number text not null,
  status text not null default 'draft',
  currency text not null default 'CAD',
  tax_code text not null default 'hst_on',
  tax_label text not null default 'HST (Ontario)',
  tax_components jsonb not null default '[]'::jsonb,
  issue_date date not null default current_date,
  due_date date not null default (current_date + 14),
  notes text not null default '',
  auto_remind boolean not null default false,
  sent_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint invoices_number_unique unique (user_id, number),
  constraint invoices_status_check check (status in ('draft', 'sent', 'paid', 'overdue')),
  constraint invoices_currency_check check (currency in ('CAD', 'USD', 'EUR', 'GBP')),
  constraint invoices_tax_components_check check (jsonb_typeof(tax_components) = 'array'),
  constraint invoices_dates_check check (due_date >= issue_date)
);

create index invoices_user_id_idx on public.invoices (user_id);
create index invoices_user_status_idx on public.invoices (user_id, status);
create index invoices_contact_id_idx on public.invoices (contact_id);
create index invoices_user_due_idx on public.invoices (user_id, due_date);

create table public.invoice_items (
  id bigint generated always as identity primary key,
  invoice_id bigint not null references public.invoices (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  position integer not null default 0,
  description text not null,
  quantity numeric(12, 2) not null,
  unit_amount_cents integer not null,
  constraint invoice_items_description_check check (char_length(btrim(description)) > 0),
  constraint invoice_items_quantity_check check (quantity > 0),
  constraint invoice_items_amount_check check (unit_amount_cents >= 0)
);

create index invoice_items_invoice_id_idx on public.invoice_items (invoice_id);
create index invoice_items_user_id_idx on public.invoice_items (user_id);

create table public.notes (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  contact_id bigint not null references public.contacts (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  constraint notes_body_check check (char_length(btrim(body)) > 0)
);

create index notes_contact_id_idx on public.notes (contact_id, created_at desc);
create index notes_user_id_idx on public.notes (user_id);

create table public.activities (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  contact_id bigint references public.contacts (id) on delete cascade,
  invoice_id bigint references public.invoices (id) on delete cascade,
  kind text not null,
  summary text not null,
  created_at timestamptz not null default now(),
  constraint activities_kind_check check (kind in ('note', 'status', 'invoice', 'email', 'follow_up'))
);

create index activities_contact_id_idx on public.activities (contact_id, created_at desc);
create index activities_user_created_idx on public.activities (user_id, created_at desc);
create index activities_invoice_id_idx on public.activities (invoice_id);

create table public.follow_ups (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  contact_id bigint references public.contacts (id) on delete cascade,
  invoice_id bigint references public.invoices (id) on delete cascade,
  kind text not null,
  scheduled_for date not null,
  subject text not null default '',
  body text not null default '',
  status text not null default 'scheduled',
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  constraint follow_ups_kind_check check (kind in ('invoice', 'lead')),
  constraint follow_ups_status_check check (status in ('scheduled', 'drafted', 'sent', 'skipped')),
  constraint follow_ups_target_check check (contact_id is not null or invoice_id is not null)
);

create index follow_ups_user_schedule_idx on public.follow_ups (user_id, scheduled_for);
create index follow_ups_open_idx on public.follow_ups (user_id, scheduled_for)
  where status in ('scheduled', 'drafted');
create index follow_ups_contact_id_idx on public.follow_ups (contact_id);
create index follow_ups_invoice_id_idx on public.follow_ups (invoice_id);

create table public.stripe_events (
  id text primary key,
  received_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

create trigger contacts_set_updated_at
  before update on public.contacts
  for each row execute function private.set_updated_at();

create trigger invoices_set_updated_at
  before update on public.invoices
  for each row execute function private.set_updated_at();

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, business_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'business_name', '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create or replace function private.enforce_free_limits()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  current_plan text;
  current_count integer;
begin
  if uid is null then
    return new;
  end if;

  if new.user_id is distinct from uid then
    raise exception 'You can only add your own records.';
  end if;

  select plan into current_plan from public.profiles where id = uid;
  if current_plan = 'pro' then
    return new;
  end if;

  if tg_table_name = 'contacts' then
    select count(*) into current_count from public.contacts where user_id = uid;
    if current_count >= 5 then
      raise exception 'Free plan includes 5 clients. Upgrade to Pro to add more.';
    end if;
  elsif tg_table_name = 'invoices' then
    select count(*) into current_count from public.invoices where user_id = uid;
    if current_count >= 5 then
      raise exception 'Free plan includes 5 invoices. Upgrade to Pro to add more.';
    end if;
  end if;

  return new;
end;
$$;

create trigger contacts_free_limit
  before insert on public.contacts
  for each row execute function private.enforce_free_limits();

create trigger invoices_free_limit
  before insert on public.invoices
  for each row execute function private.enforce_free_limits();

create or replace function private.guard_auto_remind()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  current_plan text;
begin
  if uid is null or new.auto_remind is not true then
    return new;
  end if;

  select plan into current_plan from public.profiles where id = uid;
  if current_plan is distinct from 'pro' then
    raise exception 'Automatic reminders are included with Pro.';
  end if;

  return new;
end;
$$;

create trigger invoices_guard_auto_remind
  before insert or update on public.invoices
  for each row execute function private.guard_auto_remind();

create or replace function public.allocate_invoice_number()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  n integer;
begin
  if uid is null then
    raise exception 'Not authenticated';
  end if;

  update public.profiles
  set next_invoice_number = next_invoice_number + 1
  where id = uid
  returning next_invoice_number - 1 into n;

  if n is null then
    raise exception 'Profile not found';
  end if;

  return 'DN-' || n::text;
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants. New Supabase projects do not expose tables until you grant access.
-- Billing columns on profiles are intentionally left out of the user grant.
-- ---------------------------------------------------------------------------

revoke all on all tables in schema public from public, anon, authenticated;
revoke all on all sequences in schema public from public, anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;

grant select, insert, update, delete on
  public.companies,
  public.contacts,
  public.notes,
  public.activities,
  public.follow_ups,
  public.invoices,
  public.invoice_items
to authenticated;

grant select on public.profiles to authenticated;

grant update (
  full_name,
  business_name,
  address_line,
  city,
  province,
  postal_code,
  country,
  phone,
  website,
  tax_number,
  default_tax_code,
  default_tax_ppm,
  default_currency,
  payment_instructions,
  timezone
) on public.profiles to authenticated;

grant usage, select on all sequences in schema public to authenticated;

grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

grant execute on function public.allocate_invoice_number() to authenticated;
grant execute on function private.set_updated_at() to authenticated, service_role;
grant execute on function private.enforce_free_limits() to authenticated, service_role;
grant execute on function private.guard_auto_remind() to authenticated, service_role;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
    grant usage on schema private to supabase_auth_admin;
    grant execute on function private.handle_new_user() to supabase_auth_admin;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.companies enable row level security;
alter table public.contacts enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
alter table public.notes enable row level security;
alter table public.activities enable row level security;
alter table public.follow_ups enable row level security;
alter table public.stripe_events enable row level security;

create policy profiles_select on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy profiles_update on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy companies_select on public.companies
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy companies_insert on public.companies
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy companies_update on public.companies
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy companies_delete on public.companies
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy contacts_select on public.contacts
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy contacts_insert on public.contacts
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy contacts_update on public.contacts
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy contacts_delete on public.contacts
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy invoices_select on public.invoices
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy invoices_insert on public.invoices
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy invoices_update on public.invoices
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy invoices_delete on public.invoices
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy invoice_items_select on public.invoice_items
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy invoice_items_insert on public.invoice_items
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.invoices
      where invoices.id = invoice_id
        and invoices.user_id = (select auth.uid())
    )
  );

create policy invoice_items_update on public.invoice_items
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.invoices
      where invoices.id = invoice_id
        and invoices.user_id = (select auth.uid())
    )
  );

create policy invoice_items_delete on public.invoice_items
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy notes_select on public.notes
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy notes_insert on public.notes
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy notes_update on public.notes
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy notes_delete on public.notes
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy activities_select on public.activities
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy activities_insert on public.activities
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy activities_delete on public.activities
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy follow_ups_select on public.follow_ups
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy follow_ups_insert on public.follow_ups
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy follow_ups_update on public.follow_ups
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy follow_ups_delete on public.follow_ups
  for delete to authenticated
  using ((select auth.uid()) = user_id);
