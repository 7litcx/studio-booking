-- Serialize equipment reservations against inventory quantities and remove
-- self-referential profiles policies introduced by the previous RLS migration.
begin;

create schema if not exists private;

create or replace function private.is_admin_or_manager()
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role in ('admin', 'manager')
  );
$$;

revoke all on function private.is_admin_or_manager() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_admin_or_manager() to authenticated;

-- The profiles policy must not query profiles directly: doing so invokes itself.
drop policy if exists "Admins manage profiles" on public.profiles;
create policy "Admins manage profiles" on public.profiles
  for all to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
    or (select private.is_admin_or_manager())
  )
  with check (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
    or (select private.is_admin_or_manager())
  );

-- Repair every policy in the previous migration that used an RLS-protected
-- profiles lookup for manager authorization.
do $$
declare
  policy_record record;
  policy_definition text;
begin
  for policy_record in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and policyname in (
        'Admins manage studios', 'Admins manage equipment', 'Admins manage services',
        'Admins manage bookings', 'Admins manage service bookings', 'Admins manage equipment bookings',
        'Admins manage favorites', 'Admins manage coupons', 'Admins manage studio reviews',
        'Admins manage service reviews', 'Admins view all booking logs'
      )
  loop
    execute format('drop policy %I on %I.%I', policy_record.policyname, policy_record.schemaname, policy_record.tablename);
    policy_definition := format(
      'create policy %I on %I.%I for all to authenticated using (((select auth.jwt()) -> ''app_metadata'' ->> ''role'') = ''admin'' or (select private.is_admin_or_manager())) with check (((select auth.jwt()) -> ''app_metadata'' ->> ''role'') = ''admin'' or (select private.is_admin_or_manager()))',
      policy_record.policyname, policy_record.schemaname, policy_record.tablename
    );
    execute policy_definition;
  end loop;
end $$;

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
  if p_end_date < p_booking_date then
    raise exception 'EQUIPMENT_UNAVAILABLE: invalid date range';
  end if;

  if cardinality(p_equipment_ids) is null
    or cardinality(p_equipment_ids) = 0
    or cardinality(p_equipment_ids) <> cardinality(array(select distinct unnest(p_equipment_ids))) then
    raise exception 'EQUIPMENT_UNAVAILABLE: invalid equipment selection';
  end if;

  -- Lock each inventory key in a deterministic order. The lock lasts until
  -- transaction completion, preventing concurrent reservations from both
  -- observing the same remaining unit.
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
    for update;

    if not found or total_quantity is null or total_quantity <= 0 then
      raise exception 'EQUIPMENT_UNAVAILABLE: item % is unavailable', equipment_id;
    end if;

    select count(*) into booked_quantity
    from public.booking_equipment
    where equipment_id = any(equipment_ids)
      and status <> 'Cancelled'
      and booking_date <= p_end_date
      and end_date >= p_booking_date;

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
    p_booking_date, p_end_date, p_start_time, p_end_time,
    p_customer_name, p_customer_email, p_total_price, 'Pending', p_user_id, gen_random_uuid()
  );

  return booking_id;
end;
$$;

revoke all on function public.create_equipment_booking_atomic(text[], text[], text[], date, date, text, text, text, text, numeric, uuid) from public;
grant execute on function public.create_equipment_booking_atomic(text[], text[], text[], date, date, text, text, text, text, numeric, uuid) to service_role;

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
      and booking_date = p_booking_date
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
    booking_id, p_studio_id, p_studio_name, p_studio_name_ar, p_booking_date, p_start_time, p_end_time,
    p_guest_count, p_time_slots, p_customer_name, p_customer_email, p_total_price, 'Pending', p_user_id, gen_random_uuid()
  );

  return booking_id;
end;
$$;

revoke all on function public.create_studio_booking_atomic(text, text, text, date, text, text, integer, text[], text, text, numeric, uuid) from public;
grant execute on function public.create_studio_booking_atomic(text, text, text, date, text, text, integer, text[], text, text, numeric, uuid) to service_role;

create or replace function public.create_service_booking_atomic(
  p_service_id text,
  p_service_title text,
  p_service_title_ar text,
  p_booking_date date,
  p_time_slot text,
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
  perform pg_advisory_xact_lock(hashtext(concat_ws('|', p_service_id, p_booking_date::text, p_time_slot)));

  if exists (
    select 1 from public.booking_services
    where service_id::text = p_service_id
      and booking_date = p_booking_date
      and time_slot = p_time_slot
      and status <> 'Cancelled'
  ) then
    raise exception 'SERVICE_UNAVAILABLE: selected slot is already booked';
  end if;

  insert into public.booking_services (
    id, service_id, service_title, service_title_ar, booking_date, time_slot,
    customer_name, customer_email, total_price, status, user_id, invoice_token
  ) values (
    booking_id, p_service_id, p_service_title, p_service_title_ar, p_booking_date, p_time_slot,
    p_customer_name, p_customer_email, p_total_price, 'Pending', p_user_id, gen_random_uuid()
  );

  return booking_id;
end;
$$;

revoke all on function public.create_service_booking_atomic(text, text, text, date, text, text, text, numeric, uuid) from public;
grant execute on function public.create_service_booking_atomic(text, text, text, date, text, text, text, numeric, uuid) to service_role;

commit;
