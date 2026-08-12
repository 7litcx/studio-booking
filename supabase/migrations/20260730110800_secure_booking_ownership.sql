-- Authenticated booking ownership and RLS.
-- Existing bookings remain visible to admins but are not assigned to arbitrary users.
begin;

alter table public.bookings add column if not exists user_id uuid references auth.users(id);
alter table public.bookings add column if not exists invoice_token uuid unique;
alter table public.booking_services add column if not exists user_id uuid references auth.users(id);
alter table public.booking_services add column if not exists invoice_token uuid unique;
alter table public.booking_equipment add column if not exists user_id uuid references auth.users(id);
alter table public.booking_equipment add column if not exists invoice_token uuid unique;

create index if not exists bookings_user_id_idx on public.bookings(user_id);
create index if not exists booking_services_user_id_idx on public.booking_services(user_id);
create index if not exists booking_equipment_user_id_idx on public.booking_equipment(user_id);

revoke all on public.bookings, public.booking_services, public.booking_equipment from anon;
grant select, insert on public.bookings, public.booking_services, public.booking_equipment to authenticated;
grant select, insert, update, delete on public.bookings, public.booking_services, public.booking_equipment to service_role;

alter table public.bookings enable row level security;
alter table public.booking_services enable row level security;
alter table public.booking_equipment enable row level security;

drop policy if exists "Users read own bookings" on public.bookings;
drop policy if exists "Users create own bookings" on public.bookings;
drop policy if exists "Admins manage bookings" on public.bookings;
create policy "Users read own bookings" on public.bookings for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users create own bookings" on public.bookings for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Admins manage bookings" on public.bookings for all to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin') with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Users read own service bookings" on public.booking_services;
drop policy if exists "Users create own service bookings" on public.booking_services;
drop policy if exists "Admins manage service bookings" on public.booking_services;
create policy "Users read own service bookings" on public.booking_services for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users create own service bookings" on public.booking_services for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Admins manage service bookings" on public.booking_services for all to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin') with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Users read own equipment bookings" on public.booking_equipment;
drop policy if exists "Users create own equipment bookings" on public.booking_equipment;
drop policy if exists "Admins manage equipment bookings" on public.booking_equipment;
create policy "Users read own equipment bookings" on public.booking_equipment for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users create own equipment bookings" on public.booking_equipment for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Admins manage equipment bookings" on public.booking_equipment for all to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin') with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

commit;
