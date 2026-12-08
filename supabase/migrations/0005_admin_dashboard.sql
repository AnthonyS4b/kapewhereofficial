-- KapeWhere developer-only admin dashboard schema, RBAC hardening,
-- analytics telemetry, structured cafe reports, and audit indexes.
-- Run in the Supabase SQL Editor (or regenerate setup.sql via `npm run setup:sql`).

-- ---------------------------------------------------------------------------
-- 1. Harden `profiles`: account suspension, email cache, & anti-escalation
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column if not exists email text,
  add column if not exists account_status text not null default 'active'
    check (account_status in ('active', 'suspended')),
  add column if not exists suspended_at timestamptz,
  add column if not exists suspended_reason text,
  add column if not exists last_seen_at timestamptz;

create index if not exists profiles_role_status_idx
  on public.profiles (role, account_status);

create index if not exists profiles_created_at_idx
  on public.profiles (created_at desc);

-- Backfill email on existing profiles from auth.users (safe no-op if already set).
update public.profiles p
set email = u.email
from auth.users u
where p.id = u.id
  and (p.email is null or p.email <> u.email);

-- Preserve email, display_name, and avatar_url on OAuth signup.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      split_part(coalesce(new.email, 'contributor'), '@', 1)
    ),
    coalesce(
      new.raw_user_meta_data ->> 'avatar_url',
      new.raw_user_meta_data ->> 'picture'
    )
  )
  on conflict (id) do update
  set
    email = coalesce(excluded.email, public.profiles.email),
    avatar_url = coalesce(public.profiles.avatar_url, excluded.avatar_url);
  return new;
end;
$$;

-- Active-only admin helper using cached auth.uid() lookup.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
      and account_status = 'active'
  );
$$;

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and account_status = 'active'
  );
$$;

-- Prevent regular authenticated users from ever elevating their own role or
-- unsuspending themselves, even if an UPDATE policy is added in the future.
create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  claims_raw text := nullif(current_setting('request.jwt.claims', true), '');
  jwt_role text := coalesce(
    case
      when claims_raw is not null then (claims_raw::jsonb ->> 'role')
      else null
    end,
    nullif(current_setting('request.jwt.claim.role', true), ''),
    ''
  );
  pg_role text := coalesce(nullif(current_setting('role', true), ''), session_user);
begin
  -- Allow server-side service_role writes and direct Postgres/SQL Editor administration.
  if jwt_role = 'service_role'
     or (
       jwt_role = ''
       and pg_role in ('none', 'postgres', 'supabase_admin', 'supabase_auth_admin')
       and session_user in ('postgres', 'supabase_admin', 'supabase_auth_admin')
     ) then
    return new;
  end if;

  if not public.is_admin() then
    if new.role is distinct from old.role
       or new.account_status is distinct from old.account_status
       or new.suspended_at is distinct from old.suspended_at
       or new.suspended_reason is distinct from old.suspended_reason
       or new.trust_level is distinct from old.trust_level
       or new.accepted_edits is distinct from old.accepted_edits then
      raise exception 'Insufficient privileges to modify protected profile fields'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_prevent_privilege_escalation on public.profiles;
create trigger profiles_prevent_privilege_escalation
before update on public.profiles
for each row execute function public.prevent_profile_privilege_escalation();

-- Tighten profiles SELECT policy so user emails, roles, and suspension reasons
-- are never readable by anonymous callers or other regular users.
drop policy if exists "Profiles are publicly readable" on public.profiles;
drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile"
  on public.profiles for select
  to authenticated
  using (
    (select auth.uid()) = id
    or (select public.is_admin())
  );

-- Allow active admins to manage profiles (suspend/reactivate) via RLS too.
drop policy if exists "Admins manage profiles" on public.profiles;
create policy "Admins manage profiles"
  on public.profiles for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- Block suspended accounts from submitting new suggestions via RLS.
drop policy if exists "Users submit suggestions as themselves" on public.suggestions;
create policy "Users submit suggestions as themselves"
  on public.suggestions for insert
  to authenticated
  with check (
    (select auth.uid()) = submitted_by
    and (select public.is_active_user())
  );

-- Allow admins to read saved_spots for aggregate favorites analytics.
drop policy if exists "Admins read all saved spots" on public.saved_spots;
create policy "Admins read all saved spots"
  on public.saved_spots for select
  to authenticated
  using ((select public.is_admin()));

-- Allow admins to insert audit log records directly (and keep select policy).
drop policy if exists "Admins insert audit log" on public.audit_log;
create policy "Admins insert audit log"
  on public.audit_log for insert
  to authenticated
  with check (
    (select public.is_admin())
    and (select auth.uid()) = actor_id
  );

create index if not exists audit_log_created_at_idx
  on public.audit_log (created_at desc);

create index if not exists audit_log_entity_idx
  on public.audit_log (entity, created_at desc);

create index if not exists suggestions_submitted_by_idx
  on public.suggestions (submitted_by, created_at desc);

create index if not exists cafe_photos_cafe_id_idx
  on public.cafe_photos (cafe_id, sort_order);

create index if not exists saved_spots_spot_key_idx
  on public.saved_spots (spot_key);

create index if not exists saved_spots_saved_at_idx
  on public.saved_spots (saved_at desc);

-- Remove leftover unrestricted 0001 Storage upload policy that bypassed folder scoping
-- and enforce active (non-suspended) user status on contributor uploads & writes.
drop policy if exists "Authed users upload cafe photos" on storage.objects;
drop policy if exists "Signed-in users upload cafe photos" on storage.objects;
create policy "Signed-in users upload cafe photos"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'cafe-photos'
    and (select auth.uid())::text = (storage.foldername(name))[1]
    and (select public.is_active_user())
  );

drop policy if exists "Contributors submit pending spot photos" on public.spot_photos;
create policy "Contributors submit pending spot photos"
  on public.spot_photos for insert
  to authenticated
  with check (
    (select auth.uid()) = uploaded_by
    and status = 'pending'
    and (select public.is_active_user())
  );

drop policy if exists "Users insert their own reviews" on public.reviews;
create policy "Users insert their own reviews"
  on public.reviews for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and (select public.is_active_user())
  );

drop policy if exists "Users update their own reviews" on public.reviews;
create policy "Users update their own reviews"
  on public.reviews for update
  to authenticated
  using (
    (select auth.uid()) = user_id
    and (select public.is_active_user())
  )
  with check (
    (select auth.uid()) = user_id
    and (select public.is_active_user())
  );

drop policy if exists "Users manage their own saved spots" on public.saved_spots;
create policy "Users manage their own saved spots"
  on public.saved_spots for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (select public.is_active_user())
  );

drop policy if exists "Users manage their own lists" on public.lists;
create policy "Users manage their own lists"
  on public.lists for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (select public.is_active_user())
  );

-- Allow admins to manage cafe photos inside Supabase Storage.
drop policy if exists "Admins manage cafe photo objects" on storage.objects;
create policy "Admins manage cafe photo objects"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'cafe-photos' and (select public.is_admin()))
  with check (bucket_id = 'cafe-photos' and (select public.is_admin()));

-- ---------------------------------------------------------------------------
-- 2. Platform analytics events (cafe views, searched locations, directions)
-- ---------------------------------------------------------------------------

create table if not exists public.analytics_events (
  id bigint generated always as identity primary key,
  event_type text not null
    check (event_type in ('cafe_view', 'location_search', 'directions_request', 'page_view')),
  cafe_id uuid references public.cafes (id) on delete set null,
  spot_key text,
  cafe_name text,
  search_query text,
  location_label text,
  lat double precision check (lat is null or lat between -90 and 90),
  lng double precision check (lng is null or lng between -180 and 180),
  user_id uuid references public.profiles (id) on delete set null,
  session_hash text,
  created_at timestamptz not null default now()
);

create index if not exists analytics_events_type_created_idx
  on public.analytics_events (event_type, created_at desc);

create index if not exists analytics_events_created_idx
  on public.analytics_events (created_at desc);

create index if not exists analytics_events_cafe_idx
  on public.analytics_events (cafe_id, created_at desc)
  where cafe_id is not null;

create index if not exists analytics_events_spot_idx
  on public.analytics_events (spot_key, created_at desc)
  where spot_key is not null;

alter table public.analytics_events enable row level security;

drop policy if exists "Admins read analytics events" on public.analytics_events;
create policy "Admins read analytics events"
  on public.analytics_events for select
  to authenticated
  using ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- 3. Structured user reports (incorrect cafe info, closures, duplicates)
-- ---------------------------------------------------------------------------

create table if not exists public.cafe_reports (
  id uuid primary key default gen_random_uuid(),
  cafe_id uuid references public.cafes (id) on delete set null,
  spot_key text,
  cafe_name text not null,
  category text not null
    check (category in ('incorrect_hours', 'wrong_location', 'wrong_specs', 'permanently_closed', 'duplicate', 'other')),
  description text not null,
  status text not null default 'open'
    check (status in ('open', 'investigating', 'resolved', 'dismissed')),
  reported_by uuid references public.profiles (id) on delete set null,
  resolved_by uuid references public.profiles (id) on delete set null,
  resolution_note text,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists cafe_reports_status_created_idx
  on public.cafe_reports (status, created_at desc);

create index if not exists cafe_reports_cafe_id_idx
  on public.cafe_reports (cafe_id)
  where cafe_id is not null;

create index if not exists cafe_reports_reported_by_idx
  on public.cafe_reports (reported_by, created_at desc)
  where reported_by is not null;

drop trigger if exists cafe_reports_updated_at on public.cafe_reports;
create trigger cafe_reports_updated_at
before update on public.cafe_reports
for each row execute function public.set_updated_at();

alter table public.cafe_reports enable row level security;

drop policy if exists "Active users submit cafe reports" on public.cafe_reports;
create policy "Active users submit cafe reports"
  on public.cafe_reports for insert
  to authenticated
  with check (
    (select auth.uid()) = reported_by
    and (select public.is_active_user())
  );

drop policy if exists "Users read own reports and admins read all" on public.cafe_reports;
create policy "Users read own reports and admins read all"
  on public.cafe_reports for select
  to authenticated
  using ((select auth.uid()) = reported_by or (select public.is_admin()));

drop policy if exists "Admins manage cafe reports" on public.cafe_reports;
create policy "Admins manage cafe reports"
  on public.cafe_reports for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Admins delete cafe reports" on public.cafe_reports;
create policy "Admins delete cafe reports"
  on public.cafe_reports for delete
  to authenticated
  using ((select public.is_admin()));

-- Refresh PostgREST schema cache.
notify pgrst, 'reload schema';
