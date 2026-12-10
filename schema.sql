-- DMS CRM initial relational schema.
-- Apply in a fresh Supabase project. Review policies with a security professional before production.

create extension if not exists pgcrypto;

create type public.app_role as enum ('admin', 'employee');
create type public.lead_status as enum (
  'new_lead', 'no_answer', 'busy', 'follow_up_later',
  'interested', 'booking_confirmed', 'attended', 'no_show',
  'not_interested', 'follow_up_closed'
);
create type public.contact_method as enum ('phone', 'whatsapp_manual', 'other');
create type public.booking_status as enum ('confirmed', 'attended', 'no_show', 'cancelled');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role public.app_role not null default 'employee',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.branch_schedule (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id),
  weekday smallint not null check (weekday between 0 and 6),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(branch_id, weekday)
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  customer_code bigint generated always as identity unique,
  full_name text not null,
  phone text not null,
  phone_normalized text not null unique,
  requested_service text not null,
  advertising_source text,
  campaign_name text,
  first_contact_at timestamptz not null default now(),
  assigned_to uuid not null references public.profiles(id),
  status public.lead_status not null default 'new_lead',
  last_contact_at timestamptz,
  next_follow_up_at timestamptz,
  booking_branch_id uuid references public.branches(id),
  employee_notes text,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index customers_assigned_status_idx on public.customers(assigned_to, status);
create index customers_followup_idx on public.customers(next_follow_up_at);
create index customers_created_idx on public.customers(created_at desc);

create table public.customer_activities (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  actor_id uuid not null references public.profiles(id),
  activity_type text not null,
  contact_method public.contact_method,
  outcome text,
  notes text,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index customer_activities_timeline_idx on public.customer_activities(customer_id, occurred_at desc);

create table public.follow_up_tasks (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  assigned_to uuid not null references public.profiles(id),
  due_at timestamptz not null,
  task_type text not null,
  completed_at timestamptz,
  completion_note text,
  created_at timestamptz not null default now()
);
create index follow_up_due_idx on public.follow_up_tasks(assigned_to, due_at) where completed_at is null;

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id),
  branch_id uuid not null references public.branches(id),
  service_name text not null,
  starts_at timestamptz not null,
  status public.booking_status not null default 'confirmed',
  notes text,
  created_by uuid not null references public.profiles(id),
  confirmation_reminder_at timestamptz,
  created_at timestamptz not null default now()
);
create index bookings_branch_date_idx on public.bookings(branch_id, starts_at);
create index bookings_customer_idx on public.bookings(customer_id, starts_at desc);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete cascade,
  notification_type text not null,
  title text not null,
  body text not null,
  due_at timestamptz,
  read_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_recipient_idx on public.notifications(recipient_id, created_at desc);

-- Helper functions used by row-level security.
create or replace function public.current_role()
returns public.app_role
language sql stable security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid() and active = true
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select coalesce(public.current_role() = 'admin', false)
$$;

alter table public.profiles enable row level security;
alter table public.branches enable row level security;
alter table public.branch_schedule enable row level security;
alter table public.customers enable row level security;
alter table public.customer_activities enable row level security;
alter table public.follow_up_tasks enable row level security;
alter table public.bookings enable row level security;
alter table public.notifications enable row level security;

create policy "profiles self or admin read" on public.profiles
for select using (id = auth.uid() or public.is_admin());
create policy "admin manages profiles" on public.profiles
for all using (public.is_admin()) with check (public.is_admin());

create policy "authenticated read branches" on public.branches
for select using (auth.uid() is not null);
create policy "admin manages branches" on public.branches
for all using (public.is_admin()) with check (public.is_admin());

create policy "authenticated read schedules" on public.branch_schedule
for select using (auth.uid() is not null);
create policy "admin manages schedules" on public.branch_schedule
for all using (public.is_admin()) with check (public.is_admin());

create policy "customer read assigned or admin" on public.customers
for select using (public.is_admin() or assigned_to = auth.uid());
create policy "employee inserts own assigned customer" on public.customers
for insert with check (auth.uid() is not null and (public.is_admin() or (assigned_to = auth.uid() and created_by = auth.uid())));
create policy "employee updates assigned customer" on public.customers
for update using (public.is_admin() or assigned_to = auth.uid())
with check (public.is_admin() or assigned_to = auth.uid());
create policy "admin deletes customers" on public.customers
for delete using (public.is_admin());

create policy "activity read with customer access" on public.customer_activities
for select using (
  public.is_admin() or exists (
    select 1 from public.customers c
    where c.id = customer_id and c.assigned_to = auth.uid()
  )
);
create policy "activity insert with customer access" on public.customer_activities
for insert with check (
  actor_id = auth.uid() and (
    public.is_admin() or exists (
      select 1 from public.customers c
      where c.id = customer_id and c.assigned_to = auth.uid()
    )
  )
);

create policy "followup read assigned or admin" on public.follow_up_tasks
for select using (public.is_admin() or assigned_to = auth.uid());
create policy "followup insert assigned or admin" on public.follow_up_tasks
for insert with check (public.is_admin() or assigned_to = auth.uid());
create policy "followup update assigned or admin" on public.follow_up_tasks
for update using (public.is_admin() or assigned_to = auth.uid())
with check (public.is_admin() or assigned_to = auth.uid());

create policy "booking read through customer access" on public.bookings
for select using (
  public.is_admin() or exists (
    select 1 from public.customers c
    where c.id = customer_id and c.assigned_to = auth.uid()
  )
);
create policy "booking insert through customer access" on public.bookings
for insert with check (
  created_by = auth.uid() and (
    public.is_admin() or exists (
      select 1 from public.customers c
      where c.id = customer_id and c.assigned_to = auth.uid()
    )
  )
);
create policy "booking update through customer access" on public.bookings
for update using (
  public.is_admin() or exists (
    select 1 from public.customers c
    where c.id = customer_id and c.assigned_to = auth.uid()
  )
)
with check (
  public.is_admin() or exists (
    select 1 from public.customers c
    where c.id = customer_id and c.assigned_to = auth.uid()
  )
);

create policy "notifications own or admin read" on public.notifications
for select using (public.is_admin() or recipient_id = auth.uid());
create policy "notifications own or admin update" on public.notifications
for update using (public.is_admin() or recipient_id = auth.uid())
with check (public.is_admin() or recipient_id = auth.uid());

-- Initial editable branch data; booking days: Sunday=0, Monday=1, Wednesday=3.
insert into public.branches(name) values ('أكتوبر'), ('الإسكندرية'), ('الدقي')
on conflict (name) do nothing;

insert into public.branch_schedule(branch_id, weekday)
select id, case name when 'أكتوبر' then 0 when 'الإسكندرية' then 1 when 'الدقي' then 3 end
from public.branches
where name in ('أكتوبر', 'الإسكندرية', 'الدقي')
on conflict (branch_id, weekday) do nothing;

-- IMPORTANT:
-- Do not create users or assign roles from the public client.
-- Provision users through a trusted server-side admin process.
-- Add database triggers / audit protections and test RLS before production.
