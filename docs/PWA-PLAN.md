# KapeWhere PWA implementation plan

Status: implemented (v1) · Last updated: 2026-12-03

## Goal

Make KapeWhere installable on phones and desktops and keep the core cafe-finding
journey usable when the connection drops. The first release is an installable
app shell with a useful offline fallback, not a full offline map.

## Non-goals for v1

- Push notifications.
- Background sync or an offline submission queue for suggestions.
- Downloadable map tiles or offline turn-by-turn routing.
- Changes to Supabase auth or the data model.

Those can be layered on after the installable/offline shell is stable.

## Starting point (before v1)

- Next.js 16.4.6 App Router with Turbopack, `cacheComponents: true`, and
  `partialPrefetching: true`.
- Build output: `/`, `/cafes`, `/explore`, and `/about` are static; cafe detail,
  `/me`, and `/suggest` use partial prerendering; API routes are dynamic.
- Existing app icons: `src/app/icon.png` (512×512) and
  `src/app/apple-icon.png` (180×180), plus brand PNGs in `public/brand/`.
- No web app manifest, service worker, install prompt, or PWA dependencies.
- `src/proxy.ts` refreshes Supabase auth cookies for almost every non-static
  path. It needs to skip the service worker and manifest.
- The map, nearby-cafe lookup, and directions are online-only
  (MapLibre/OpenFreeMap + API routes).
- This Next.js version ships native `app/manifest.ts` support and an
  experimental `useOffline` hook (`next/offline`) for connectivity-aware UI and
  automatic retry of blocked navigations, prefetches, and Server Actions.
- Next.js docs recommend a service worker for full offline reloads; Serwist is
  one option, not a requirement.

## Recommendation

Use Next's native manifest plus a small hand-written service worker at
`public/sw.js`, and enable `experimental.useOffline`.

Why this approach:

- No new runtime or build dependencies; works with the current Turbopack setup.
- Full control over what is cached, especially keeping `/me` and `/auth` out of
  cache.
- The offline scope is modest: app shell, visited public pages, saved cafes,
  icons, and static assets.
- Serwist can be adopted later if we need a generated precache manifest,
  background sync, or more complex runtime caching.

## Implemented in v1

- `src/app/manifest.ts` with brand metadata, any/maskable icons, and Explore,
  All Cafés, and Suggest shortcuts.
- `public/sw.js` with `CACHE_VERSION = "v1"`, core precache, static/image/API/
  page runtime caches, cache-size trimming, old-cache cleanup, `SKIP_WAITING`,
  and `CACHE_URLS` warm-up messages.
- `PwaManager` registers the worker in production only, shows install guidance,
  detects a waiting worker, warms up to 12 saved curated cafe pages, and forces
  full-page navigation for internal links while offline.
- `/offline` guide with saved-cafe list and retry button; global connectivity
  banner via `next/offline`.
- Layout metadata, viewport safe areas, SW/manifest headers, and auth-proxy
  exclusions for the PWA routes.
- Page and API handlers treat HTTP `>= 500` as an offline fallback trigger
  because the local production proxy returns 502 when the server is stopped.

### Local verification (2026-12-03)

- `npm run build` passes; `npm run lint` passes with 0 errors and 5 pre-existing
  warnings.
- `/manifest.webmanifest` returns `application/manifest+json`; icons and
  shortcuts are present.
- `/sw.js` is served with `no-cache, no-store, must-revalidate` and
  `Service-Worker-Allowed: /`; the worker activates and controls the page.
- With the server stopped, a cached `/suggest` reload renders offline, cached
  `/cafes` and `/explore` navigations work, and `/me` plus an unvisited route
  fall back to `/offline`.
- `/me` and `/auth/signin` produce no page/API cache entries.
- A waiting worker shows the update banner; **Refresh KapeWhere** activates it
  and reloads exactly once.
- The offline banner renders when connectivity is lost.
- Lighthouse on home: 100 best practices, 100 SEO, 95 accessibility; the
  remaining findings are in the landing product preview, not the PWA shell.

Still needs a real-device pass:

- Chromium install prompt and standalone launch on Android/desktop.
- iOS Safari Share → Add to Home Screen, standalone cookies, and safe areas.
- Saved-cafe warm-up end to end. The current local database has no published
  curated cafes, so the `CACHE_URLS` path could only be code-inspected.
- Offline map/routing fallback and signed-in multi-user cache isolation.

## Caching matrix

| Request | Strategy | Cache | Notes |
|---|---|---|---|
| Navigations to `/`, `/cafes`, `/cafes/*`, `/explore`, `/about`, `/suggest` | Network-first, cached fallback, then `/offline` | `kapewhere-pages-v1` | Cache successful HTML only; trim to 40 entries. |
| Navigations to `/me`, `/auth/*` | Network-only; on failure show `/offline` | — | Never cache private or session-bound HTML. |
| `/_next/static/*`, `/brand/*`, `/maplibre/*`, `/icons/*`, favicon and app icons | Cache-first | `kapewhere-static-v1` | Hashed assets are immutable. Trim to 120 entries. |
| `/_next/image*`, `/images/*` | Stale-while-revalidate | `kapewhere-images-v1` | Trim to 80 entries. |
| GET `/api/nearby-cafes`, `/api/geocode`, `/api/directions`, `/api/cafe-photos` | Network-first, cached fallback | `kapewhere-api-v1` | Public GETs only; trim to 60 entries. |
| POST `/api/suggestions`, requests with `Authorization` | Network-only | — | Never cache mutations or auth-bearing requests. |
| RSC/prefetch requests (`RSC` header / `_rsc=`) | Not intercepted | — | Let Next.js handle them; `useOffline` retries when needed. |
| Cross-origin map tiles | Network-only in v1 | — | Offline map is a later feature; avoids quota and opaque-response issues. |
| `/manifest.webmanifest`, `/offline`, `/`, `/cafes`, `/about`, `/explore` | Precache on install | `kapewhere-precache-v1` | Parse the HTML for `_next/static` asset URLs and precache those too. |

Private routes (`/me`, `/auth/*`), non-GET requests, requests with an
`Authorization` header, responses with `Set-Cookie` or `Vary: *`, `206`
responses, and opaque responses are never cached.

**`no-store` exception:** public page and API responses may carry
`Cache-Control: no-store` or `private, no-cache, no-store` because of Next.js
PPR/streaming or upstream API headers. The service worker deliberately ignores
that header for the explicit public page/API allowlist; otherwise the offline
shell could not work. The allowlist, not the header, is the security boundary.
Never add a private, session-bound, or mutation endpoint to it.

**5xx fallback:** the local production proxy returns HTTP 502 when the server is
stopped. Page and API handlers therefore treat status `>= 500` as a cache/offline
fallback trigger, not as a successful response.

## Files added or changed

### New

- `src/app/manifest.ts`
  - `id`, `name`, `short_name`, `description`, `start_url: "/"`, `scope: "/"`,
    `display: "standalone"`, `display_override`, `orientation: "any"`,
    `background_color: "#faf7f2"`, `theme_color: "#231a12"`,
    `lang: "en-PH"`, categories.
  - Icons: 192 and 512 `any`, 192 and 512 `maskable`.
  - Shortcuts: Explore, All Cafés, Suggest a cafe.
- `src/app/offline/page.tsx`
  - Static, `noindex` offline page.
  - Branded explanation, retry button, links to cached public pages.
  - Client list of saved cafes (curated links + OSM names/addresses).
- `src/components/offline-banner.tsx`
  - Client component using `useOffline` from `next/offline`.
  - Global "You're offline" status with a short explanation.
- `src/components/pwa-manager.tsx`
  - Registers `/sw.js` in production only.
  - Captures `beforeinstallprompt`; shows a dismissible install banner with
    iOS "Add to Home Screen" instructions.
  - Detects a waiting service worker and shows a "New version available"
    refresh banner.
  - Warms the cache for up to 12 saved curated cafe pages.
  - While offline, forces internal link clicks to do a full navigation so the
    service worker can serve cached pages.
- `public/sw.js`
  - Precache core pages, manifest, icons, and the offline page.
  - Parse precached HTML for `_next/static` chunks and CSS.
  - Runtime caching per the matrix above.
  - Cache version constant, activate cleanup, `SKIP_WAITING` message,
    `CACHE_URLS` message.
  - Inline, dependency-free offline HTML fallback.
- `public/icons/icon-192.png`
- `public/icons/icon-512.png`
- `public/icons/icon-maskable-192.png`
- `public/icons/icon-maskable-512.png`
- `public/icons/shortcut-96.png`

### Changed

- `src/app/layout.tsx`
  - Add `applicationName`, `appleWebApp`, and `formatDetection` metadata.
  - Add a `viewport` export with `themeColor: "#231a12"`,
    `colorScheme: "light"`, and `viewportFit: "cover"`.
  - Mount `<OfflineBanner />` after the header and `<PwaManager />` after the
    footer.
- `next.config.ts`
  - Enable `experimental.useOffline: true`.
  - Add `headers()` for `/sw.js`:
    `Content-Type: application/javascript; charset=utf-8`,
    `Cache-Control: no-cache, no-store, must-revalidate`,
    `Service-Worker-Allowed: /`.
  - Add a no-cache header for `/manifest.webmanifest`.
- `src/proxy.ts`
  - Exclude `sw.js`, `manifest.webmanifest`, and `offline` from the auth-cookie
    refresh matcher.
- `src/app/globals.css`
  - Standalone safe-area padding for the sticky header, footer, and bottom PWA
    banners.
- `src/components/site-header.tsx`
  - If needed, adjust fixed mobile-menu offsets for the safe area.
- `README.md`
  - Add a PWA/offline section: what works offline, how to test, how to bump the
    cache version.
- `docs/BUILD-PLAN.md`
  - Record the PWA in the current state / beta sprint.

## Install and update UX

- Install banner: bottom card with brand styling; "Install" on Chromium,
  Share → Add to Home Screen instructions on iOS; dismiss stored for 14 days.
- Update banner: appears when a new service worker is waiting; "Refresh"
  activates it and reloads once. No `skipWaiting` on install, so updates never
  swap underneath an open form.
- Offline banner: global, `role="status"`, hidden when connectivity returns.
- Offline page: explains that live map, nearby cafes, and directions need a
  connection, but saved cafes and recently viewed pages still work.
- Saved cafe warm-up: when online, cache the detail pages of the user's saved
  curated cafes (local or signed-in) so the shortlist has a useful offline view.

## Privacy and security rules

- Never cache `/me`, `/auth/*`, POST requests, or responses with `Set-Cookie`.
- Never cache requests with an `Authorization` header.
- Keep the service worker at the origin root, served over HTTPS (localhost is
  treated as secure for development).
- Serve `sw.js` with `no-cache` and register with `updateViaCache: "none"`.
- Cap cache sizes and delete old versioned caches on activate.

## Testing checklist

- `npm run lint` and `npm run build` pass.
- Chrome DevTools → Application → Manifest: name, icons, start URL, display,
  theme/background colors all valid; no installability errors.
- Application → Service Workers: `/sw.js` registers, activates, and controls
  the page; `sw.js` is not cached by the browser.
- Chrome Application panel reports no manifest/installability errors and no
  missing icons. (Lighthouse 12 no longer has a PWA category.)
- Offline reload of `/` shows the cached shell and offline banner.
- Offline navigation to visited `/cafes/[slug]`, `/cafes`, `/about`, and
  `/explore` works; an unvisited cafe shows `/offline`.
- `/me` and `/auth` are never served from cache; signing out and back in does
  not expose another user's page.
- Saved curated cafe pages are available offline after warm-up.
- New service worker deploy shows the update banner; Refresh activates it and
  reloads exactly once.
- iOS Safari: Add to Home Screen, standalone launch, 180px icon, title, and
  safe areas look right.
- Android Chrome: install prompt, maskable icon, splash colors, shortcuts.
- Map still works online and is not broken by stale cached chunks.

## Risks and mitigations

- **OAuth in an installed iOS PWA may not share Safari cookies.** Sign-in and
  cloud sync can be limited there. Guest browsing and cached pages still work.
  Document it; consider magic-link or a different auth flow later.
- **Map tiles and routing are online-only.** The offline page explains this, and
  cached API responses may keep the last nearby list or route visible.
- **A private page could be cached by mistake.** Use an explicit denylist and
  test `/me` and `/auth` before every release.
- **Manual cache version bumps can be forgotten.** Keep `CACHE_VERSION` at the
  top of `public/sw.js` and mention it in the README; move to build-time
  versioning if deploys become frequent.
- **`experimental.useOffline` is experimental.** If it causes issues, the
  banner can fall back to `navigator.onLine`, but keep the service worker.
- **Cache quota.** Trim pages, images, and API entries; do not cache map tiles in
  v1.

## Deliberately deferred

- Offline map tiles.
- Background sync for suggestions.
- Push notifications.
- Share target / file handlers.
- Screenshots in the manifest for a richer Android install sheet.
- Build-time service-worker version stamping.

## Acceptance criteria

- KapeWhere is installable from Chrome/Edge and iOS Safari.
- An installed app launches standalone with the KapeWhere icon and brand
  colors.
- A previously visited public page and the user's saved curated cafes open
  offline.
- Private routes are never cached.
- A deploy produces a visible, safe update prompt.
- No regression to map, routing, auth, or existing Lighthouse scores.
