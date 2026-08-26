-- Migration: Comprehensive Row Level Security (RLS) Policies for All Tables
-- File: supabase/migrations/20260826150000_enable_rls_all_tables.sql

begin;

-- ========================================================
-- 1. CATALOG TABLES (studios, equipment, services)
-- Read: Public (anon & authenticated)
-- Write: Admins only
-- ========================================================

-- Studios
alter table if exists public.studios enable row level security;
grant select on public.studios to anon, authenticated;
grant select, insert, update, delete on public.studios to service_role;

drop policy if exists "Public read studios" on public.studios;
drop policy if exists "Admins manage studios" on public.studios;

create policy "Public read studios" on public.studios
  for select to anon, authenticated
  using (true);

create policy "Admins manage studios" on public.studios
  for all to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
    or exists (
      select 1 from public.profiles
      where profiles.id = (select auth.uid()) and profiles.role in ('admin', 'manager')
    )
  );

-- Equipment
alter table if exists public.equipment enable row level security;
grant select on public.equipment to anon, authenticated;
grant select, insert, update, delete on public.equipment to service_role;

drop policy if exists "Public read equipment" on public.equipment;
drop policy if exists "Admins manage equipment" on public.equipment;

create policy "Public read equipment" on public.equipment
  for select to anon, authenticated
  using (true);

create policy "Admins manage equipment" on public.equipment
  for all to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
    or exists (
      select 1 from public.profiles
      where profiles.id = (select auth.uid()) and profiles.role in ('admin', 'manager')
    )
  );

-- Services
alter table if exists public.services enable row level security;
grant select on public.services to anon, authenticated;
grant select, insert, update, delete on public.services to service_role;

drop policy if exists "Public read services" on public.services;
drop policy if exists "Admins manage services" on public.services;

create policy "Public read services" on public.services
  for select to anon, authenticated
  using (true);

create policy "Admins manage services" on public.services
  for all to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
    or exists (
      select 1 from public.profiles
      where profiles.id = (select auth.uid()) and profiles.role in ('admin', 'manager')
    )
  );


-- ========================================================
-- 2. USER PROFILES TABLE
-- Read & Write: Profile owner or Admin
-- ========================================================
alter table if exists public.profiles enable row level security;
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


-- ========================================================
-- 3. BOOKINGS TABLES (bookings, booking_services, booking_equipment)
-- Read & Insert: Authenticated owner
-- All: Admins
-- ========================================================

-- Bookings
alter table if exists public.bookings enable row level security;
revoke all on public.bookings from anon;
grant select, insert on public.bookings to authenticated;
grant select, insert, update, delete on public.bookings to service_role;

drop policy if exists "Users read own bookings" on public.bookings;
drop policy if exists "Users create own bookings" on public.bookings;
drop policy if exists "Admins manage bookings" on public.bookings;

create policy "Users read own bookings" on public.bookings
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users create own bookings" on public.bookings
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Admins manage bookings" on public.bookings
  for all to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
    or exists (
      select 1 from public.profiles
      where profiles.id = (select auth.uid()) and profiles.role in ('admin', 'manager')
    )
  );

-- Booking Services
alter table if exists public.booking_services enable row level security;
revoke all on public.booking_services from anon;
grant select, insert on public.booking_services to authenticated;
grant select, insert, update, delete on public.booking_services to service_role;

drop policy if exists "Users read own service bookings" on public.booking_services;
drop policy if exists "Users create own service bookings" on public.booking_services;
drop policy if exists "Admins manage service bookings" on public.booking_services;

create policy "Users read own service bookings" on public.booking_services
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users create own service bookings" on public.booking_services
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Admins manage service bookings" on public.booking_services
  for all to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
    or exists (
      select 1 from public.profiles
      where profiles.id = (select auth.uid()) and profiles.role in ('admin', 'manager')
    )
  );

-- Booking Equipment
alter table if exists public.booking_equipment enable row level security;
revoke all on public.booking_equipment from anon;
grant select, insert on public.booking_equipment to authenticated;
grant select, insert, update, delete on public.booking_equipment to service_role;

drop policy if exists "Users read own equipment bookings" on public.booking_equipment;
drop policy if exists "Users create own equipment bookings" on public.booking_equipment;
drop policy if exists "Admins manage equipment bookings" on public.booking_equipment;

create policy "Users read own equipment bookings" on public.booking_equipment
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users create own equipment bookings" on public.booking_equipment
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Admins manage equipment bookings" on public.booking_equipment
  for all to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
    or exists (
      select 1 from public.profiles
      where profiles.id = (select auth.uid()) and profiles.role in ('admin', 'manager')
    )
  );


-- ========================================================
-- 4. FAVORITES TABLE
-- Read, Insert, Delete: Authenticated owner
-- All: Admins
-- ========================================================
alter table if exists public.favorites enable row level security;
revoke all on public.favorites from anon;
grant select, insert, delete on public.favorites to authenticated;
grant select, insert, update, delete on public.favorites to service_role;

drop policy if exists "Users read own favorites" on public.favorites;
drop policy if exists "Users insert own favorites" on public.favorites;
drop policy if exists "Users delete own favorites" on public.favorites;
drop policy if exists "Admins manage favorites" on public.favorites;

create policy "Users read own favorites" on public.favorites
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users insert own favorites" on public.favorites
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users delete own favorites" on public.favorites
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "Admins manage favorites" on public.favorites
  for all to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
    or exists (
      select 1 from public.profiles
      where profiles.id = (select auth.uid()) and profiles.role in ('admin', 'manager')
    )
  );


-- ========================================================
-- 5. COUPONS TABLE
-- Read Active: Authenticated users
-- All: Admins
-- ========================================================
alter table if exists public.coupons enable row level security;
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
    or exists (
      select 1 from public.profiles
      where profiles.id = (select auth.uid()) and profiles.role in ('admin', 'manager')
    )
  );


-- ========================================================
-- 6. REVIEWS & SERVICE REVIEWS TABLES
-- Read: Public
-- Insert, Update, Delete: Authenticated owner
-- All: Admins
-- ========================================================

-- Studio Reviews
alter table if exists public.reviews enable row level security;
grant select on public.reviews to anon, authenticated;
grant select, insert, update, delete on public.reviews to service_role;

drop policy if exists "Public view studio reviews" on public.reviews;
drop policy if exists "Users create own studio reviews" on public.reviews;
drop policy if exists "Users update own studio reviews" on public.reviews;
drop policy if exists "Users delete own studio reviews" on public.reviews;
drop policy if exists "Admins manage studio reviews" on public.reviews;

create policy "Public view studio reviews" on public.reviews
  for select to anon, authenticated
  using (true);

create policy "Users create own studio reviews" on public.reviews
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users update own studio reviews" on public.reviews
  for update to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users delete own studio reviews" on public.reviews
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "Admins manage studio reviews" on public.reviews
  for all to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
    or exists (
      select 1 from public.profiles
      where profiles.id = (select auth.uid()) and profiles.role in ('admin', 'manager')
    )
  );

-- Service Reviews
alter table if exists public.service_reviews enable row level security;
grant select on public.service_reviews to anon, authenticated;
grant select, insert, update, delete on public.service_reviews to service_role;

drop policy if exists "Public view service reviews" on public.service_reviews;
drop policy if exists "Users create own service reviews" on public.service_reviews;
drop policy if exists "Users update own service reviews" on public.service_reviews;
drop policy if exists "Users delete own service reviews" on public.service_reviews;
drop policy if exists "Admins manage service reviews" on public.service_reviews;

create policy "Public view service reviews" on public.service_reviews
  for select to anon, authenticated
  using (true);

create policy "Users create own service reviews" on public.service_reviews
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users update own service reviews" on public.service_reviews
  for update to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users delete own service reviews" on public.service_reviews
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "Admins manage service reviews" on public.service_reviews
  for all to authenticated
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
    or exists (
      select 1 from public.profiles
      where profiles.id = (select auth.uid()) and profiles.role in ('admin', 'manager')
    )
  );


-- ========================================================
-- 7. BOOKING LOGS (AUDIT) & NOTIFICATIONS TABLES
-- ========================================================
alter table if exists public.booking_logs enable row level security;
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
    or exists (
      select 1 from public.profiles
      where profiles.id = (select auth.uid()) and profiles.role in ('admin', 'manager')
    )
  );

-- Notifications
alter table if exists public.notifications enable row level security;
revoke all on public.notifications from anon;
grant select, update on public.notifications to authenticated;
grant select, insert, update, delete on public.notifications to service_role;

drop policy if exists "Users view own notifications" on public.notifications;
create policy "Users view own notifications" on public.notifications
  for select to authenticated
  using ((select auth.uid()) = user_id);

commit;
