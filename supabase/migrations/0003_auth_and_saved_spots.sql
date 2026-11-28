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
