-- KapeWhere repair for a Supabase project that still has the old
-- Coffee Scout prototype schema.
--
-- Run this once in the Supabase SQL editor. It drops ONLY the old prototype's
-- public tables/views/functions, then installs KapeWhere's schema and sample
-- data in one transaction.
--
-- The guard at the top aborts if the old prototype is not present, so this
-- file is safe to keep around: it will not wipe a working KapeWhere database.

begin;

-- ---------------------------------------------------------------------------
-- 1. Remove the old prototype schema
-- ---------------------------------------------------------------------------

-- ONE-TIME FIX for a Supabase project that still contains the older
-- Coffee Scout prototype schema.
--
-- This removes every non-extension table, view, and function in `public`,
-- plus custom triggers on auth.users and storage policies for the
-- `cafe-photos` bucket. It does NOT touch extensions, the auth schema, the
-- storage bucket itself, or the `public` schema's grants.
--
-- Guard: it aborts unless the old `submissions` and `cafe_edits` tables are
-- present, so it cannot accidentally wipe a database that already runs
-- KapeWhere.
--
-- Run it together with 0001_init.sql, 0002_cafe_search_grants.sql, and seed.sql.
-- The generated one-paste version is `supabase/repair-existing-project.sql`
-- (run `npm run repair:sql` to rebuild it).

do $$
begin
  if not exists (
    select 1
    from information_schema.tables
    where table_schema = 'public' and table_name = 'submissions'
  ) or not exists (
    select 1
    from information_schema.tables
    where table_schema = 'public' and table_name = 'cafe_edits'
  ) then
    raise exception
      'Old Coffee Scout prototype not found; aborting without changes.';
  end if;
end $$;

-- Drop custom triggers on auth.users before their functions disappear.
-- Supabase Auth does not use user-defined triggers on this table, so this is
-- limited to non-internal triggers created by the old prototype.
do $$
declare
  trg record;
begin
  for trg in
    select t.tgname
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'auth'
      and c.relname = 'users'
      and not t.tgisinternal
  loop
    execute format('drop trigger if exists %I on auth.users', trg.tgname);
  end loop;
end $$;

-- Drop old storage policies that refer to the cafe-photos bucket.
do $$
declare
  pol record;
begin
  for pol in
    select p.polname
    from pg_policy p
    join pg_class c on c.oid = p.polrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'storage'
      and c.relname = 'objects'
      and (
        coalesce(pg_get_expr(p.polqual, p.polrelid), '') like '%cafe-photos%'
        or coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '') like '%cafe-photos%'
      )
  loop
    execute format('drop policy if exists %I on storage.objects', pol.polname);
  end loop;
end $$;

drop policy if exists "Cafe photos are publicly readable" on storage.objects;
drop policy if exists "Authed users upload cafe photos" on storage.objects;

-- Drop every non-extension table/view in the public schema.
do $$
declare
  obj record;
begin
  for obj in
    select c.relname, c.relkind
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p', 'v', 'm', 'f')
      and not exists (
        select 1
        from pg_depend d
        where d.classid = 'pg_class'::regclass
          and d.objid = c.oid
          and d.deptype = 'e'
      )
    order by case c.relkind
      when 'v' then 0
      when 'm' then 1
      else 2
    end
  loop
    execute format(
      'drop %s if exists public.%I cascade',
      case obj.relkind
        when 'v' then 'view'
        when 'm' then 'materialized view'
        when 'f' then 'foreign table'
        else 'table'
      end,
      obj.relname
    );
  end loop;
end $$;

-- Drop every non-extension function/procedure in the public schema.
do $$
declare
  fn record;
begin
  for fn in
    select p.oid::regprocedure as signature
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prokind in ('f', 'p', 'w')
      and not exists (
        select 1
        from pg_depend d
        where d.classid = 'pg_proc'::regclass
          and d.objid = p.oid
          and d.deptype = 'e'
      )
  loop
    execute format('drop routine if exists %s cascade', fn.signature);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Install the KapeWhere schema
-- ---------------------------------------------------------------------------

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

-- ---------------------------------------------------------------------------
-- 3. Sample data
-- ---------------------------------------------------------------------------

-- Generated by scripts/generate-seed-sql.mjs. Do not edit by hand.
-- Run this after supabase/migrations/0001_init.sql.
-- These are fictional sample cafes for the Quezon City walking skeleton.

insert into public.cafes (
  slug, name, description, address_line, barangay, city, lat, lng,
  price_band, cheapest_drink, avg_drink, opens_at, closes_at,
  is_24h, closed_days, status, last_verified_at, confirmations
)
values
  ('kape-kalye', 'Kape Kalye', 'Neighborhood coffee shop with big wooden tables, cheap barako, and a relaxed student crowd.', '123 Maginhawa St., Sikatuna Village', 'Maginhawa', 'Quezon City', 14.63758, 121.07123, 1, 75, 110, '07:00', '23:00', false, '{}'::text[], 'published', '2026-11-21T10:00:00+08:00', 6),
  ('study-nook-katipunan', 'The Study Nook', 'Quiet, airconditioned work cafe with long desks, fast fiber, and outlets at nearly every seat.', '88 Katipunan Ave., Loyola Heights', 'Katipunan', 'Quezon City', 14.63982, 121.07442, 2, 120, 165, '08:00', '23:00', false, '{}'::text[], 'published', '2026-11-23T10:00:00+08:00', 12),
  ('brew-and-bloom', 'Brew & Bloom', 'Plant-filled cafe for catch-ups and dessert dates. Laptop-friendly on weekdays, but tables turn over on weekends.', '45 Esteban Abada St., Loyola Heights', 'Loyola Heights', 'Quezon City', 14.63565, 121.07618, 2, 110, 150, '09:00', '22:00', false, '{}'::text[], 'published', '2026-11-18T10:00:00+08:00', 4),
  ('tisa-coffee', 'Tisa Coffee', 'Open-air neighborhood kapehan with very cheap brews. Good for a quick catch-up, not for laptop work.', '12 Sikatuna Ext., Teacher''s Village', 'Teacher''s Village', 'Quezon City', 14.64095, 121.07752, 1, 65, 95, '06:30', '21:00', false, '{}'::text[], 'published', '2026-11-15T10:00:00+08:00', 3),
  ('third-wave-katipunan', 'Third Wave Katipunan', 'Specialty coffee and big group tables. Gets busy after 7 PM, but there is usually space upstairs.', '210 Katipunan Ave., Loyola Heights', 'Katipunan', 'Quezon City', 14.64218, 121.07282, 3, 140, 190, '08:00', '00:00', false, '{}'::text[], 'published', '2026-11-22T10:00:00+08:00', 8),
  ('kapehan-sa-likod', 'Kapehan sa Likod', 'Old-school kapehan with no wifi and no outlets. Come for the ₱60 barako and the neighborhood chatter.', '7 P. Tuazon Blvd., Cubao', 'Cubao', 'Quezon City', 14.63205, 121.07385, 1, 60, 85, '05:00', '20:00', false, '{}'::text[], 'published', '2026-11-12T10:00:00+08:00', 2),
  ('desk-and-drip', 'Desk & Drip', 'Remote-work cafe with 120 Mbps fiber, ergonomic chairs, and a strict quiet zone after 9 AM.', '18 Aurora Blvd., Cubao', 'Cubao', 'Quezon City', 14.61972, 121.05312, 2, 130, 175, '07:00', '23:00', false, '{}'::text[], 'published', '2026-11-20T10:00:00+08:00', 9),
  ('cafe-tala', 'Cafe Tala', 'Moody date-night cafe with rose lattes and cheesecake. Limited outlets and a 2-hour table limit.', '76 Rosa Alvero St., Loyola Heights', 'Loyola Heights', 'Quezon City', 14.63882, 121.07884, 3, 160, 210, '10:00', '23:30', false, array['Mon']::text[], 'published', '2026-11-17T10:00:00+08:00', 5),
  ('muni-coffee', 'Muni Coffee', 'Small, calm cafe with a reading nook. Wifi is enough for email and light browsing, not big uploads.', '9 N. Domingo St., New Manila', 'New Manila', 'Quezon City', 14.62548, 121.06152, 2, 100, 140, '08:00', '22:00', false, '{}'::text[], 'published', '2026-11-19T10:00:00+08:00', 4),
  ('7am-club', '7AM Club', 'Early-morning cafe for breakfast and focused work before class. Outlets are along the wall seats only.', '22 Matalino St., Diliman', 'Diliman', 'Quezon City', 14.64602, 121.06798, 2, 120, 160, '06:00', '18:00', false, '{}'::text[], 'published', '2026-11-16T10:00:00+08:00', 3),
  ('kubli-cafe', 'Kubli Cafe', 'Hidden second-floor cafe for group hangouts. Opens late, stays late, and has plenty of big tables.', '33 Sct. Tobias St., Tomas Morato', 'Tomas Morato', 'Quezon City', 14.63382, 121.03618, 3, 150, 200, '11:00', '01:00', false, '{}'::text[], 'published', '2026-11-14T10:00:00+08:00', 4),
  ('wifi-and-waffles', 'Wifi & Waffles', 'Student favorite with 80 Mbps wifi, waffles, and a mix of solo seats and group tables.', '51 Kamias Rd., Kamias', 'Kamias', 'Quezon City', 14.63302, 121.05698, 2, 115, 155, '08:00', '22:00', false, '{}'::text[], 'published', '2026-11-22T10:00:00+08:00', 7)
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  address_line = excluded.address_line,
  barangay = excluded.barangay,
  city = excluded.city,
  lat = excluded.lat,
  lng = excluded.lng,
  price_band = excluded.price_band,
  cheapest_drink = excluded.cheapest_drink,
  avg_drink = excluded.avg_drink,
  opens_at = excluded.opens_at,
  closes_at = excluded.closes_at,
  is_24h = excluded.is_24h,
  closed_days = excluded.closed_days,
  status = excluded.status,
  last_verified_at = excluded.last_verified_at,
  confirmations = excluded.confirmations;

insert into public.cafe_attributes (
  cafe_id, key, value, confidence, source, last_verified_at
)
select c.id, v.key, v.value, 0.5, 'import', v.last_verified_at::timestamptz
from (
  values
    ('kape-kalye', 'wifi_mbps', '35'::jsonb, '2026-11-21T10:00:00+08:00'),
    ('kape-kalye', 'outlet_coverage', '"some"'::jsonb, '2026-11-21T10:00:00+08:00'),
    ('kape-kalye', 'noise_level', '"moderate"'::jsonb, '2026-11-21T10:00:00+08:00'),
    ('kape-kalye', 'aircon', 'true'::jsonb, '2026-11-21T10:00:00+08:00'),
    ('kape-kalye', 'seats', '24'::jsonb, '2026-11-21T10:00:00+08:00'),
    ('kape-kalye', 'laptop_policy', '"welcome"'::jsonb, '2026-11-21T10:00:00+08:00'),
    ('kape-kalye', 'student_discount', 'true'::jsonb, '2026-11-21T10:00:00+08:00'),
    ('kape-kalye', 'gcash', 'true'::jsonb, '2026-11-21T10:00:00+08:00'),
    ('kape-kalye', 'tags', '["Student-friendly","Late night","Budget"]'::jsonb, '2026-11-21T10:00:00+08:00'),
    ('kape-kalye', 'menu_highlights', '[{"name":"Kapeng Barako","price":75},{"name":"Iced Latte","price":120},{"name":"Pandesal","price":45}]'::jsonb, '2026-11-21T10:00:00+08:00'),
    ('kape-kalye', 'commute_note', '"From UP Diliman Gate 2, ride a jeep to Maginhawa and walk about 4 minutes."'::jsonb, '2026-11-21T10:00:00+08:00'),
    ('kape-kalye', 'tone_from', '"#f3d9b1"'::jsonb, '2026-11-21T10:00:00+08:00'),
    ('kape-kalye', 'tone_to', '"#d99a5b"'::jsonb, '2026-11-21T10:00:00+08:00'),
    ('study-nook-katipunan', 'wifi_mbps', '95'::jsonb, '2026-11-23T10:00:00+08:00'),
    ('study-nook-katipunan', 'outlet_coverage', '"most"'::jsonb, '2026-11-23T10:00:00+08:00'),
    ('study-nook-katipunan', 'noise_level', '"quiet"'::jsonb, '2026-11-23T10:00:00+08:00'),
    ('study-nook-katipunan', 'aircon', 'true'::jsonb, '2026-11-23T10:00:00+08:00'),
    ('study-nook-katipunan', 'seats', '32'::jsonb, '2026-11-23T10:00:00+08:00'),
    ('study-nook-katipunan', 'laptop_policy', '"welcome"'::jsonb, '2026-11-23T10:00:00+08:00'),
    ('study-nook-katipunan', 'min_spend', '150'::jsonb, '2026-11-23T10:00:00+08:00'),
    ('study-nook-katipunan', 'student_discount', 'false'::jsonb, '2026-11-23T10:00:00+08:00'),
    ('study-nook-katipunan', 'gcash', 'true'::jsonb, '2026-11-23T10:00:00+08:00'),
    ('study-nook-katipunan', 'tags', '["Quiet","Fast wifi","Long stays"]'::jsonb, '2026-11-23T10:00:00+08:00'),
    ('study-nook-katipunan', 'menu_highlights', '[{"name":"Flat White","price":150},{"name":"Cold Brew","price":165},{"name":"Croissant","price":110}]'::jsonb, '2026-11-23T10:00:00+08:00'),
    ('study-nook-katipunan', 'commute_note', '"Two-minute walk from LRT-2 Katipunan, beside the jeepney terminal."'::jsonb, '2026-11-23T10:00:00+08:00'),
    ('study-nook-katipunan', 'tone_from', '"#d9c7a3"'::jsonb, '2026-11-23T10:00:00+08:00'),
    ('study-nook-katipunan', 'tone_to', '"#8b6b4a"'::jsonb, '2026-11-23T10:00:00+08:00'),
    ('brew-and-bloom', 'wifi_mbps', '55'::jsonb, '2026-11-18T10:00:00+08:00'),
    ('brew-and-bloom', 'outlet_coverage', '"some"'::jsonb, '2026-11-18T10:00:00+08:00'),
    ('brew-and-bloom', 'noise_level', '"moderate"'::jsonb, '2026-11-18T10:00:00+08:00'),
    ('brew-and-bloom', 'aircon', 'true'::jsonb, '2026-11-18T10:00:00+08:00'),
    ('brew-and-bloom', 'seats', '20'::jsonb, '2026-11-18T10:00:00+08:00'),
    ('brew-and-bloom', 'laptop_policy', '"limited"'::jsonb, '2026-11-18T10:00:00+08:00'),
    ('brew-and-bloom', 'time_limit_mins', '180'::jsonb, '2026-11-18T10:00:00+08:00'),
    ('brew-and-bloom', 'student_discount', 'true'::jsonb, '2026-11-18T10:00:00+08:00'),
    ('brew-and-bloom', 'gcash', 'true'::jsonb, '2026-11-18T10:00:00+08:00'),
    ('brew-and-bloom', 'tags', '["Desserts","Cafe crawl","Plants"]'::jsonb, '2026-11-18T10:00:00+08:00'),
    ('brew-and-bloom', 'menu_highlights', '[{"name":"Iced Matcha","price":160},{"name":"Strawberry Latte","price":150},{"name":"Cheesecake","price":140}]'::jsonb, '2026-11-18T10:00:00+08:00'),
    ('brew-and-bloom', 'commute_note', '"Along Esteban Abada; ride a jeep from Katipunan and walk 3 minutes."'::jsonb, '2026-11-18T10:00:00+08:00'),
    ('brew-and-bloom', 'tone_from', '"#e7c6c0"'::jsonb, '2026-11-18T10:00:00+08:00'),
    ('brew-and-bloom', 'tone_to', '"#a86b63"'::jsonb, '2026-11-18T10:00:00+08:00'),
    ('tisa-coffee', 'wifi_mbps', '18'::jsonb, '2026-11-15T10:00:00+08:00'),
    ('tisa-coffee', 'outlet_coverage', '"none"'::jsonb, '2026-11-15T10:00:00+08:00'),
    ('tisa-coffee', 'noise_level', '"lively"'::jsonb, '2026-11-15T10:00:00+08:00'),
    ('tisa-coffee', 'aircon', 'false'::jsonb, '2026-11-15T10:00:00+08:00'),
    ('tisa-coffee', 'seats', '16'::jsonb, '2026-11-15T10:00:00+08:00'),
    ('tisa-coffee', 'laptop_policy', '"discouraged"'::jsonb, '2026-11-15T10:00:00+08:00'),
    ('tisa-coffee', 'student_discount', 'true'::jsonb, '2026-11-15T10:00:00+08:00'),
    ('tisa-coffee', 'gcash', 'false'::jsonb, '2026-11-15T10:00:00+08:00'),
    ('tisa-coffee', 'tags', '["Budget","Al fresco","Open early"]'::jsonb, '2026-11-15T10:00:00+08:00'),
    ('tisa-coffee', 'menu_highlights', '[{"name":"Tisa Brew","price":65},{"name":"Kape Latte","price":95},{"name":"Ensaymada","price":55}]'::jsonb, '2026-11-15T10:00:00+08:00'),
    ('tisa-coffee', 'commute_note', '"From Maginhawa, walk along Sikatuna Ext. for about 6 minutes."'::jsonb, '2026-11-15T10:00:00+08:00'),
    ('tisa-coffee', 'tone_from', '"#f2e0c2"'::jsonb, '2026-11-15T10:00:00+08:00'),
    ('tisa-coffee', 'tone_to', '"#c4a06a"'::jsonb, '2026-11-15T10:00:00+08:00'),
    ('third-wave-katipunan', 'wifi_mbps', '70'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('third-wave-katipunan', 'outlet_coverage', '"most"'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('third-wave-katipunan', 'noise_level', '"moderate"'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('third-wave-katipunan', 'aircon', 'true'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('third-wave-katipunan', 'seats', '40'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('third-wave-katipunan', 'laptop_policy', '"welcome"'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('third-wave-katipunan', 'min_spend', '200'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('third-wave-katipunan', 'student_discount', 'false'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('third-wave-katipunan', 'gcash', 'true'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('third-wave-katipunan', 'tags', '["Late night","Big tables","Groups"]'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('third-wave-katipunan', 'menu_highlights', '[{"name":"Single Origin V60","price":180},{"name":"Iced Latte","price":190},{"name":"Grilled Cheese","price":220}]'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('third-wave-katipunan', 'commute_note', '"Northbound side of Katipunan; 5-minute walk from the LRT station."'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('third-wave-katipunan', 'tone_from', '"#cbd5c0"'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('third-wave-katipunan', 'tone_to', '"#6f8064"'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('kapehan-sa-likod', 'outlet_coverage', '"none"'::jsonb, '2026-11-12T10:00:00+08:00'),
    ('kapehan-sa-likod', 'noise_level', '"lively"'::jsonb, '2026-11-12T10:00:00+08:00'),
    ('kapehan-sa-likod', 'aircon', 'false'::jsonb, '2026-11-12T10:00:00+08:00'),
    ('kapehan-sa-likod', 'seats', '12'::jsonb, '2026-11-12T10:00:00+08:00'),
    ('kapehan-sa-likod', 'laptop_policy', '"discouraged"'::jsonb, '2026-11-12T10:00:00+08:00'),
    ('kapehan-sa-likod', 'student_discount', 'true'::jsonb, '2026-11-12T10:00:00+08:00'),
    ('kapehan-sa-likod', 'gcash', 'false'::jsonb, '2026-11-12T10:00:00+08:00'),
    ('kapehan-sa-likod', 'tags', '["Budget","No wifi","Open early"]'::jsonb, '2026-11-12T10:00:00+08:00'),
    ('kapehan-sa-likod', 'menu_highlights', '[{"name":"Kapeng Barako","price":60},{"name":"3-in-1","price":35},{"name":"Pandesal","price":20}]'::jsonb, '2026-11-12T10:00:00+08:00'),
    ('kapehan-sa-likod', 'commute_note', '"Ten-minute walk from Cubao MRT; look for the blue tarpaulin."'::jsonb, '2026-11-12T10:00:00+08:00'),
    ('kapehan-sa-likod', 'tone_from', '"#ead7b7"'::jsonb, '2026-11-12T10:00:00+08:00'),
    ('kapehan-sa-likod', 'tone_to', '"#b98a55"'::jsonb, '2026-11-12T10:00:00+08:00'),
    ('desk-and-drip', 'wifi_mbps', '120'::jsonb, '2026-11-20T10:00:00+08:00'),
    ('desk-and-drip', 'outlet_coverage', '"most"'::jsonb, '2026-11-20T10:00:00+08:00'),
    ('desk-and-drip', 'noise_level', '"quiet"'::jsonb, '2026-11-20T10:00:00+08:00'),
    ('desk-and-drip', 'aircon', 'true'::jsonb, '2026-11-20T10:00:00+08:00'),
    ('desk-and-drip', 'seats', '28'::jsonb, '2026-11-20T10:00:00+08:00'),
    ('desk-and-drip', 'laptop_policy', '"welcome"'::jsonb, '2026-11-20T10:00:00+08:00'),
    ('desk-and-drip', 'min_spend', '250'::jsonb, '2026-11-20T10:00:00+08:00'),
    ('desk-and-drip', 'student_discount', 'false'::jsonb, '2026-11-20T10:00:00+08:00'),
    ('desk-and-drip', 'gcash', 'true'::jsonb, '2026-11-20T10:00:00+08:00'),
    ('desk-and-drip', 'tags', '["Remote work","Fast wifi","Quiet"]'::jsonb, '2026-11-20T10:00:00+08:00'),
    ('desk-and-drip', 'menu_highlights', '[{"name":"Americano","price":130},{"name":"Oat Latte","price":175},{"name":"Bagel","price":160}]'::jsonb, '2026-11-20T10:00:00+08:00'),
    ('desk-and-drip', 'commute_note', '"Along Aurora Blvd.; 8-minute walk from Cubao MRT, near Gateway."'::jsonb, '2026-11-20T10:00:00+08:00'),
    ('desk-and-drip', 'tone_from', '"#c7d2d8"'::jsonb, '2026-11-20T10:00:00+08:00'),
    ('desk-and-drip', 'tone_to', '"#657b87"'::jsonb, '2026-11-20T10:00:00+08:00'),
    ('cafe-tala', 'wifi_mbps', '45'::jsonb, '2026-11-17T10:00:00+08:00'),
    ('cafe-tala', 'outlet_coverage', '"some"'::jsonb, '2026-11-17T10:00:00+08:00'),
    ('cafe-tala', 'noise_level', '"lively"'::jsonb, '2026-11-17T10:00:00+08:00'),
    ('cafe-tala', 'aircon', 'true'::jsonb, '2026-11-17T10:00:00+08:00'),
    ('cafe-tala', 'seats', '36'::jsonb, '2026-11-17T10:00:00+08:00'),
    ('cafe-tala', 'laptop_policy', '"limited"'::jsonb, '2026-11-17T10:00:00+08:00'),
    ('cafe-tala', 'time_limit_mins', '120'::jsonb, '2026-11-17T10:00:00+08:00'),
    ('cafe-tala', 'min_spend', '300'::jsonb, '2026-11-17T10:00:00+08:00'),
    ('cafe-tala', 'student_discount', 'false'::jsonb, '2026-11-17T10:00:00+08:00'),
    ('cafe-tala', 'gcash', 'true'::jsonb, '2026-11-17T10:00:00+08:00'),
    ('cafe-tala', 'tags', '["Date spot","Late night","Ambiance"]'::jsonb, '2026-11-17T10:00:00+08:00'),
    ('cafe-tala', 'menu_highlights', '[{"name":"Rose Latte","price":210},{"name":"Basque Cheesecake","price":180},{"name":"Iced Americano","price":160}]'::jsonb, '2026-11-17T10:00:00+08:00'),
    ('cafe-tala', 'commute_note', '"Near Ateneo Gate 3; 4-minute walk from the jeepney stop."'::jsonb, '2026-11-17T10:00:00+08:00'),
    ('cafe-tala', 'tone_from', '"#d8c3d0"'::jsonb, '2026-11-17T10:00:00+08:00'),
    ('cafe-tala', 'tone_to', '"#8b6178"'::jsonb, '2026-11-17T10:00:00+08:00'),
    ('muni-coffee', 'wifi_mbps', '30'::jsonb, '2026-11-19T10:00:00+08:00'),
    ('muni-coffee', 'outlet_coverage', '"some"'::jsonb, '2026-11-19T10:00:00+08:00'),
    ('muni-coffee', 'noise_level', '"quiet"'::jsonb, '2026-11-19T10:00:00+08:00'),
    ('muni-coffee', 'aircon', 'true'::jsonb, '2026-11-19T10:00:00+08:00'),
    ('muni-coffee', 'seats', '18'::jsonb, '2026-11-19T10:00:00+08:00'),
    ('muni-coffee', 'laptop_policy', '"welcome"'::jsonb, '2026-11-19T10:00:00+08:00'),
    ('muni-coffee', 'student_discount', 'true'::jsonb, '2026-11-19T10:00:00+08:00'),
    ('muni-coffee', 'gcash', 'true'::jsonb, '2026-11-19T10:00:00+08:00'),
    ('muni-coffee', 'tags', '["Quiet","Student-friendly","Solo"]'::jsonb, '2026-11-19T10:00:00+08:00'),
    ('muni-coffee', 'menu_highlights', '[{"name":"Brewed Coffee","price":100},{"name":"Spanish Latte","price":140},{"name":"Banana Bread","price":90}]'::jsonb, '2026-11-19T10:00:00+08:00'),
    ('muni-coffee', 'commute_note', '"Along N. Domingo; jeep from Cubao or Gilmore, then a 3-minute walk."'::jsonb, '2026-11-19T10:00:00+08:00'),
    ('muni-coffee', 'tone_from', '"#d8d1bd"'::jsonb, '2026-11-19T10:00:00+08:00'),
    ('muni-coffee', 'tone_to', '"#8a8266"'::jsonb, '2026-11-19T10:00:00+08:00'),
    ('7am-club', 'wifi_mbps', '40'::jsonb, '2026-11-16T10:00:00+08:00'),
    ('7am-club', 'outlet_coverage', '"some"'::jsonb, '2026-11-16T10:00:00+08:00'),
    ('7am-club', 'noise_level', '"moderate"'::jsonb, '2026-11-16T10:00:00+08:00'),
    ('7am-club', 'aircon', 'true'::jsonb, '2026-11-16T10:00:00+08:00'),
    ('7am-club', 'seats', '22'::jsonb, '2026-11-16T10:00:00+08:00'),
    ('7am-club', 'laptop_policy', '"limited"'::jsonb, '2026-11-16T10:00:00+08:00'),
    ('7am-club', 'time_limit_mins', '150'::jsonb, '2026-11-16T10:00:00+08:00'),
    ('7am-club', 'min_spend', '100'::jsonb, '2026-11-16T10:00:00+08:00'),
    ('7am-club', 'student_discount', 'true'::jsonb, '2026-11-16T10:00:00+08:00'),
    ('7am-club', 'gcash', 'true'::jsonb, '2026-11-16T10:00:00+08:00'),
    ('7am-club', 'tags', '["Open early","Breakfast","Student-friendly"]'::jsonb, '2026-11-16T10:00:00+08:00'),
    ('7am-club', 'menu_highlights', '[{"name":"Breakfast Latte","price":120},{"name":"Longganisa Bowl","price":180},{"name":"Drip Coffee","price":110}]'::jsonb, '2026-11-16T10:00:00+08:00'),
    ('7am-club', 'commute_note', '"From QC Hall, ride a jeep to Matalino St. and walk 2 minutes."'::jsonb, '2026-11-16T10:00:00+08:00'),
    ('7am-club', 'tone_from', '"#f0d8a8"'::jsonb, '2026-11-16T10:00:00+08:00'),
    ('7am-club', 'tone_to', '"#c89b55"'::jsonb, '2026-11-16T10:00:00+08:00'),
    ('kubli-cafe', 'wifi_mbps', '60'::jsonb, '2026-11-14T10:00:00+08:00'),
    ('kubli-cafe', 'outlet_coverage', '"most"'::jsonb, '2026-11-14T10:00:00+08:00'),
    ('kubli-cafe', 'noise_level', '"lively"'::jsonb, '2026-11-14T10:00:00+08:00'),
    ('kubli-cafe', 'aircon', 'true'::jsonb, '2026-11-14T10:00:00+08:00'),
    ('kubli-cafe', 'seats', '30'::jsonb, '2026-11-14T10:00:00+08:00'),
    ('kubli-cafe', 'laptop_policy', '"welcome"'::jsonb, '2026-11-14T10:00:00+08:00'),
    ('kubli-cafe', 'min_spend', '200'::jsonb, '2026-11-14T10:00:00+08:00'),
    ('kubli-cafe', 'student_discount', 'false'::jsonb, '2026-11-14T10:00:00+08:00'),
    ('kubli-cafe', 'gcash', 'true'::jsonb, '2026-11-14T10:00:00+08:00'),
    ('kubli-cafe', 'tags', '["Late night","Groups","Hidden gem"]'::jsonb, '2026-11-14T10:00:00+08:00'),
    ('kubli-cafe', 'menu_highlights', '[{"name":"Iced Latte","price":200},{"name":"Truffle Pasta","price":280},{"name":"Craft Soda","price":150}]'::jsonb, '2026-11-14T10:00:00+08:00'),
    ('kubli-cafe', 'commute_note', '"Walk 5 minutes from Tomas Morato Ave.; ride a jeep from Kamuning."'::jsonb, '2026-11-14T10:00:00+08:00'),
    ('kubli-cafe', 'tone_from', '"#c2c8b8"'::jsonb, '2026-11-14T10:00:00+08:00'),
    ('kubli-cafe', 'tone_to', '"#5e6a55"'::jsonb, '2026-11-14T10:00:00+08:00'),
    ('wifi-and-waffles', 'wifi_mbps', '80'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('wifi-and-waffles', 'outlet_coverage', '"most"'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('wifi-and-waffles', 'noise_level', '"moderate"'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('wifi-and-waffles', 'aircon', 'true'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('wifi-and-waffles', 'seats', '26'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('wifi-and-waffles', 'laptop_policy', '"welcome"'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('wifi-and-waffles', 'min_spend', '150'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('wifi-and-waffles', 'student_discount', 'true'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('wifi-and-waffles', 'gcash', 'true'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('wifi-and-waffles', 'tags', '["Fast wifi","Student-friendly","Waffles"]'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('wifi-and-waffles', 'menu_highlights', '[{"name":"Kape Americano","price":115},{"name":"Waffle Stack","price":220},{"name":"Iced Latte","price":155}]'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('wifi-and-waffles', 'commute_note', '"Along Kamias Rd.; 6-minute walk from Kamuning MRT."'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('wifi-and-waffles', 'tone_from', '"#ead3b3"'::jsonb, '2026-11-22T10:00:00+08:00'),
    ('wifi-and-waffles', 'tone_to', '"#b87f47"'::jsonb, '2026-11-22T10:00:00+08:00')
) as v(slug, key, value, last_verified_at)
join public.cafes c on c.slug = v.slug
on conflict (cafe_id, key) do update set
  value = excluded.value,
  confidence = excluded.confidence,
  source = excluded.source,
  last_verified_at = excluded.last_verified_at;

commit;

-- Refresh PostgREST's schema cache after the transaction commits.
notify pgrst, 'reload schema';
