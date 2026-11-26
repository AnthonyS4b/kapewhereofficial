# KapeWhere

A work-friendly cafe finder for the Philippines. KapeWhere answers one question:

> Which cafe can I actually work or study in right now, and how do I get there?

The first focus is Quezon City: verified wifi, outlets, noise, laptop policy,
time limits, minimum spend, and realistic 3-hour costs.

## Status

Walking skeleton / Sprint 0.

- Next.js 16 + TypeScript + Tailwind CSS 4.
- 12 fictional Quezon City cafes for UI development.
- Shareable URL filters, search, sort, geolocation, and a MapLibre map.
- Cafe detail pages with a transparent work score.
- Suggest-a-cafe and suggest-an-edit forms with validation; demo mode until Supabase is configured.
- Postgres schema, RLS, and generated seed SQL ready for Supabase.
- Cafe reads use Supabase when configured and fall back to the sample data.

## Getting started

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

```bash
npm run build
npm run lint
```

## Supabase setup

1. Create a Supabase project in the Singapore region.
2. On a fresh project, paste `supabase/setup.sql` into the SQL editor. It
   contains the schema migrations and the 12 sample cafes.
   - To build it yourself, run every file in `supabase/migrations/` in order,
     then `supabase/seed.sql`.
   - `supabase/migrations/0002_cafe_search_grants.sql` exposes the
     `cafe_search` view to the public API; views need an explicit grant.
   - Reusing a project that still has the older Coffee Scout prototype? Run
     `npm run repair:sql` and paste `supabase/repair-existing-project.sql`
     instead. It drops only the old prototype's public objects (3 demo cafes,
     no users) and aborts if that prototype is not present. It does not touch
     a working KapeWhere database.
3. Copy `.env.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server only; never expose it)
4. Restart `npm run dev`.
5. Run `npm run check:supabase` to verify the public reads and keys.

The suggestion form will now insert into `suggestions` with `status = 'pending'`
instead of returning demo mode. New cafes use `type = 'new_cafe'`; corrections
opened from a cafe page use `type = 'edit'` and link to that cafe. Home, cafe
detail, and sitemap reads come from the `cafe_search` view and
`cafe_attributes`; if the Supabase query fails, they fall back to the sample
data and log the error. The seed file is generated from `src/data/cafes.ts`;
after editing the sample data, run `npm run seed:sql`.

## Project structure

```text
src/
  app/
    page.tsx                  Home / explorer
    cafes/[slug]/page.tsx     Cafe detail
    suggest/page.tsx          Public suggestion form
    api/suggestions/route.ts  Suggestion endpoint (demo or Supabase)
    sitemap.ts, robots.ts     SEO basics
  components/
    cafe-explorer.tsx         Filters, search, map, results
    cafe-map.tsx              MapLibre map + markers
    cafe-card.tsx             Result card
    suggestion-form.tsx       Contribution form
  data/
    cafes.ts                  Sample seed data
  lib/
    cafes.ts                  Work score, hours, distance helpers
    queries.ts                Supabase cafe reads with seed fallback
    types.ts                  Shared TypeScript types
    validation.ts             Zod schemas
    supabase/admin.ts         Server-only service-role client
    supabase/public.ts        Server-side anon client for public reads
supabase/
  migrations/0001_init.sql    Initial schema + RLS
  migrations/0002_cafe_search_grants.sql  Public view grant
  seed.sql                    Generated sample cafes + attributes
  setup.sql                   Generated one-paste setup (migrations + seed)
  reset-legacy-prototype.sql  Guarded cleanup for the old Coffee Scout schema
  repair-existing-project.sql Generated reset + setup for an existing project
scripts/
  generate-seed-sql.mjs       Regenerates supabase/seed.sql
  generate-setup-sql.mjs      Builds the one-paste supabase/setup.sql
  generate-repair-sql.mjs     Builds supabase/repair-existing-project.sql
  check-supabase.mjs          Verifies env + public reads
  sync-maplibre-worker.mjs    Copies the MapLibre worker into /public
docs/
  BUILD-PLAN.md               Architecture, sprints, definition of done
```

## Map tiles

The map uses MapLibre GL with OpenFreeMap tiles. Next's bundler does not
resolve MapLibre's inline worker URL, so the worker is served from
`public/maplibre/maplibre-gl-worker.mjs`. `npm install` copies the worker from
`node_modules` automatically (see `scripts/sync-maplibre-worker.mjs`). After
upgrading `maplibre-gl`, run `npm run sync:maplibre-worker` or reinstall.

## Data note

All cafes in `src/data/cafes.ts` are fictional sample data. Replace them with
field-verified listings before showing the app to real users. The schema and
verification model are in `supabase/migrations/0001_init.sql`.

## Product guardrails

- No cafe-owner accounts. Suggestions and corrections come from the public form.
- One corridor first, not nationwide.
- Freshness and verification matter more than a bigger directory.
- No monetization or growth features in this phase.

See [docs/BUILD-PLAN.md](docs/BUILD-PLAN.md) for the sprint plan.
