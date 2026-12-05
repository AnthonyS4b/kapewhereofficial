/* KapeWhere service worker.
 *
 * Bump CACHE_VERSION whenever the caching rules or core precache list change.
 * This file is served with no-cache by next.config.ts, so browsers pick up the
 * new worker on the next visit and show the in-app update prompt.
 */
const CACHE_VERSION = "v3";

const PRECACHE_CACHE = `kapewhere-precache-${CACHE_VERSION}`;
const PAGE_CACHE = `kapewhere-pages-${CACHE_VERSION}`;
const STATIC_CACHE = `kapewhere-static-${CACHE_VERSION}`;
const IMAGE_CACHE = `kapewhere-images-${CACHE_VERSION}`;
const API_CACHE = `kapewhere-api-${CACHE_VERSION}`;

const CURRENT_CACHES = [
  PRECACHE_CACHE,
  PAGE_CACHE,
  STATIC_CACHE,
  IMAGE_CACHE,
  API_CACHE,
];

const PAGE_CACHE_LIMIT = 40;
const STATIC_CACHE_LIMIT = 120;
const IMAGE_CACHE_LIMIT = 80;
const API_CACHE_LIMIT = 60;
const MAX_WARMED_PAGES = 12;

const CORE_URLS = [
  "/",
  "/cafes",
  "/explore",
  "/about",
  "/offline",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-192.png",
  "/icons/icon-maskable-512.png",
  "/icons/shortcut-96.png",
  "/favicon.ico",
];

const BRAND_ASSET_PATHS = [
  "/brand/kapewhere-logo.png",
  "/brand/kapewhere-logo-beta.png",
  "/brand/kapewhere-mark.png",
  "/brand/kapewhere-glyph.png",
  "/brand/kapewhere-glyph-dark.png",
];

const PUBLIC_API_PATHS = new Set([
  "/api/nearby-cafes",
  "/api/geocode",
  "/api/directions",
  "/api/cafe-photos",
]);

const INLINE_OFFLINE_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <meta name="theme-color" content="#231a12">
  <title>You're offline · KapeWhere</title>
  <style>
    :root { color-scheme: light; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 24px;
      background: #faf7f2;
      color: #231a12;
      font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
    }
    main {
      width: 100%;
      max-width: 460px;
      border: 1px solid rgba(35, 26, 18, .12);
      border-radius: 24px;
      background: #fff;
      padding: 28px;
      box-shadow: 0 20px 50px rgba(35, 26, 18, .1);
      text-align: center;
    }
    .mark {
      width: 52px;
      height: 52px;
      margin: 0 auto;
      display: grid;
      place-items: center;
      border-radius: 16px;
      background: #231a12;
      color: #faf7f2;
      font-size: 20px;
      font-weight: 800;
    }
    h1 {
      margin: 18px 0 8px;
      font-size: 30px;
      line-height: 1.1;
      letter-spacing: -.02em;
    }
    p {
      margin: 0;
      color: rgba(35, 26, 18, .68);
      font-size: 14px;
      line-height: 1.7;
    }
    .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 22px; }
    button, a {
      flex: 1 1 140px;
      min-height: 44px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border-radius: 12px;
      padding: 0 18px;
      font: inherit;
      font-size: 14px;
      font-weight: 700;
      text-decoration: none;
      cursor: pointer;
    }
    button { border: 0; background: #231a12; color: #faf7f2; }
    a { border: 1px solid rgba(35, 26, 18, .16); background: #fff; color: #231a12; }
  </style>
</head>
<body>
  <main>
    <div class="mark" aria-hidden="true">KW</div>
    <h1>You're offline.</h1>
    <p>KapeWhere saved this shell for when the signal drops. Reconnect to load the live map, nearby cafes, and directions.</p>
    <div class="actions">
      <button type="button" onclick="location.reload()">Try again</button>
      <a href="/">Back home</a>
    </div>
  </main>
</body>
</html>`;

self.addEventListener("install", (event) => {
  event.waitUntil(precacheShell());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames
          .filter(
            (name) =>
              name.startsWith("kapewhere-") &&
              !CURRENT_CACHES.includes(name),
          )
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") return;

  if (data.type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }

  if (data.type === "CACHE_URLS" && Array.isArray(data.urls)) {
    event.waitUntil(warmCachedPages(data.urls));
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.headers.has("Authorization")) return;
  if (isRscOrPrefetchRequest(request, url)) return;

  if (isStaticAsset(url.pathname)) {
    event.respondWith(cacheFirst(request, STATIC_CACHE, STATIC_CACHE_LIMIT));
    return;
  }

  if (isImageRequest(url.pathname)) {
    event.respondWith(
      staleWhileRevalidate(
        request,
        IMAGE_CACHE,
        IMAGE_CACHE_LIMIT,
        event,
        brandImageFallback,
      ),
    );
    return;
  }

  if (PUBLIC_API_PATHS.has(url.pathname)) {
    event.respondWith(
      networkFirstApi(request, API_CACHE, API_CACHE_LIMIT),
    );
    return;
  }

  if (request.mode === "navigate") {
    if (isPrivatePath(url.pathname)) {
      event.respondWith(networkOnlyNavigation(request));
    } else {
      event.respondWith(networkFirstPage(request));
    }
  }
});

async function precacheShell() {
  const precache = await caches.open(PRECACHE_CACHE);
  const pageHtml = [];

  await Promise.allSettled(
    CORE_URLS.map(async (path) => {
      try {
        const response = await fetch(
          new Request(path, { cache: "reload", credentials: "omit" }),
        );
        if (!isCacheableResponse(response)) return;
        await precache.put(path, response.clone());
        const contentType = response.headers.get("content-type") ?? "";
        if (contentType.includes("text/html")) {
          pageHtml.push(await response.text());
        }
      } catch {
        // A failed optional precache entry must not block installation.
      }
    }),
  );

  const staticUrls = new Set();
  for (const html of pageHtml) {
    for (const url of extractStaticAssetUrls(html)) staticUrls.add(url);
  }

  // Brand images are small enough to keep for the offline shell. The image
  // optimizer requests that Next.js emits fall back to these source files when
  // a content image has not been cached yet.
  await cachePrecacheAssets(
    [...staticUrls, ...BRAND_ASSET_PATHS],
    STATIC_CACHE,
  );
}

async function cachePrecacheAssets(paths, cacheName) {
  if (paths.length === 0) return;
  const cache = await caches.open(cacheName);
  await Promise.allSettled(
    paths.map(async (path) => {
      try {
        const response = await fetch(
          new Request(path, { cache: "reload", credentials: "omit" }),
        );
        if (!isCacheableResponse(response)) return;
        await cache.put(path, response.clone());
      } catch {
        // Ignore individual asset failures.
      }
    }),
  );
  await trimCache(
    cacheName,
    cacheName === STATIC_CACHE ? STATIC_CACHE_LIMIT : IMAGE_CACHE_LIMIT,
  );
}

async function cacheFirst(request, cacheName, limit) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (isCacheableResponse(response)) {
      const copy = response.clone();
      await cache.put(request, copy);
      await trimCache(cacheName, limit);
    }
    return response;
  } catch {
    return new Response("", {
      status: 504,
      statusText: "Offline",
    });
  }
}

async function staleWhileRevalidate(
  request,
  cacheName,
  limit,
  event,
  offlineFallback,
) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);

  const network = fetch(request)
    .then(async (response) => {
      if (isCacheableResponse(response)) {
        await cache.put(request, response.clone());
        await trimCache(cacheName, limit);
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    event.waitUntil(network);
    return cached;
  }

  const response = await network;
  if (response) return response;

  const fallback = offlineFallback
    ? await offlineFallback(request)
    : null;
  if (fallback) return fallback;

  return new Response("", {
    status: 504,
    statusText: "Offline",
  });
}

async function brandImageFallback(request) {
  let source;
  try {
    const url = new URL(request.url);
    if (url.pathname !== "/_next/image") return null;
    source = url.searchParams.get("url");
  } catch {
    return null;
  }

  if (!source || !source.startsWith("/brand/") || source.includes("..")) {
    return null;
  }

  const staticCache = await caches.open(STATIC_CACHE);
  return (await staticCache.match(source)) ?? null;
}

async function networkFirstPage(request) {
  const pages = await caches.open(PAGE_CACHE);

  try {
    const response = await fetch(request);
    if (response.status >= 500) {
      throw new Error("Server unavailable");
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (
      response.ok &&
      contentType.includes("text/html") &&
      isCacheableResponse(response)
    ) {
      const copy = response.clone();
      await pages.put(request, copy);
      await trimCache(PAGE_CACHE, PAGE_CACHE_LIMIT);
    }
    return response;
  } catch {
    const cachedExact = await pages.match(request);
    if (cachedExact) return cachedExact;

    const url = new URL(request.url);
    const cachedWithoutSearch = await pages.match(url.origin + url.pathname);
    if (cachedWithoutSearch) return cachedWithoutSearch;

    const cachedIgnoreSearch = await pages.match(request, {
      ignoreSearch: true,
    });
    if (cachedIgnoreSearch) return cachedIgnoreSearch;

    return offlinePageResponse(PRECACHE_CACHE);
  }
}

async function networkOnlyNavigation(request) {
  try {
    const response = await fetch(request);
    if (response.status >= 500) {
      return offlinePageResponse(PRECACHE_CACHE);
    }
    return response;
  } catch {
    return offlinePageResponse(PRECACHE_CACHE);
  }
}

async function networkFirstApi(request, cacheName, limit) {
  const cache = await caches.open(cacheName);

  try {
    const response = await fetch(request);
    if (response.status >= 500) {
      throw new Error("Server unavailable");
    }
    if (isCacheableResponse(response)) {
      await cache.put(request, response.clone());
      await trimCache(cacheName, limit);
    }
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    return new Response(
      JSON.stringify({ error: "offline", offline: true }),
      {
        status: 503,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      },
    );
  }
}

async function warmCachedPages(urls) {
  const pages = await caches.open(PAGE_CACHE);
  const targets = [
    ...new Set(
      urls
        .filter((value) => typeof value === "string")
        .map((value) => {
          try {
            return new URL(value, self.location.origin);
          } catch {
            return null;
          }
        })
        .filter(
          (url) =>
            url &&
            url.origin === self.location.origin &&
            url.pathname.startsWith("/cafes/") &&
            url.pathname.length > "/cafes/".length,
        )
        .map((url) => url.origin + url.pathname),
    ),
  ].slice(0, MAX_WARMED_PAGES);

  await Promise.allSettled(
    targets.map(async (url) => {
      try {
        const response = await fetch(
          new Request(url, { cache: "reload", credentials: "omit" }),
        );
        const contentType = response.headers.get("content-type") ?? "";
        if (
          response.ok &&
          contentType.includes("text/html") &&
          isCacheableResponse(response)
        ) {
          await pages.put(url, response.clone());
        }
      } catch {
        // Saved-cafe warm-up is best effort.
      }
    }),
  );

  await trimCache(PAGE_CACHE, PAGE_CACHE_LIMIT);
}

async function offlinePageResponse(precacheName) {
  const precache = await caches.open(precacheName);
  const cached = await precache.match("/offline");
  if (cached) return cached;

  const pages = await caches.open(PAGE_CACHE);
  const runtimeCached = await pages.match("/offline");
  if (runtimeCached) return runtimeCached;

  return new Response(INLINE_OFFLINE_HTML, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function isStaticAsset(pathname) {
  return (
    pathname.startsWith("/_next/static/") ||
    pathname.startsWith("/brand/") ||
    pathname.startsWith("/maplibre/") ||
    pathname.startsWith("/icons/") ||
    pathname === "/favicon.ico" ||
    pathname === "/icon.png" ||
    pathname === "/apple-icon.png"
  );
}

function isImageRequest(pathname) {
  return pathname === "/_next/image" || pathname.startsWith("/images/");
}

function isPrivatePath(pathname) {
  return (
    pathname === "/me" ||
    pathname.startsWith("/me/") ||
    pathname === "/auth" ||
    pathname.startsWith("/auth/") ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname.startsWith("/api/admin")
  );
}

function isRscOrPrefetchRequest(request, url) {
  return (
    request.headers.get("RSC") === "1" ||
    request.headers.has("Next-Router-Prefetch") ||
    request.headers.has("Next-Router-State-Tree") ||
    url.searchParams.has("_rsc")
  );
}

function isCacheableResponse(response) {
  if (!response.ok || response.status === 206) return false;
  if (response.type !== "basic" && response.type !== "default") return false;
  if (response.headers.get("Vary") === "*") return false;
  if (response.headers.has("Set-Cookie")) return false;
  return true;
}

function extractStaticAssetUrls(html) {
  return extractUrls(
    html,
    /["'\s](\/_next\/static\/[^"'\\\s<>]+)/g,
    (value) => value,
  );
}

function extractUrls(html, pattern, normalize) {
  const urls = new Set();
  for (const match of html.matchAll(pattern)) {
    let value = normalize(match[1]);
    try {
      const url = new URL(value, self.location.origin);
      if (url.origin !== self.location.origin) continue;
      value = url.pathname + url.search;
    } catch {
      continue;
    }
    urls.add(value);
  }
  return urls;
}

async function trimCache(cacheName, limit) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= limit) return;

  await Promise.all(
    keys.slice(0, keys.length - limit).map((key) => cache.delete(key)),
  );
}
