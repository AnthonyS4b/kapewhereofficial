# KapeWhere

A work-friendly cafe finder for the Philippines. KapeWhere answers one question:

> Which cafe can I actually work or study in right now, and how do I get there?

The first focus is Quezon City: verified wifi, outlets, noise, laptop policy,
time limits, minimum spend, and realistic 3-hour costs.

## Status

Walking skeleton / Sprint 0.

- Next.js 16 + TypeScript + Tailwind CSS 4.
- 12 fictional Quezon City cafes for UI development.
- Search, filters, sort, geolocation, and a MapLibre map.
- Cafe detail pages with a transparent work score.
- Suggest-a-cafe form with validation and a demo API route.
- Postgres schema ready for Supabase.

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
2. In the SQL editor, run `supabase/migrations/0001_init.sql`.
3. Then run `supabase/seed.sql` to load the 12 sample Quezon City cafes.
4. Copy `.env.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server only; never expose it)
5. Restart `npm run dev`.

The suggestion form will now insert into `suggestions` with `status = 'pending'`
instead of returning demo mode. The seed file is generated from
`src/data/cafes.ts`; after editing the sample data, run `npm run seed:sql`.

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
    types.ts                  Shared TypeScript types
    validation.ts             Zod schemas
    supabase/admin.ts         Server-only Supabase client
supabase/
  migrations/0001_init.sql    Initial schema + RLS
  seed.sql                    Generated sample cafes + attributes
scripts/
  generate-seed-sql.mjs       Regenerates supabase/seed.sql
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
