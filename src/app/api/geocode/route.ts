import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";

const GEOCODE_RATE_WINDOW_MS = 60_000;
const GEOCODE_RATE_MAX = 45;
const MAX_GEOCODE_RATE_BUCKETS = 1500;
const geocodeRateBuckets = new Map<string, { count: number; resetAt: number }>();

const SEARCH_TELEMETRY_DEDUPE_MS = 5 * 60_000;
const MAX_TELEMETRY_DEDUPE = 1000;
const recentSearchTelemetry = new Map<string, number>();

function checkGeocodeRateLimit(ip: string): boolean {
  const now = Date.now();
  const current = geocodeRateBuckets.get(ip);
  if (current && current.resetAt > now) {
    if (current.count >= GEOCODE_RATE_MAX) return false;
    current.count += 1;
    return true;
  }
  if (current) geocodeRateBuckets.delete(ip);
  if (geocodeRateBuckets.size >= MAX_GEOCODE_RATE_BUCKETS) {
    const oldest = geocodeRateBuckets.keys().next().value;
    if (oldest) geocodeRateBuckets.delete(oldest);
  }
  geocodeRateBuckets.set(ip, { count: 1, resetAt: now + GEOCODE_RATE_WINDOW_MS });
  return true;
}

function recordSearchEvent(ip: string, query: string, hit: GeocodeHit) {
  const admin = getAdminClient();
  if (!admin) return;

  // Dedupe identical IP + query searches within 5 minutes to prevent cache-hit DB write amplification.
  const now = Date.now();
  const dedupeKey = `${ip}|${query.toLowerCase()}`;
  const expiresAt = recentSearchTelemetry.get(dedupeKey);
  if (expiresAt && expiresAt > now) return;
  if (recentSearchTelemetry.size >= MAX_TELEMETRY_DEDUPE) {
    const oldest = recentSearchTelemetry.keys().next().value;
    if (oldest) recentSearchTelemetry.delete(oldest);
  }
  recentSearchTelemetry.set(dedupeKey, now + SEARCH_TELEMETRY_DEDUPE_MS);

  void admin
    .from("analytics_events")
    .insert({
      event_type: "location_search",
      search_query: query.slice(0, 120),
      location_label: hit.label.slice(0, 120),
      lat: hit.lat,
      lng: hit.lng,
    })
    .then(() => null, () => null);
}

const NOMINATIM_SEARCH_URL = (
  process.env.NOMINATIM_BASE_URL ?? "https://nominatim.openstreetmap.org/search"
).replace(/\/+$/, "");

const NOMINATIM_REVERSE_URL = NOMINATIM_SEARCH_URL.replace(
  /\/search$/,
  "/reverse",
);

const USER_AGENT = "KapeWhere/0.1 (area geocode; contact@kapewhere.ph)";
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 150;

interface GeocodeHit {
  label: string;
  lat: number;
  lng: number;
}

interface NominatimItem {
  lat?: string;
  lon?: string;
  name?: string;
  display_name?: string;
  address?: {
    road?: string;
    neighbourhood?: string;
    suburb?: string;
    quarter?: string;
    village?: string;
    town?: string;
    city?: string;
    municipality?: string;
    county?: string;
    state?: string;
  };
}

interface NominatimReverseResponse {
  error?: string;
  name?: string;
  display_name?: string;
  address?: {
    neighbourhood?: string;
    suburb?: string;
    quarter?: string;
    village?: string;
    town?: string;
    city?: string;
    municipality?: string;
    county?: string;
    state?: string;
    region?: string;
  };
}

const cache = new Map<string, { expiresAt: number; value: GeocodeHit | null }>();

function remember(key: string, value: GeocodeHit | null) {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value });
}

function cleanPlaceName(raw: string | undefined): string {
  if (!raw) return "";
  return raw
    .trim()
    .replace(/^City of\s+/i, "")
    .replace(/\s+City$/i, (match, offset, full) =>
      // Keep "Quezon City" / "Cebu City" / "Taguig City" readable, or trim redundant suffixes only when needed
      /^(Quezon|Cebu|Davao|Iloilo|Baguio|Zamboanga|Pasay|Makati|Taguig|Mandaluyong|Pasig|Parañaque|Muntinlupa|Las Piñas|Valenzuela|Caloocan|Malabon|Navotas|Marikina|San Juan)\s+City$/i.test(
        full,
      )
        ? match
        : "",
    )
    .trim();
}

function shortLabel(item: NominatimItem, fallback: string): string {
  const primary = cleanPlaceName(
    item.name?.trim() ||
      item.address?.road ||
      item.address?.neighbourhood ||
      item.address?.suburb ||
      item.display_name?.split(",")[0]?.trim(),
  );
  const cityContext = cleanPlaceName(
    item.address?.city ||
      item.address?.municipality ||
      item.address?.town ||
      item.address?.state,
  );
  if (
    primary &&
    cityContext &&
    primary.toLowerCase() !== cityContext.toLowerCase() &&
    !primary.toLowerCase().includes(cityContext.toLowerCase())
  ) {
    return `${primary} · ${cityContext}`;
  }
  return primary || cityContext || fallback;
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    name?: string;
    street?: string;
    locality?: string;
    city?: string;
    district?: string;
    county?: string;
    state?: string;
    countrycode?: string;
  };
}

interface PhotonResponse {
  features?: PhotonFeature[];
}

const PHOTON_URL = "https://photon.komoot.io/api";
const PHOTON_REVERSE_URL = "https://photon.komoot.io/reverse";

function isWithinPhilippines(lat: number, lng: number): boolean {
  return lat >= 4.4 && lat <= 21.6 && lng >= 116.0 && lng <= 127.0;
}

function expandPhPlaceQuery(rawQuery: string): string {
  return rawQuery
    .replace(/\bbrgy\.?\b/gi, "Barangay")
    .replace(/\bbgy\.?\b/gi, "Barangay")
    .replace(/\bsubd\.?\b/gi, "Subdivision")
    .replace(/\bvill\.?\b/gi, "Village")
    .replace(/\bave\.?\b/gi, "Avenue")
    .replace(/\bblvd\.?\b/gi, "Boulevard")
    .replace(/\bst\.?\b/gi, "Street")
    .replace(/\brd\.?\b/gi, "Road")
    .replace(/\bhwy\.?\b/gi, "Highway")
    .replace(/\s+/g, " ")
    .trim();
}

async function queryNominatimOnce(rawQuery: string): Promise<GeocodeHit | null> {
  const url =
    `${NOMINATIM_SEARCH_URL}?format=jsonv2&countrycodes=ph&addressdetails=1&limit=5` +
    `&q=${encodeURIComponent(rawQuery)}`;

  const response = await fetch(url, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(7500),
  });

  if (!response.ok) {
    throw new Error(`Nominatim HTTP ${response.status}`);
  }

  const items = (await response.json()) as NominatimItem[];
  for (const item of items) {
    const lat = item?.lat ? Number(item.lat) : Number.NaN;
    const lng = item?.lon ? Number(item.lon) : Number.NaN;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !isWithinPhilippines(lat, lng)) {
      continue;
    }
    return {
      label: shortLabel(item, rawQuery),
      lat,
      lng,
    };
  }

  return null;
}

async function queryNominatim(rawQuery: string): Promise<GeocodeHit | null> {
  const direct = await queryNominatimOnce(rawQuery);
  if (direct) return direct;

  const expanded = expandPhPlaceQuery(rawQuery);
  if (expanded.toLowerCase() !== rawQuery.toLowerCase()) {
    return queryNominatimOnce(expanded);
  }

  return null;
}

async function queryPhoton(
  rawQuery: string,
  near?: { lat: number; lng: number } | null,
): Promise<GeocodeHit | null> {
  const expanded = expandPhPlaceQuery(rawQuery);
  const queryWithCountry = /\bphilippines\b/i.test(expanded)
    ? expanded
    : `${expanded}, Philippines`;

  const params = new URLSearchParams({
    q: queryWithCountry,
    limit: "8",
  });
  if (near) {
    params.set("lat", near.lat.toFixed(4));
    params.set("lon", near.lng.toFixed(4));
  }

  const response = await fetch(`${PHOTON_URL}?${params.toString()}`, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(5500),
  });

  if (!response.ok) {
    throw new Error(`Photon HTTP ${response.status}`);
  }

  const json = (await response.json()) as PhotonResponse;
  for (const feature of json.features ?? []) {
    const coords = feature.geometry?.coordinates;
    const lng = coords?.[0];
    const lat = coords?.[1];
    const cc = feature.properties?.countrycode?.toUpperCase();
    if (
      typeof lat !== "number" ||
      typeof lng !== "number" ||
      (cc && cc !== "PH") ||
      !isWithinPhilippines(lat, lng)
    ) {
      continue;
    }
    const primary = cleanPlaceName(
      feature.properties?.name ||
        feature.properties?.street ||
        feature.properties?.locality ||
        feature.properties?.district,
    );
    const cityContext = cleanPlaceName(
      feature.properties?.city ||
        feature.properties?.county ||
        feature.properties?.state,
    );
    const label =
      primary &&
      cityContext &&
      primary.toLowerCase() !== cityContext.toLowerCase() &&
      !primary.toLowerCase().includes(cityContext.toLowerCase())
        ? `${primary} · ${cityContext}`
        : primary || cityContext || rawQuery;
    return { label, lat, lng };
  }
  return null;
}

async function reverseNominatim(
  lat: number,
  lng: number,
): Promise<GeocodeHit | null> {
  const url = `${NOMINATIM_REVERSE_URL}?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=16&addressdetails=1`;

  const response = await fetch(url, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(6500),
  });

  if (!response.ok) {
    throw new Error(`Nominatim reverse HTTP ${response.status}`);
  }

  const data = (await response.json()) as NominatimReverseResponse;
  if (data.error) return null;

  const addr = data.address;
  const localArea = cleanPlaceName(
    addr?.neighbourhood || addr?.quarter || addr?.suburb || addr?.village,
  );
  const cityOrTown = cleanPlaceName(
    addr?.city || addr?.municipality || addr?.town,
  );
  const provinceOrState = cleanPlaceName(addr?.state || addr?.county);

  const label =
    localArea &&
    cityOrTown &&
    localArea.toLowerCase() !== cityOrTown.toLowerCase()
      ? `${localArea} · ${cityOrTown}`
      : cityOrTown &&
          provinceOrState &&
          cityOrTown.toLowerCase() !== provinceOrState.toLowerCase()
        ? `${cityOrTown} · ${provinceOrState}`
        : localArea || cityOrTown || provinceOrState || cleanPlaceName(data.name);

  if (!label) return null;
  return { label, lat, lng };
}

async function reversePhoton(
  lat: number,
  lng: number,
): Promise<GeocodeHit | null> {
  const url = `${PHOTON_REVERSE_URL}?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`;

  const response = await fetch(url, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });

  if (!response.ok) {
    throw new Error(`Photon reverse HTTP ${response.status}`);
  }

  const json = (await response.json()) as PhotonResponse;
  const props = json.features?.[0]?.properties;
  if (!props) return null;

  const city = cleanPlaceName(props.city || props.district || props.name);
  const state = cleanPlaceName(props.state || props.county);
  const label =
    city && state && city.toLowerCase() !== state.toLowerCase()
      ? `${city} · ${state}`
      : city || state;

  if (!label) return null;
  return { label, lat, lng };
}

/**
 * Resolves a Philippine city/landmark text query (`?q=...`) or reverse-geocodes
 * GPS coordinates (`?lat=...&lng=...`) into a readable local label.
 */
export async function GET(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local";

  if (!checkGeocodeRateLimit(ip)) {
    return NextResponse.json(
      { error: "Too many location lookups. Please wait a moment and try again." },
      { status: 429 },
    );
  }

  const { searchParams } = new URL(request.url);
  const skipTelemetry = searchParams.get("track") === "0";
  const rawLat = searchParams.get("lat");
  const rawLng = searchParams.get("lng");

  if (rawLat !== null && rawLng !== null) {
    const trimmedLat = rawLat.trim();
    const trimmedLng = rawLng.trim();
    const lat = trimmedLat ? Number(trimmedLat) : Number.NaN;
    const lng = trimmedLng ? Number(trimmedLng) : Number.NaN;
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return NextResponse.json(
        { error: "Invalid coordinates." },
        { status: 400 },
      );
    }

    const revKey = `rev:${lat.toFixed(3)}:${lng.toFixed(3)}`;
    const cachedRev = cache.get(revKey);
    if (cachedRev && cachedRev.expiresAt > Date.now() && cachedRev.value) {
      return NextResponse.json(cachedRev.value);
    }

    let revHit: GeocodeHit | null = null;
    try {
      revHit = await reverseNominatim(lat, lng);
    } catch {
      // Fall back to Photon reverse below.
    }

    if (!revHit) {
      try {
        revHit = await reversePhoton(lat, lng);
      } catch {
        // Return uncached fallback label below.
      }
    }

    if (revHit) {
      remember(revKey, revHit);
      return NextResponse.json(revHit, {
        headers: { "Cache-Control": "public, max-age=300" },
      });
    }

    return NextResponse.json(
      { label: "Near your location", lat, lng },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const rawQuery = searchParams.get("q")?.trim() ?? "";

  if (rawQuery.length < 2) {
    return NextResponse.json(
      { error: "Enter at least 2 characters to search an area." },
      { status: 400 },
    );
  }
  if (rawQuery.length > 180) {
    return NextResponse.json(
      { error: "Location search is too long (maximum 180 characters)." },
      { status: 400 },
    );
  }

  const rawNearLat = searchParams.get("nearLat")?.trim();
  const rawNearLng = searchParams.get("nearLng")?.trim();
  const nearLat = rawNearLat ? Number(rawNearLat) : Number.NaN;
  const nearLng = rawNearLng ? Number(rawNearLng) : Number.NaN;
  const nearBias =
    Number.isFinite(nearLat) &&
    Number.isFinite(nearLng) &&
    isWithinPhilippines(nearLat, nearLng)
      ? { lat: nearLat, lng: nearLng }
      : null;

  const key = nearBias
    ? `fwd:${rawQuery.toLowerCase()}:${nearBias.lat.toFixed(1)}:${nearBias.lng.toFixed(1)}`
    : `fwd:${rawQuery.toLowerCase()}`;
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    if (!cached.value) {
      return NextResponse.json(
        { error: `Could not find "${rawQuery}" in the Philippines.` },
        { status: 404 },
      );
    }
    if (!skipTelemetry) {
      recordSearchEvent(ip, rawQuery, cached.value);
    }
    return NextResponse.json(cached.value, {
      headers: { "Cache-Control": "public, max-age=300" },
    });
  }

  let resolved: GeocodeHit | null = null;
  let nominatimErrored = false;
  let photonErrored = false;

  try {
    resolved = await queryNominatim(rawQuery);
  } catch {
    nominatimErrored = true;
  }

  if (!resolved) {
    try {
      resolved = await queryPhoton(rawQuery, nearBias);
    } catch {
      photonErrored = true;
    }
  }

  if (!resolved) {
    if (nominatimErrored || photonErrored) {
      return NextResponse.json(
        {
          error:
            "Area lookup timed out. Try picking an area or dragging the map.",
        },
        { status: 504 },
      );
    }
    remember(key, null);
    return NextResponse.json(
      { error: `Could not find "${rawQuery}" in the Philippines.` },
      { status: 404 },
    );
  }

  remember(key, resolved);
  if (!skipTelemetry) {
    recordSearchEvent(ip, rawQuery, resolved);
  }
  return NextResponse.json(resolved, {
    headers: { "Cache-Control": "public, max-age=300" },
  });
}
