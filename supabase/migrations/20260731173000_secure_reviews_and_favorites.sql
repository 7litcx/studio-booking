-- Migration: Backfill invoice tokens & secure reviews and favorites ownership with RLS.
begin;

-- 1. Backfill invoice_token for existing NULL records across booking tables
update public.bookings set invoice_token = gen_random_uuid() where invoice_token is null;
update public.booking_services set invoice_token = gen_random_uuid() where invoice_token is null;
update public.booking_equipment set invoice_token = gen_random_uuid() where invoice_token is null;

-- 2. Add user_id to reviews, service_reviews, and favorites
alter table if exists public.reviews add column if not exists user_id uuid references auth.users(id);
alter table if exists public.service_reviews add column if not exists user_id uuid references auth.users(id);
alter table if exists public.favorites add column if not exists user_id uuid references auth.users(id);

create index if not exists reviews_user_id_idx on public.reviews(user_id);
create index if not exists service_reviews_user_id_idx on public.service_reviews(user_id);
create index if not exists favorites_user_id_idx on public.favorites(user_id);

-- 3. Revoke anonymous mutations and grant authenticated access
revoke all on public.reviews, public.service_reviews, public.favorites from anon;
grant select, insert on public.reviews, public.service_reviews, public.favorites to authenticated;
grant select, insert, update, delete on public.reviews, public.service_reviews, public.favorites to service_role;

-- 4. Enable Row Level Security
alter table if exists public.reviews enable row level security;
alter table if exists public.service_reviews enable row level security;
alter table if exists public.favorites enable row level security;

-- 5. Define Policies
drop policy if exists "Anyone can read reviews" on public.reviews;
drop policy if exists "Authenticated users create reviews" on public.reviews;
drop policy if exists "Admins manage reviews" on public.reviews;

create policy "Anyone can read reviews" on public.reviews for select using (true);
create policy "Authenticated users create reviews" on public.reviews for insert to authenticated with check ((select auth.uid()) = user_id or user_id is null);
create policy "Admins manage reviews" on public.reviews for all to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Anyone can read service reviews" on public.service_reviews;
drop policy if exists "Authenticated users create service reviews" on public.service_reviews;
drop policy if exists "Admins manage service reviews" on public.service_reviews;

create policy "Anyone can read service reviews" on public.service_reviews for select using (true);
create policy "Authenticated users create service reviews" on public.service_reviews for insert to authenticated with check ((select auth.uid()) = user_id or user_id is null);
create policy "Admins manage service reviews" on public.service_reviews for all to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Users read own favorites" on public.favorites;
drop policy if exists "Users insert own favorites" on public.favorites;
drop policy if exists "Users delete own favorites" on public.favorites;

create policy "Users read own favorites" on public.favorites for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users insert own favorites" on public.favorites for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users delete own favorites" on public.favorites for delete to authenticated using ((select auth.uid()) = user_id);

commit;
