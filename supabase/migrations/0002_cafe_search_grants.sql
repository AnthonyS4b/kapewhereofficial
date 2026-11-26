-- Supabase's default privileges cover tables, but views need an explicit grant
-- before PostgREST exposes them to the anon/authenticated roles.
grant select on public.cafe_search to anon, authenticated;

-- Ask PostgREST to pick up the new grant immediately.
notify pgrst, 'reload schema';
