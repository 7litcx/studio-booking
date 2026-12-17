-- Fix PL/pgSQL ambiguous variable/column name `equipment_id` in create_equipment_booking_atomic
-- `public.booking_equipment` contains both `equipment_id` and `equipment_ids`, which collided with
-- the local loop variable `equipment_id` (SQLSTATE 42702).

begin;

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
  v_equipment_id text;
  v_total_quantity integer;
  v_booked_quantity integer;
  v_booking_id uuid := gen_random_uuid();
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

  for v_equipment_id in
    select unnest(p_equipment_ids) order by 1
  loop
    perform pg_advisory_xact_lock(hashtext(v_equipment_id));
  end loop;

  for v_equipment_id in
    select unnest(p_equipment_ids)
  loop
    select e.quantity into v_total_quantity
    from public.equipment e
    where e.id::text = v_equipment_id
      and coalesce(e.status, '') <> 'Maintenance'
      and coalesce(e.status, '') <> 'Unavailable'
    for update;

    if not found or v_total_quantity is null or v_total_quantity <= 0 then
      raise exception 'EQUIPMENT_UNAVAILABLE: item % is unavailable', v_equipment_id;
    end if;

    select count(*) into v_booked_quantity
    from public.booking_equipment be
    where v_equipment_id = any(be.equipment_ids)
      and coalesce(be.status, '') <> 'Cancelled'
      and be.booking_date <= p_end_date::text
      and be.end_date >= p_booking_date::text
      and (
        not (be.booking_date = be.end_date and p_booking_date = p_end_date and be.booking_date = p_booking_date::text)
        or (p_start_time < be.end_time and p_end_time > be.start_time)
      );

    if v_booked_quantity >= v_total_quantity then
      raise exception 'EQUIPMENT_UNAVAILABLE: item % has no remaining units', v_equipment_id;
    end if;
  end loop;

  insert into public.booking_equipment (
    id, quantity, equipment_ids, equipment_names, equipment_names_ar,
    booking_date, end_date, start_time, end_time,
    customer_name, customer_email, total_price, status, user_id, invoice_token
  ) values (
    v_booking_id, 1, p_equipment_ids, p_equipment_names, p_equipment_names_ar,
    p_booking_date::text, p_end_date::text, p_start_time, p_end_time,
    p_customer_name, p_customer_email, p_total_price, 'Pending', p_user_id, gen_random_uuid()::text
  );

  return v_booking_id;
end;
$$;

revoke all on function public.create_equipment_booking_atomic(text[], text[], text[], date, date, text, text, text, text, numeric, uuid) from public;
grant execute on function public.create_equipment_booking_atomic(text[], text[], text[], date, date, text, text, text, text, numeric, uuid) to service_role;

commit;
