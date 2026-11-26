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
