-- Security, RLS & Schema Integrity Hardening Migration
-- Aligned with live studio-booking database schema

begin;

-- ============================================================================
-- 1. PROFILES: Remove legacy permissive policies & prevent role escalation
-- ============================================================================
drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "Users view own profile" on public.profiles;
drop policy if exists "Users insert own profile" on public.profiles;
drop policy if exists "Users update own profile" on public.profiles;

create policy "Users view own profile" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "Users insert own profile" on public.profiles
  for insert to authenticated
  with check (
    (select auth.uid()) = id
    and coalesce(role, 'user') = 'user'
  );

create policy "Users update own profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check (
    (select auth.uid()) = id
    and role = (select p.role from public.profiles p where p.id = (select auth.uid()))
  );

create or replace function private.guard_profile_role_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_user in ('postgres', 'service_role') then
    return NEW;
  end if;

  if ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin' then
    return NEW;
  end if;

  if TG_OP = 'INSERT' then
    NEW.role := 'user';
    return NEW;
  end if;

  if TG_OP = 'UPDATE' and NEW.role is distinct from OLD.role then
    raise exception 'FORBIDDEN: Only admins may change profile roles.';
  end if;

  return NEW;
end;
$$;

drop trigger if exists guard_profile_role_change_trigger on public.profiles;
create trigger guard_profile_role_change_trigger
  before insert or update on public.profiles
  for each row execute procedure private.guard_profile_role_change();

-- Harden trigger function search_path & revoke direct RPC execution
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (
    NEW.id,
    coalesce(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.email,
    'user'
  )
  on conflict (id) do nothing;
  return NEW;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create or replace function public.update_updated_at_column()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  NEW.updated_at = now();
  return NEW;
end;
$$;

-- ============================================================================
-- 2. LEGACY RPC: Revoke public/anon/authenticated access to create_booking_atomic
-- ============================================================================
do $$
begin
  if exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'create_booking_atomic'
  ) then
    revoke all on function public.create_booking_atomic(
      text, date, text, text, text, text, numeric, integer, uuid, text, text, text, text, text
    ) from public, anon, authenticated;
    grant execute on function public.create_booking_atomic(
      text, date, text, text, text, text, numeric, integer, uuid, text, text, text, text, text
    ) to service_role;
  end if;
end $$;

-- ============================================================================
-- 3. FAVORITES: Align studio_id type (text) with studios.id (text)
-- ============================================================================
alter table public.favorites
  alter column studio_id type text using studio_id::text;

-- ============================================================================
-- 4. COUPONS: Add normalized columns alongside existing columns & backfill
-- ============================================================================
alter table public.coupons
  add column if not exists id uuid default gen_random_uuid(),
  add column if not exists discount_type text default 'percentage',
  add column if not exists discount_value numeric,
  add column if not exists min_amount numeric default 0,
  add column if not exists max_discount numeric,
  add column if not exists usage_limit integer,
  add column if not exists used_count integer default 0,
  add column if not exists is_active boolean default true,
  add column if not exists expires_at timestamptz;

update public.coupons
set
  id = coalesce(id, gen_random_uuid()),
  discount_type = coalesce(discount_type, 'percentage'),
  discount_value = coalesce(discount_value, discount),
  usage_limit = coalesce(usage_limit, "limit"),
  used_count = coalesce(used_count, usage, 0),
  is_active = coalesce(is_active, status = 'Active')
where discount_value is null or id is null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'coupons_id_key'
  ) then
    alter table public.coupons add constraint coupons_id_key unique (id);
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'coupons_discount_type_check'
  ) then
    alter table public.coupons add constraint coupons_discount_type_check check (discount_type in ('percentage', 'fixed'));
  end if;
end $$;

-- ============================================================================
-- 5. ATOMIC BOOKING RPCs: Fix text/date comparisons & past/same-day checks
-- ============================================================================
create or replace function public.create_studio_booking_atomic(
  p_studio_id text,
  p_studio_name text,
  p_studio_name_ar text,
  p_booking_date date,
  p_start_time text,
  p_end_time text,
  p_guest_count integer,
  p_time_slots text[],
  p_customer_name text,
  p_customer_email text,
  p_total_price numeric,
  p_user_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  booking_id uuid := gen_random_uuid();
begin
  perform pg_advisory_xact_lock(hashtext(concat_ws('|', p_studio_id, p_booking_date::text)));

  if exists (
    select 1 from public.bookings
    where studio_id::text = p_studio_id
      and booking_date = p_booking_date::text
      and status <> 'Cancelled'
      and p_start_time < end_time
      and p_end_time > start_time
  ) then
    raise exception 'STUDIO_UNAVAILABLE: selected time overlaps an active booking';
  end if;

  insert into public.bookings (
    id, studio_id, studio_name, studio_name_ar, booking_date, start_time, end_time,
    guest_count, time_slots, customer_name, customer_email, total_price, status, user_id, invoice_token
  ) values (
    booking_id, p_studio_id, p_studio_name, p_studio_name_ar, p_booking_date::text, p_start_time, p_end_time,
    p_guest_count, p_time_slots, p_customer_name, p_customer_email, p_total_price, 'Pending', p_user_id, gen_random_uuid()::text
  );

  return booking_id;
end;
$$;

revoke all on function public.create_studio_booking_atomic(text, text, text, date, text, text, integer, text[], text, text, numeric, uuid) from public;
grant execute on function public.create_studio_booking_atomic(text, text, text, date, text, text, integer, text[], text, text, numeric, uuid) to service_role;

create or replace function public.create_equipment_booking_atomic(
  p_equipment_ids text[],
  p_equipment_names text[],
  p_equipment_names_ar text[],
  p_booking_date date,
  p_end_date date,
  p_start_time text,
  p_end_time text,
  p_customer_name text,
  p_customer_email text,
  p_total_price numeric,
  p_user_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  equipment_id text;
  total_quantity integer;
  booked_quantity integer;
  booking_id uuid := gen_random_uuid();
begin
  if p_booking_date < current_date then
    raise exception 'EQUIPMENT_UNAVAILABLE: booking date cannot be in the past';
  end if;

  if p_end_date < p_booking_date then
    raise exception 'EQUIPMENT_UNAVAILABLE: invalid date range';
  end if;

  if p_booking_date = p_end_date and p_end_time <= p_start_time then
    raise exception 'EQUIPMENT_UNAVAILABLE: end time must be after start time';
  end if;

  if cardinality(p_equipment_ids) is null
    or cardinality(p_equipment_ids) = 0
    or cardinality(p_equipment_ids) <> cardinality(array(select distinct unnest(p_equipment_ids))) then
    raise exception 'EQUIPMENT_UNAVAILABLE: invalid equipment selection';
  end if;

  for equipment_id in
    select unnest(p_equipment_ids) order by 1
  loop
    perform pg_advisory_xact_lock(hashtext(equipment_id));
  end loop;

  for equipment_id in
    select unnest(p_equipment_ids)
  loop
    select quantity into total_quantity
    from public.equipment
    where id::text = equipment_id
      and status <> 'Maintenance'
      and status <> 'Unavailable'
    for update;

    if not found or total_quantity is null or total_quantity <= 0 then
      raise exception 'EQUIPMENT_UNAVAILABLE: item % is unavailable', equipment_id;
    end if;

    select count(*) into booked_quantity
    from public.booking_equipment
    where equipment_id = any(equipment_ids)
      and status <> 'Cancelled'
      and booking_date <= p_end_date::text
      and end_date >= p_booking_date::text
      and (
        not (booking_date = end_date and p_booking_date = p_end_date and booking_date = p_booking_date::text)
        or (p_start_time < end_time and p_end_time > start_time)
      );

    if booked_quantity >= total_quantity then
      raise exception 'EQUIPMENT_UNAVAILABLE: item % has no remaining units', equipment_id;
    end if;
  end loop;

  insert into public.booking_equipment (
    id, equipment_ids, equipment_names, equipment_names_ar,
    booking_date, end_date, start_time, end_time,
    customer_name, customer_email, total_price, status, user_id, invoice_token
  ) values (
    booking_id, p_equipment_ids, p_equipment_names, p_equipment_names_ar,
    p_booking_date::text, p_end_date::text, p_start_time, p_end_time,
    p_customer_name, p_customer_email, p_total_price, 'Pending', p_user_id, gen_random_uuid()::text
  );

  return booking_id;
end;
$$;

revoke all on function public.create_equipment_booking_atomic(text[], text[], text[], date, date, text, text, text, text, numeric, uuid) from public;
grant execute on function public.create_equipment_booking_atomic(text[], text[], text[], date, date, text, text, text, text, numeric, uuid) to service_role;

-- ============================================================================
-- 6. NOTIFICATIONS: Allow users to update (mark as read) their own notifications
-- ============================================================================
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'notifications'
  ) then
    drop policy if exists "Users update own notifications" on public.notifications;
    create policy "Users update own notifications" on public.notifications
      for update to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;
end $$;

commit;
