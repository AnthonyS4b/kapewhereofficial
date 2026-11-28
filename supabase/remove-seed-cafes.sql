-- Removes the 12 fictional Quezon City sample cafes from Supabase.
-- Safe to run multiple times; cascades to cafe_attributes and leaves real
-- cafes and submitted suggestions intact.
begin;

delete from public.cafes
where slug in (
  'kape-kalye',
  'study-nook-katipunan',
  'brew-and-bloom',
  'tisa-coffee',
  'third-wave-katipunan',
  'kapehan-sa-likod',
  'desk-and-drip',
  'cafe-tala',
  'muni-coffee',
  '7am-club',
  'kubli-cafe',
  'wifi-and-waffles'
);

commit;
