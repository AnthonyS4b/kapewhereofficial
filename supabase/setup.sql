-- KapeWhere one-time setup for the Supabase SQL editor.
-- Contains the schema migrations and the 12 sample Quezon City cafes.
-- Run this once on a fresh Supabase project.

-- KapeWhere initial schema
-- Run this in the Supabase SQL editor or through the Supabase CLI.
--
-- Design notes:
--   * No cafe-owner accounts. Cafes are added and corrected through suggestions.
--   * Core cafe fields live on `cafes`; flexible work attributes live in
--     `cafe_attributes` as key/value rows with confidence and verification dates.
--   * `cafe_search` pivots the most-used attributes into columns for filtering.
--   * Reviews and suggestions are written by contributors; admins moderate.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Profiles (contributors and admins, never cafe owners)
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  avatar_url text,
  role text not null default 'contributor'
    check (role in ('contributor', 'admin')),
  trust_level integer not null default 0
    check (trust_level between 0 and 3),
  accepted_edits integer not null default 0,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      split_part(coalesce(new.email, 'contributor'), '@', 1)
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- ---------------------------------------------------------------------------
-- Cafes
-- ---------------------------------------------------------------------------

create table public.cafes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  address_line text not null,
  barangay text,
  city text not null,
  province text,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  price_band smallint not null default 2 check (price_band between 1 and 4),
  cheapest_drink numeric(8, 2),
  avg_drink numeric(8, 2),
  opens_at time,
  closes_at time,
  is_24h boolean not null default false,
  closed_days text[] not null default '{}',
  phone text,
  facebook_url text,
  instagram_url text,
  status text not null default 'draft'
    check (status in ('draft', 'published', 'temporarily_closed', 'closed', 'archived')),
  work_score numeric(3, 1) check (work_score between 0 and 5),
  last_verified_at timestamptz,
  verified_by uuid references public.profiles (id) on delete set null,
  confirmations integer not null default 0,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index cafes_geo_idx on public.cafes (lat, lng);
create index cafes_status_idx on public.cafes (status);
create index cafes_city_idx on public.cafes (city);

-- Flexible, verifiable attributes. `value` is JSONB so a boolean, number, or
-- string all fit the same table.
create table public.cafe_attributes (
  id uuid primary key default gen_random_uuid(),
  cafe_id uuid not null references public.cafes (id) on delete cascade,
  key text not null,
  value jsonb not null,
  confidence numeric(3, 2) not null default 0.50
    check (confidence between 0 and 1),
  source text not null default 'community'
    check (source in ('field', 'owner', 'community', 'import', 'partner')),
  last_verified_at timestamptz,
  verified_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (cafe_id, key)
);

create index cafe_attributes_key_idx on public.cafe_attributes (key);

create table public.cafe_photos (
  id uuid primary key default gen_random_uuid(),
  cafe_id uuid not null references public.cafes (id) on delete cascade,
  storage_path text not null,
  alt text,
  credit text,
  sort_order integer not null default 0,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Reviews
-- ---------------------------------------------------------------------------

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  cafe_id uuid not null references public.cafes (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  overall smallint not null check (overall between 1 and 5),
  work smallint check (work between 1 and 5),
  coffee smallint check (coffee between 1 and 5),
  vibe smallint check (vibe between 1 and 5),
  body text,
  visited_at date,
  status text not null default 'published'
    check (status in ('published', 'pending', 'hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index reviews_cafe_idx on public.reviews (cafe_id, created_at desc);
create unique index reviews_one_per_user_per_cafe
  on public.reviews (cafe_id, user_id);

create table public.review_tags (
  review_id uuid not null references public.reviews (id) on delete cascade,
  tag text not null,
  primary key (review_id, tag)
);

-- ---------------------------------------------------------------------------
-- Suggestions and moderation
-- ---------------------------------------------------------------------------

create table public.suggestions (
  id uuid primary key default gen_random_uuid(),
  type text not null
    check (type in ('new_cafe', 'edit', 'closed', 'duplicate')),
  cafe_id uuid references public.cafes (id) on delete set null,
  payload jsonb not null,
  evidence_urls text[] not null default '{}',
  note text,
  status text not null default 'pending'
    check (status in ('pending', 'needs_info', 'approved', 'rejected')),
  submitted_by uuid references public.profiles (id) on delete set null,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  admin_note text,
  created_at timestamptz not null default now()
);

create index suggestions_status_idx
  on public.suggestions (status, created_at);

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id uuid,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Lists
-- ---------------------------------------------------------------------------

create table public.lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  slug text not null unique,
  description text,
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.list_items (
  list_id uuid not null references public.lists (id) on delete cascade,
  cafe_id uuid not null references public.cafes (id) on delete cascade,
  position integer not null default 0,
  note text,
  primary key (list_id, cafe_id)
);

-- ---------------------------------------------------------------------------
-- Search view: pivots common attributes for filtering
-- ---------------------------------------------------------------------------

create or replace view public.cafe_search
with (security_invoker = true) as
select
  c.*,
  (
    select (a.value #>> '{}')::numeric
    from public.cafe_attributes a
    where a.cafe_id = c.id and a.key = 'wifi_mbps'
  ) as wifi_mbps,
  (
    select a.value #>> '{}'
    from public.cafe_attributes a
    where a.cafe_id = c.id and a.key = 'outlet_coverage'
  ) as outlet_coverage,
  (
    select a.value #>> '{}'
    from public.cafe_attributes a
    where a.cafe_id = c.id and a.key = 'noise_level'
  ) as noise_level,
  (
    select (a.value #>> '{}')::boolean
    from public.cafe_attributes a
    where a.cafe_id = c.id and a.key = 'aircon'
  ) as aircon,
  (
    select (a.value #>> '{}')::integer
    from public.cafe_attributes a
    where a.cafe_id = c.id and a.key = 'seats'
  ) as seats
from public.cafes c
where c.status = 'published';

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger cafes_updated_at
before update on public.cafes
for each row execute function public.set_updated_at();

create trigger cafe_attributes_updated_at
before update on public.cafe_attributes
for each row execute function public.set_updated_at();

create trigger reviews_updated_at
before update on public.reviews
for each row execute function public.set_updated_at();

create trigger lists_updated_at
before update on public.lists
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.cafes enable row level security;
alter table public.cafe_attributes enable row level security;
alter table public.cafe_photos enable row level security;
alter table public.reviews enable row level security;
alter table public.review_tags enable row level security;
alter table public.suggestions enable row level security;
alter table public.audit_log enable row level security;
alter table public.lists enable row level security;
alter table public.list_items enable row level security;

-- Profiles: public display names, no self-serve role changes yet.
create policy "Profiles are publicly readable"
  on public.profiles for select
  using (true);

-- Cafes: public read for published listings, admins manage everything.
create policy "Published cafes are publicly readable"
  on public.cafes for select
  using (status = 'published');

create policy "Admins manage cafes"
  on public.cafes for all
  using (public.is_admin())
  with check (public.is_admin());

-- Attributes/photos follow their cafe's visibility.
create policy "Attributes of published cafes are readable"
  on public.cafe_attributes for select
  using (
    exists (
      select 1 from public.cafes c
      where c.id = cafe_id and c.status = 'published'
    )
  );

create policy "Admins manage attributes"
  on public.cafe_attributes for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Photos of published cafes are readable"
  on public.cafe_photos for select
  using (
    exists (
      select 1 from public.cafes c
      where c.id = cafe_id and c.status = 'published'
    )
  );

create policy "Admins manage photos"
  on public.cafe_photos for all
  using (public.is_admin())
  with check (public.is_admin());

-- Reviews: anyone can read published reviews; signed-in users write their own.
create policy "Published reviews are readable"
  on public.reviews for select
  using (status = 'published');

create policy "Users insert their own reviews"
  on public.reviews for insert
  with check (auth.uid() = user_id and status = 'published');

create policy "Users update their own reviews"
  on public.reviews for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and status = 'published');

create policy "Users delete their own reviews"
  on public.reviews for delete
  using (auth.uid() = user_id);

create policy "Tags of published reviews are readable"
  on public.review_tags for select
  using (
    exists (
      select 1 from public.reviews r
      where r.id = review_id and r.status = 'published'
    )
  );

create policy "Users add tags to their own reviews"
  on public.review_tags for insert
  with check (
    exists (
      select 1 from public.reviews r
      where r.id = review_id and r.user_id = auth.uid()
    )
  );

-- Suggestions: anonymous submissions go through the server API. Signed-in
-- users can submit directly and read their own history.
create policy "Users submit suggestions as themselves"
  on public.suggestions for insert
  with check (auth.uid() = submitted_by);

create policy "Users read their own suggestions"
  on public.suggestions for select
  using (auth.uid() = submitted_by or public.is_admin());

create policy "Admins manage suggestions"
  on public.suggestions for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins read audit log"
  on public.audit_log for select
  using (public.is_admin());

-- Lists: public lists are readable by anyone; owners manage their own.
create policy "Public lists are readable"
  on public.lists for select
  using (is_public or auth.uid() = user_id);

create policy "Users manage their own lists"
  on public.lists for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Items of visible lists are readable"
  on public.list_items for select
  using (
    exists (
      select 1 from public.lists l
      where l.id = list_id and (l.is_public or l.user_id = auth.uid())
    )
  );

create policy "Users manage items in their own lists"
  on public.list_items for all
  using (
    exists (
      select 1 from public.lists l
      where l.id = list_id and l.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.lists l
      where l.id = list_id and l.user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- Storage (run once, or create the bucket in the Supabase dashboard)
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('cafe-photos', 'cafe-photos', true)
on conflict (id) do nothing;

create policy "Cafe photos are publicly readable"
  on storage.objects for select
  using (bucket_id = 'cafe-photos');

create policy "Authed users upload cafe photos"
  on storage.objects for insert
  with check (bucket_id = 'cafe-photos' and auth.role() = 'authenticated');

-- Supabase's default privileges cover tables, but views need an explicit grant
-- before PostgREST exposes them to the anon/authenticated roles.
grant select on public.cafe_search to anon, authenticated;

-- Ask PostgREST to pick up the new grant immediately.
notify pgrst, 'reload schema';

-- KapeWhere Google OAuth profiles + cloud saved_spots sync
-- Run in the Supabase SQL Editor (or regenerate setup.sql via `npm run setup:sql`).

-- ---------------------------------------------------------------------------
-- 1. Preserve Google avatar_url & display name on first OAuth signup
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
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
  on conflict (id) do nothing;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Cloud-synced bookmarks (supports both OSM spots and curated cafes)
-- ---------------------------------------------------------------------------

create table if not exists public.saved_spots (
  user_id uuid not null references public.profiles (id) on delete cascade,
  spot_key text not null,
  kind text not null check (kind in ('osm', 'curated')),
  slug text,
  name text not null,
  address text not null default '',
  city text not null default '',
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  opening_hours text,
  saved_at timestamptz not null default now(),
  primary key (user_id, spot_key)
);

create index if not exists saved_spots_user_idx
  on public.saved_spots (user_id, saved_at desc);

alter table public.saved_spots enable row level security;

drop policy if exists "Users manage their own saved spots" on public.saved_spots;
create policy "Users manage their own saved spots"
  on public.saved_spots for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Community photos for OSM-detected cafes & approved storage bucket setup
-- Run in Supabase SQL Editor (or regenerate setup.sql via `npm run setup:sql`).

-- ---------------------------------------------------------------------------
-- 1. Public Storage bucket for community cafe photos (5 MB max, web images)
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'cafe-photos',
  'cafe-photos',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view cafe photos" on storage.objects;
create policy "Public can view cafe photos"
  on storage.objects for select
  using (bucket_id = 'cafe-photos');

drop policy if exists "Signed-in users upload cafe photos" on storage.objects;
create policy "Signed-in users upload cafe photos"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'cafe-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- ---------------------------------------------------------------------------
-- 2. Spot photos table (supports OSM spots keyed by `osm:node/123` etc.)
-- ---------------------------------------------------------------------------

create table if not exists public.spot_photos (
  id uuid primary key default gen_random_uuid(),
  spot_key text not null,
  cafe_name text not null,
  storage_path text not null,
  caption text,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  uploaded_by uuid references public.profiles (id) on delete set null,
  suggestion_id uuid references public.suggestions (id) on delete set null,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists spot_photos_lookup_idx
  on public.spot_photos (spot_key, status, created_at desc);

alter table public.spot_photos enable row level security;

drop policy if exists "Public reads approved spot photos" on public.spot_photos;
create policy "Public reads approved spot photos"
  on public.spot_photos for select
  using (status = 'approved' or auth.uid() = uploaded_by);

drop policy if exists "Contributors submit pending spot photos" on public.spot_photos;
create policy "Contributors submit pending spot photos"
  on public.spot_photos for insert
  to authenticated
  with check (auth.uid() = uploaded_by and status = 'pending');

drop policy if exists "Admins manage spot photos" on public.spot_photos;
create policy "Admins manage spot photos"
  on public.spot_photos for all
  using (public.is_admin())
  with check (public.is_admin());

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

-- ---------------------------------------------------------------------------
-- Sample data
-- ---------------------------------------------------------------------------

-- Generated by scripts/generate-seed-sql.mjs. Do not edit by hand.
-- No local seed cafes are configured in src/data/cafes.ts.
-- Real cafes are added through moderation or a custom import.
