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
- In-app walking and driving directions (Valhalla + MapLibre), with a
  straight-line fallback when the routing service is unavailable.
- Suggest-a-cafe and suggest-an-edit forms with validation; demo mode until Supabase is configured.
- Postgres schema, RLS, and generated seed SQL ready for Supabase.
- Cafe reads use Supabase when configured and fall back to the local list.
- Installable PWA with an offline app shell, saved-cafe warm-up, install
  guidance, and a safe update prompt. Live maps, routing, and fresh data still
  need a connection.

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
data and log the error. Cafe reads are cached for one hour with the `cafes`
cache tag; call `revalidateTag("cafes")` after moderation writes. The seed file
is generated from `src/data/cafes.ts`; after editing the sample data, run
`npm run seed:sql`.

## Project structure

```text
src/
  app/
    page.tsx                  Home / explorer
    cafes/[slug]/page.tsx     Cafe detail
    suggest/page.tsx          Public suggestion form
    offline/page.tsx          Offline guide and saved shortlist
    manifest.ts               Web app manifest
    api/suggestions/route.ts  Suggestion endpoint (demo or Supabase)
    api/directions/route.ts   Server-side Valhalla routing proxy
    sitemap.ts, robots.ts     SEO basics
  components/
    cafe-explorer.tsx         Filters, search, radius, map, results
    cafe-map.tsx              MapLibre map + cafe/user markers
    cafe-card.tsx             Result card
    directions-button.tsx     Starts the in-app directions flow
    directions-panel.tsx      Geolocation, route request, steps, fallback
    route-map.tsx             MapLibre route line + markers
    suggestion-form.tsx       Contribution form
    pwa-manager.tsx           SW registration, install/update prompts, warm-up
    offline-banner.tsx        Global connectivity status
    offline-saved-cafes.tsx   Offline shortlist and retry button
  data/
    cafes.ts                  Fallback cafe list
  lib/
    cafes.ts                  Work score, hours, distance helpers
    routing.ts                Route types, polyline6 decoder, event name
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
public/
  sw.js                       Service worker and runtime caches
  icons/                      PWA icon set
docs/
  BUILD-PLAN.md               Architecture, sprints, definition of done
```

## Map tiles

The map uses MapLibre GL with OpenFreeMap tiles. Next's bundler does not
resolve MapLibre's inline worker URL, so the worker is served from
`public/maplibre/maplibre-gl-worker.mjs`. `npm install` copies the worker from
`node_modules` automatically (see `scripts/sync-maplibre-worker.mjs`). After
upgrading `maplibre-gl`, run `npm run sync:maplibre-worker` or reinstall.

## In-app directions

Directions stay in KapeWhere. The cafe page asks for the visitor's location,
then `/api/directions` proxies a request to
[Valhalla](https://github.com/valhalla/valhalla) and returns distance, duration,
a polyline6 route shape, and maneuver instructions. MapLibre draws the route
and the panel lists the steps. Walking uses the `pedestrian` costing; driving
uses `auto`. If the provider fails or permission is denied, the panel shows a
straight-line estimate and the cafe's commute note.

By default the proxy uses the public FOSSGIS demo at
`https://valhalla1.openstreetmap.de`. That instance is shared and rate-limited,
so set `ROUTING_BASE_URL` to your own Valhalla endpoint before production.
`ROUTING_BASE_URL` is server-only; never prefix it with `NEXT_PUBLIC_`.

## Progressive web app and offline

KapeWhere is installable from Chromium browsers and can be added to the home
screen on iOS. `src/app/manifest.ts` defines the name, icons, shortcuts, brand
colors, and standalone display mode. The service worker lives at `public/sw.js`
and is served with `no-cache` headers.

What works offline:

- The app shell and core public pages (`/`, `/cafes`, `/explore`, `/about`,
  `/offline`) are precached.
- Public pages visited while online are cached at runtime.
- Up to 12 saved curated cafe pages are warmed into the page cache when the
  user is online.
- Static chunks, fonts, brand images, and allowlisted public GET API responses
  may also resolve from cache.

The live map, fresh nearby-cafe searches, directions, authentication, and
suggestion submissions still need a connection. `/me`, `/auth/*`, POST
requests, requests with an `Authorization` header, and responses with
`Set-Cookie` are never cached.

### Updating the service worker

Bump `CACHE_VERSION` at the top of `public/sw.js` whenever the caching rules or
`CORE_URLS` change, then deploy. New workers wait instead of replacing the
current one immediately; the app shows a "new version" banner and activates the
update only when the user taps **Refresh KapeWhere**. `sw.js` is registered
with `updateViaCache: "none"` and served no-cache.

`Cache-Control: no-store` note: Next.js marks some public PPR and API responses
`no-store` or `private`. The service worker deliberately ignores that header
for allowlisted public page and GET API requests, because otherwise the offline
shell would not work. The allowlist is the security boundary; never add private,
session-bound, or mutation endpoints to it.

### Testing offline locally

1. Run `npm run build` and `npm run start`, then visit a few public pages.
2. In DevTools, open Application → Service Workers and confirm `/sw.js` is
   activated and controls the page.
3. Stop the server, reload a visited page, and navigate to another cached page.
   Both should render. Requesting `/me` or an unvisited route should show the
   branded `/offline` guide.
4. Deploy or rebuild and reload to see the update banner; **Refresh KapeWhere**
   should activate the waiting worker and reload once.
5. Check Application → Manifest for the icon set and installability details.

`experimental.useOffline` is enabled in `next.config.ts`. It powers the global
connectivity banner, retries blocked navigations/prefetches, and lets the app
force full-page navigation to cached pages while offline.

## Data note

Published cafes come from Supabase. `src/data/cafes.ts` is only the fallback
list when Supabase is not configured, and it is currently empty; add
field-verified listings there only if you need an offline fallback. The schema
and verification model are in `supabase/migrations/0001_init.sql`.

## Product guardrails

- No cafe-owner accounts. Suggestions and corrections come from the public form.
- One corridor first, not nationwide.
- Freshness and verification matter more than a bigger directory.
- No monetization or growth features in this phase.

See [docs/BUILD-PLAN.md](docs/BUILD-PLAN.md) for the sprint plan.
