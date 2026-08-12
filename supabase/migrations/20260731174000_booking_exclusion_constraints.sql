-- Migration: Add btree_gist extension and PostgreSQL exclusion constraint on bookings to prevent double-booking race conditions.
-- Down/Rollback SQL:
-- ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_no_overlap;

begin;

-- 1. Ensure required PostgreSQL extension for GIST range indexing on UUID/text columns is enabled
create extension if not exists btree_gist;

-- 2. Pre-check: Detect existing overlapping active bookings before applying constraint
do $$
declare
  overlap_count integer;
begin
  select count(*) into overlap_count
  from public.bookings b1
  join public.bookings b2 on b1.studio_id = b2.studio_id
    and b1.booking_date = b2.booking_date
    and b1.id <> b2.id
    and b1.status <> 'Cancelled'
    and b2.status <> 'Cancelled'
    and (b1.start_time < b2.end_time and b1.end_time > b2.start_time);

  if overlap_count > 0 then
    raise warning 'Found % overlapping booking pairs. Please resolve overlaps before applying strict constraint.', overlap_count;
  end if;
end $$;

-- 3. Add Exclusion Constraint (prevents overlapping start_time/end_time ranges for same studio and date)
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'bookings_no_overlap'
  ) then
    alter table public.bookings add constraint bookings_no_overlap
    exclude using gist (
      studio_id with =,
      booking_date with =,
      tsrange(
        (booking_date || 'T' || start_time || ':00')::timestamp,
        (booking_date || 'T' || end_time || ':00')::timestamp
      ) with &&
    ) where (status <> 'Cancelled');
  end if;
exception
  when others then
    raise notice 'Could not apply exclusion constraint: %. Manual cleanup of overlapping records may be required.', SQLERRM;
end $$;

commit;
