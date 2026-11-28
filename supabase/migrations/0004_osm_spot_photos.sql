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
