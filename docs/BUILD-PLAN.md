# KapeWhere — build plan

## Product guardrails

- **One corridor first:** Quezon City (Katipunan, Maginhawa, Diliman, Cubao).
- **Wedge:** verified work-friendliness — wifi, outlets, noise, laptop policy, time limit, minimum spend, 3-hour cost.
- **No cafe-owner accounts.** Cafes are added and corrected through the public suggestion/edit form, then admin moderation.
- **No growth/monetization work in this phase.** Build the product and the data loop.
- **Freshness is the moat.** Every attribute carries a source, confidence, and last-verified date.

## Current state (Sprint 0)

- Next.js 16 App Router + TypeScript + Tailwind CSS 4.
- Seeded Quezon City walking skeleton with 12 fictional cafes.
- Home: shareable URL filters, search, sort, geolocation with a 1/3/5/10 km radius filter, and a MapLibre map with a user marker.
- Cafe detail pages with work score breakdown, menu highlights, commute note, and in-app walking/driving directions with step-by-step maneuvers.
- `/api/directions` proxies Valhalla so directions never leave KapeWhere; straight-line estimate and commute note are the fallback.
- Suggest-a-cafe and suggest-an-edit form with Zod validation and an API route; demo mode when Supabase is absent, `suggestions` insert when configured.
- Public cafe reads through `cafe_search` + `cafe_attributes` with a seed-data fallback.
- Postgres schema for cafes, attributes, reviews, suggestions, lists, photos, and audit logs.
- Generated `supabase/seed.sql` for the 12 sample cafes and their work attributes.
- MapLibre worker served from `/public`; `npm install` keeps it in sync.
- Installable PWA: web app manifest, core precache, cached public pages,
  saved-curated-cafe warm-up, install/update prompts, and a branded `/offline`
  guide. `/me`, `/auth/*`, POST requests, and auth-bearing responses are never
  cached. Live maps, routing, and fresh cafe data remain online-only.
- `experimental.useOffline` drives the connectivity banner and retries blocked
  navigations/prefetches.
- Lighthouse (local, home): 100 best practices and SEO, 95 accessibility. The
  remaining contrast and heading-order findings are in the landing product
  preview; the PWA shell itself did not add audit failures.
- Production build passes.
- Supabase verified: 12 published cafes, 165 attribute rows, DB-backed cafe pages, stored new/edit suggestions, and anon RLS blocking direct suggestion inserts.

## Architecture

```text
Browser
  └─ Next.js App Router (Vercel or Cloudflare)
       ├─ Server Components: cafe pages, SEO, data reads
       ├─ Client Components: filters, map, review/confirm forms
       ├─ Route Handlers: suggestions, reviews, admin actions
       └─ Supabase
            ├─ Postgres + RLS
            ├─ Auth (admin magic link)
            ├─ Storage (cafe/review photos)
            └─ Scheduled jobs (freshness checks)
```

**Key choices**

| Concern | Choice | Why |
|---|---|---|
| Framework | Next.js 16, App Router | Static cafe pages + server actions + one deploy target. |
| Styling | Tailwind CSS 4 | Fast UI iteration, no component library lock-in. |
| Database | Supabase Postgres | Auth, storage, RLS, and a generous free tier. |
| Map | MapLibre GL + OpenFreeMap tiles | No per-load Google Maps bill; OSM-based. |
| Routing | Valhalla via server-side proxy | Walking/driving routes and maneuvers without Google Maps; defaults to the FOSSGIS demo, self-host for production. |
| Auth | Supabase Auth magic link | Passwordless admin/contributor sign-in; avoids SMS and OAuth setup. No owner accounts. |
| Validation | Zod | Same schema on client and server. |
| Analytics | PostHog free tier | Funnel events: search → filter → cafe view → directions. |
| Hosting | Vercel Hobby for beta | Free while non-commercial; move to Pro/Cloudflare before charging. |

## Data model

- `cafes` — identity, location, hours, price band, status, work score.
- `cafe_attributes` — key/value rows (`wifi_mbps`, `outlet_coverage`, `noise_level`, `aircon`, `seats`, …) with confidence and last-verified.
- `cafe_search` — view that pivots common attributes into columns for filtering.
- `reviews` + `review_tags` — one review per user per cafe; three ratings plus tags.
- `suggestions` — new cafes, edits, closed reports, duplicates; evidence URLs; moderation status.
- `lists` + `list_items` — saved lists and public collections.
- `cafe_photos` — storage paths and credits.
- `audit_log` — before/after snapshots for approved edits.
- `profiles` — contributors and admins only. No owner role.

## Sprints (2 weeks each, ~10 hrs/week)

### Sprint 1 — Supabase and real data

- Create Supabase project; run `supabase/migrations/0001_init.sql`. *(Done; the old prototype schema was replaced with `supabase/repair-existing-project.sql`.)*
- Import the 12 sample cafes into `cafes` + `cafe_attributes`. *(Done: 12 cafes, 165 attributes.)*
- Add `src/lib/queries.ts` and read cafes from the DB. *(Done and verified against a temporary DB-only cafe.)*
- Build admin magic-link auth; profile trigger; callback route. *(Next.)*
- Wire `/api/suggestions` to persist when env vars exist. *(Done for both new-cafe and edit suggestions.)*
- Verify RLS with anon and authenticated clients. *(Anon reads and anon insert blocking verified; authenticated admin flows pending.)*

**Done:** home reads from Supabase; a suggestion lands in `suggestions` as `pending`; no service key in the browser. *(Verified.)*

### Sprint 2 — Admin review loop and shareable filters

- Build `/admin` with a magic-link email session and `profiles.role = 'admin'` gate.
- Promote the first admin with a SQL snippet after the first sign-in.
- Suggestions queue: approve → create/update cafe; reject; needs info; audit log.
- Phone-friendly field verification form.
- Move filters into URL search params (`?outlets=1&quiet=1`) for shareable links. *(Done.)*
- Server-side filtering through `cafe_search`.

**Done:** admin can approve a suggested cafe and it appears on the map; a filtered URL restores the same view.

### Sprint 3 — Reviews, confirmations, freshness

- 20-second review form: work/coffee/vibe ratings, tags, optional photo.
- One review per user per cafe; edit/delete own review.
- “Still accurate?” one-tap confirmation; update `confirmations` and `last_verified_at`.
- 90-day stale badge and admin re-check queue.
- Photo upload to the `cafe-photos` bucket.

**Done:** 25 reviews from 10 contributors; confirmations update the badge; stale cafes are flagged.

### Sprint 4 — SEO and performance

- DB-driven `generateStaticParams` + ISR for cafe pages.
- JSON-LD (`CafeOrCoffeeShop`), canonical URLs, Open Graph.
- Neighborhood and university landing pages (“study cafes near UST”).
- `sitemap.xml`, `robots.txt`, and internal links.
- Mobile performance pass: LCP < 2.5s on 4G, no layout shift from the map.

**Done:** 100+ indexable pages; Lighthouse mobile ≥ 90 for performance and accessibility.

### Sprint 5 — Field verification at scale

- Verify 120 cafes in the corridor with the 15-minute checklist.
- CSV import + duplicate detection by geo/name.
- Add commute notes for the top 100 cafes.
- Moderation SLA dashboard: pending count, age, stale count.
- Fix coordinates and hours for the first 120 listings.

**Done:** 90% of cafes have wifi/outlet/noise/budget data; every published cafe has a last-verified date.

### Sprint 6 — Private beta

- Deploy to Vercel with a custom domain.
- Add PostHog events and error monitoring.
- Accessibility pass: keyboard filters, focus states, map alternative list.
- Recruit 30 beta users from interviews and student orgs.
- Weekly feedback ritual; cut anything not used.

**Done:** 30 beta users, 50 reviews, 25 contributors, 50 weekly active users.

## Definition of done (MVP)

- 120–150 cafes in one corridor; 90% work-attribute coverage.
- Every cafe has a last-verified date and at least one photo.
- Users can search, filter, view a cafe, get directions, suggest a cafe, and report stale info.
- The app installs as a PWA, opens an offline guide when the network drops, and
  updates through a safe refresh prompt.
- No owner accounts or owner dashboards.
- Mobile-first, usable on a low-end Android phone.
- Admin can moderate suggestions in under 2 minutes each.

## Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

```bash
npm run build   # production build + type check
npm run lint    # eslint
```

## Environment variables

See `.env.example`.

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server only; never expose)
- `NEXT_PUBLIC_MAP_STYLE_URL` (defaults to OpenFreeMap Liberty)
- `ROUTING_BASE_URL` (server only; defaults to `https://valhalla1.openstreetmap.de`)
- `NEXT_PUBLIC_SITE_URL`

## Deliberately not building yet

- Native mobile app.
- Cafe-owner accounts, dashboards, or self-serve edits.
- Full menu database or ordering.
- Live table reservations.
- Nationwide coverage.
- Featured listings, partnerships, or any monetization.
- AI recommendations or a social feed.
- Offline map tiles, push notifications, and background sync for suggestions.

## Open decisions

1. Final name and domain (working title: KapeWhere).
2. First corridor confirmation: Katipunan/Maginhawa vs UST/España vs Cebu IT Park.
3. Supabase project region (Singapore is closest for PH latency).
4. Whether reviews require a Facebook/Google login from day one (recommended: yes).
