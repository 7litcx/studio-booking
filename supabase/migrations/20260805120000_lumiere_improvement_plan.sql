-- Migration: Lumiere Studios Documentation Review & Improvement Plan (Schema Updates & RPC)
-- File: supabase/migrations/20260805120000_lumiere_improvement_plan.sql

begin;

-- ==========================================
-- 1. BOOKINGS: Add guest_count column & check constraint
-- ==========================================
alter table public.bookings add column if not exists guest_count integer default 1;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'bookings_guest_count_check'
  ) then
    alter table public.bookings add constraint bookings_guest_count_check check (guest_count > 0);
  end if;
end $$;

-- ==========================================
-- 2. EQUIPMENT: Add quantity & available_quantity
-- ==========================================
alter table if exists public.equipment add column if not exists quantity integer default 1 check (quantity >= 0);
alter table if exists public.equipment add column if not exists available_quantity integer default 1 check (available_quantity >= 0);

-- ==========================================
-- 3. PROFILES: User Profiles Table & RLS
-- ==========================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  company text,
  avatar text,
  preferred_language text default 'en',
  role text default 'customer' check (role in ('admin', 'manager', 'staff', 'customer')),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.profiles enable row level security;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.profiles to service_role;

drop policy if exists "Users view own profile" on public.profiles;
drop policy if exists "Users update own profile" on public.profiles;
drop policy if exists "Users insert own profile" on public.profiles;
drop policy if exists "Admins manage profiles" on public.profiles;

create policy "Users view own profile" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "Users update own profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "Users insert own profile" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

create policy "Admins manage profiles" on public.profiles
  for all to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
    or exists (
      select 1 from public.profiles
      where profiles.id = (select auth.uid()) and profiles.role in ('admin', 'manager')
    )
  );

-- Auto-create profile trigger on auth.users signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name, avatar)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    coalesce(new.raw_user_meta_data->>'avatar_url', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ==========================================
-- 4. FAVORITES: User Favorites Table & RLS
-- ==========================================
create table if not exists public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  studio_id text not null,
  created_at timestamptz default now(),
  unique(user_id, studio_id)
);

alter table public.favorites enable row level security;
grant select, insert, delete on public.favorites to authenticated;
grant select, insert, update, delete on public.favorites to service_role;

drop policy if exists "Users read own favorites" on public.favorites;
drop policy if exists "Users insert own favorites" on public.favorites;
drop policy if exists "Users delete own favorites" on public.favorites;
drop policy if exists "Admins manage favorites" on public.favorites;

create policy "Users read own favorites" on public.favorites
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "Users insert own favorites" on public.favorites
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "Users delete own favorites" on public.favorites
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Admins manage favorites" on public.favorites
  for all to authenticated using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
  );

-- ==========================================
-- 5. COUPONS: Table & RLS
-- ==========================================
create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  discount_type text check (discount_type in ('percentage', 'fixed')),
  discount_value numeric not null check (discount_value > 0),
  min_amount numeric default 0,
  max_discount numeric,
  usage_limit int,
  used_count int default 0,
  is_active boolean default true,
  expires_at timestamptz,
  created_at timestamptz default now()
);

alter table public.coupons enable row level security;
grant select on public.coupons to authenticated;
grant select, insert, update, delete on public.coupons to service_role;

drop policy if exists "Anyone authenticated can view active coupons" on public.coupons;
drop policy if exists "Admins manage coupons" on public.coupons;

create policy "Anyone authenticated can view active coupons" on public.coupons
  for select to authenticated
  using (is_active = true and (expires_at is null or expires_at > now()));

create policy "Admins manage coupons" on public.coupons
  for all to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
  );

-- ==========================================
-- 6. BOOKING_LOGS: Audit Logs Table & Automatic Trigger
-- ==========================================
create table if not exists public.booking_logs (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null,
  previous_status text,
  new_status text not null,
  changed_by uuid references auth.users(id),
  changed_at timestamptz default now()
);

alter table public.booking_logs enable row level security;
grant select on public.booking_logs to authenticated;
grant select, insert, update, delete on public.booking_logs to service_role;

drop policy if exists "Users view logs for own bookings" on public.booking_logs;
drop policy if exists "Admins view all booking logs" on public.booking_logs;

create policy "Users view logs for own bookings" on public.booking_logs
  for select to authenticated
  using (
    exists (
      select 1 from public.bookings
      where bookings.id = booking_logs.booking_id
        and bookings.user_id = (select auth.uid())
    )
  );

create policy "Admins view all booking logs" on public.booking_logs
  for all to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
  );

-- Trigger function to automatically log status changes
create or replace function public.log_booking_status_change()
returns trigger as $$
begin
  if (TG_OP = 'INSERT') then
    insert into public.booking_logs (booking_id, previous_status, new_status, changed_by, changed_at)
    values (NEW.id, null, NEW.status, NEW.user_id, now());
  elsif (TG_OP = 'UPDATE' and OLD.status IS DISTINCT FROM NEW.status) then
    insert into public.booking_logs (booking_id, previous_status, new_status, changed_by, changed_at)
    values (NEW.id, OLD.status, NEW.status, coalesce((select auth.uid()), NEW.user_id), now());
  end if;
  return NEW;
end;
$$ language plpgsql security definer;

drop trigger if exists on_booking_status_change on public.bookings;
create trigger on_booking_status_change
  after insert or update on public.bookings
  for each row execute procedure public.log_booking_status_change();

-- ==========================================
-- 7. STUDIOS: Add maintenance_periods JSONB
-- ==========================================
alter table if exists public.studios add column if not exists maintenance_periods jsonb default '[]'::jsonb;

-- ==========================================
-- 8. STORED PROCEDURE / RPC: create_booking_atomic
-- ==========================================
create or replace function public.create_booking_atomic(
  p_studio_id text,
  p_booking_date date,
  p_start_time text,
  p_end_time text,
  p_customer_name text,
  p_customer_email text,
  p_total_price numeric,
  p_guest_count integer default 1,
  p_user_id uuid default null,
  p_studio_name text default '',
  p_studio_name_ar text default '',
  p_customer_phone text default '',
  p_notes text default '',
  p_status text default 'Pending'
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_studio_capacity integer;
  v_maintenance jsonb;
  v_m_start text;
  v_m_end text;
  v_m_item jsonb;
  v_booking_id uuid;
  v_conflict_count integer;
  v_result jsonb;
begin
  -- 1. Basic Parameter Validation
  if p_guest_count <= 0 then
    raise exception 'INVALID_GUEST_COUNT: Guest count must be greater than zero.';
  end if;

  if p_start_time >= p_end_time then
    raise exception 'INVALID_TIME_RANGE: Start time (%) must be earlier than end time (%).', p_start_time, p_end_time;
  end if;

  if p_booking_date < current_date then
    raise exception 'INVALID_BOOKING_DATE: Cannot book dates in the past.';
  end if;

  -- 2. Operating Hours Validation (08:00 to 23:00)
  if p_start_time < '08:00' or p_end_time > '23:00' then
    raise exception 'OUTSIDE_OPERATING_HOURS: Bookings must be within operating hours (08:00 - 23:00).';
  end if;

  -- 3. Studio Capacity & Maintenance Checks
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'studios') then
    select capacity, maintenance_periods into v_studio_capacity, v_maintenance
    from public.studios
    where id::text = p_studio_id or name = p_studio_id;

    if v_studio_capacity is not null and p_guest_count > v_studio_capacity then
      raise exception 'EXCEEDS_CAPACITY: Guest count (%) exceeds studio capacity (%).', p_guest_count, v_studio_capacity;
    end if;

    if v_maintenance is not null and jsonb_array_length(v_maintenance) > 0 then
      for v_m_item in select * from jsonb_array_elements(v_maintenance) loop
        v_m_start := v_m_item->>'start_date';
        v_m_end := v_m_item->>'end_date';
        if v_m_start is not null and v_m_end is not null then
          if p_booking_date >= v_m_start::date and p_booking_date <= v_m_end::date then
            raise exception 'STUDIO_UNDER_MAINTENANCE: The studio is under maintenance on %.', p_booking_date;
          end if;
        end if;
      end loop;
    end if;
  end if;

  -- 4. Check Slot Overlaps with Transaction Locking (FOR UPDATE)
  perform 1
  from public.bookings
  where studio_id = p_studio_id
    and booking_date = p_booking_date
    and status <> 'Cancelled'
  for update;

  select count(*) into v_conflict_count
  from public.bookings
  where studio_id = p_studio_id
    and booking_date = p_booking_date
    and status <> 'Cancelled'
    and (p_start_time < end_time and p_end_time > start_time);

  if v_conflict_count > 0 then
    raise exception 'SLOT_OVERLAP_CONFLICT: The requested slot (% - %) on % is already booked.', p_start_time, p_end_time, p_booking_date;
  end if;

  -- 5. Insert Booking Atomically
  v_booking_id := gen_random_uuid();

  insert into public.bookings (
    id,
    studio_id,
    studio_name,
    studio_name_ar,
    booking_date,
    start_time,
    end_time,
    guest_count,
    customer_name,
    customer_email,
    total_price,
    status,
    user_id,
    invoice_token,
    created_at
  ) values (
    v_booking_id,
    p_studio_id,
    p_studio_name,
    p_studio_name_ar,
    p_booking_date,
    p_start_time,
    p_end_time,
    p_guest_count,
    p_customer_name,
    p_customer_email,
    p_total_price,
    coalesce(p_status, 'Pending'),
    coalesce(p_user_id, auth.uid()),
    gen_random_uuid(),
    now()
  );

  select jsonb_build_object(
    'id', id,
    'studio_id', studio_id,
    'booking_date', booking_date,
    'start_time', start_time,
    'end_time', end_time,
    'guest_count', guest_count,
    'status', status,
    'total_price', total_price,
    'created_at', created_at
  ) into v_result
  from public.bookings
  where id = v_booking_id;

  return v_result;
end;
$$;

grant execute on function public.create_booking_atomic to authenticated;
grant execute on function public.create_booking_atomic to service_role;

commit;
