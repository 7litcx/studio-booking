-- Lumira SaaS Architecture, Cleanup of Demo Data, Workspace Settings & Integrity Constraints
-- Applies cleanly on top of existing studio-booking schema

begin;

-- ============================================================================
-- 1. CLEANUP DEMO / TEST DATA
-- ============================================================================
-- Remove test equipment "camera" / "asdfghj" only if unreferenced in active equipment bookings
delete from public.equipment e
where e.id = '78746868-4aaf-429f-9929-b40daeca3eb3'
  and e.name = 'camera'
  and e.description = 'asdfghj'
  and not exists (
    select 1 from public.booking_equipment be
    where e.id::text = any(be.equipment_ids)
  );

-- Sync expired coupons status & is_active strictly with expiry / expires_at
update public.coupons
set
  status = 'Expired',
  is_active = false
where (expiry is not null and expiry < current_date::text)
   or (expires_at is not null and expires_at < now());

-- Backfill null or mismatched studio_name / studio_name_ar in bookings from public.studios
update public.bookings b
set
  studio_name = s.name,
  studio_name_ar = coalesce(s.name_ar, s.name)
from public.studios s
where b.studio_id::text = s.id::text
  and (
    b.studio_name is null
    or trim(b.studio_name) = ''
    or b.studio_name = 'Lumiere Daylight Studio'
  );

-- ============================================================================
-- 2. SAAS MULTI-TENANT WORKSPACE SETTINGS & SUBSCRIPTION ONBOARDING
-- ============================================================================
create table if not exists public.workspace_settings (
  id text primary key default 'default',
  plan_tier text not null default 'pro' check (plan_tier in ('basic', 'pro', 'enterprise')),
  billing_cycle text not null default 'monthly' check (billing_cycle in ('monthly', 'annual')),
  business_name text not null default 'Lumira',
  business_name_ar text not null default 'لوميرا',
  tagline text default 'Studio Management & Booking Platform',
  tagline_ar text default 'منصة إدارة وحجز الاستوديوهات',
  logo_url text,
  subdomain text default 'lumira',
  custom_domain text,
  city text default 'Riyadh',
  city_ar text default 'الرياض',
  currency text not null default 'SAR',
  default_language text not null default 'ar' check (default_language in ('ar', 'en')),
  payment_provider text not null default 'stream',
  stream_merchant_id text,
  stream_enabled boolean not null default false,
  enabled_payment_methods text[] not null default array['mada', 'apple_pay', 'card']::text[],
  vat_enabled boolean not null default true,
  vat_number text,
  vat_rate numeric not null default 0.15,
  vat_mode text not null default 'inclusive' check (vat_mode in ('inclusive', 'exclusive')),
  cr_number text,
  national_address text,
  onboarding_completed boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into public.workspace_settings (
  id, plan_tier, business_name, business_name_ar, currency, default_language, payment_provider, enabled_payment_methods
) values (
  'default', 'pro', 'Lumira', 'لوميرا', 'SAR', 'ar', 'stream', array['mada', 'apple_pay', 'card']::text[]
)
on conflict (id) do nothing;

alter table public.workspace_settings enable row level security;

drop policy if exists "Public read safe workspace settings" on public.workspace_settings;
create policy "Public read safe workspace settings" on public.workspace_settings
  for select to anon, authenticated
  using (true);

drop policy if exists "Admins manage workspace settings" on public.workspace_settings;
create policy "Admins manage workspace settings" on public.workspace_settings
  for all to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

-- Studio SaaS onboarding & subscription applications
create table if not exists public.subscription_requests (
  id uuid primary key default gen_random_uuid(),
  plan_tier text not null check (plan_tier in ('basic', 'pro', 'enterprise')),
  billing_cycle text not null check (billing_cycle in ('monthly', 'annual')),
  studio_name text not null,
  studio_name_ar text,
  city text,
  contact_name text not null,
  contact_email text not null,
  contact_phone text not null,
  preferred_domain text,
  stream_account_status text not null default 'needs_setup',
  stream_merchant_ref text,
  vat_registered boolean not null default false,
  vat_number text,
  cr_number text,
  national_address text,
  notes text,
  status text not null default 'Pending' check (status in ('Pending', 'In Review', 'Active', 'Rejected')),
  created_at timestamptz not null default now()
);

alter table public.subscription_requests enable row level security;

drop policy if exists "Admins manage subscription requests" on public.subscription_requests;
create policy "Admins manage subscription requests" on public.subscription_requests
  for all to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

-- ============================================================================
-- 3. AUDIT LOGS FOR REFUNDS & BOOKING STATUS CHANGES
-- ============================================================================
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  actor_email text,
  action text not null,
  target_type text not null,
  target_id text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.audit_logs enable row level security;

drop policy if exists "Admins read audit logs" on public.audit_logs;
create policy "Admins read audit logs" on public.audit_logs
  for select to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

-- ============================================================================
-- 4. STUDIOS, SERVICES, BOOKINGS & REVIEWS SCHEMA EXTENSIONS
-- ============================================================================
alter table public.studios
  add column if not exists archived boolean not null default false,
  add column if not exists is_active boolean not null default true,
  add column if not exists open_time text not null default '09:00',
  add column if not exists close_time text not null default '23:00',
  add column if not exists closed_weekdays integer[] not null default '{}'::integer[],
  add column if not exists half_day_price numeric,
  add column if not exists full_day_price numeric,
  add column if not exists buffer_minutes integer not null default 0,
  add column if not exists cancellation_policy text;

alter table public.services
  add column if not exists studio_id text;

alter table public.bookings
  add column if not exists payment_method text not null default 'mada',
  add column if not exists subtotal_amount numeric,
  add column if not exists vat_amount numeric not null default 0,
  add column if not exists audit_history jsonb not null default '[]'::jsonb;

alter table public.booking_equipment
  add column if not exists payment_method text not null default 'mada',
  add column if not exists subtotal_amount numeric,
  add column if not exists vat_amount numeric not null default 0,
  add column if not exists audit_history jsonb not null default '[]'::jsonb;

alter table public.booking_services
  add column if not exists payment_method text not null default 'mada',
  add column if not exists subtotal_amount numeric,
  add column if not exists vat_amount numeric not null default 0,
  add column if not exists audit_history jsonb not null default '[]'::jsonb;

alter table public.reviews
  add column if not exists is_approved boolean not null default false,
  add column if not exists verified_booking_id uuid;

alter table public.service_reviews
  add column if not exists is_approved boolean not null default false,
  add column if not exists verified_booking_id uuid;

-- Update public.reviews / service_reviews SELECT policies so unapproved reviews aren't shown publicly
drop policy if exists "Public can view approved studio reviews" on public.reviews;
drop policy if exists "Public reviews are viewable by everyone" on public.reviews;
create policy "Public can view approved studio reviews" on public.reviews
  for select to anon, authenticated
  using (
    is_approved = true
    or (select auth.uid()) = user_id
    or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
  );

drop policy if exists "Public can view approved service reviews" on public.service_reviews;
create policy "Public can view approved service reviews" on public.service_reviews
  for select to anon, authenticated
  using (
    is_approved = true
    or (select auth.uid()) = user_id
    or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
  );

-- Explicit role grants so PostgREST (anon, authenticated, service_role) can access the new tables
grant usage on schema public to anon, authenticated, service_role;
grant select on table public.workspace_settings to anon, authenticated;
grant all on table public.workspace_settings, public.subscription_requests, public.audit_logs to service_role;
grant select, insert, update, delete on table public.workspace_settings, public.subscription_requests to authenticated;
grant select on table public.audit_logs to authenticated;

commit;
