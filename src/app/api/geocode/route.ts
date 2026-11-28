import { NextResponse } from "next/server";

const NOMINATIM_URL = (
  process.env.NOMINATIM_BASE_URL ?? "https://nominatim.openstreetmap.org/search"
).replace(/\/+$/, "");

const USER_AGENT = "KapeWhere/0.1 (area geocode; contact@kapewhere.ph)";
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 100;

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
}

const cache = new Map<string, { expiresAt: number; value: GeocodeHit | null }>();

function remember(key: string, value: GeocodeHit | null) {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value });
}

function shortLabel(item: NominatimItem, fallback: string): string {
  if (item.name?.trim()) return item.name.trim();
  const firstPart = item.display_name?.split(",")[0]?.trim();
  return firstPart || fallback;
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: { name?: string; city?: string; countrycode?: string };
}

interface PhotonResponse {
  features?: PhotonFeature[];
}

const PHOTON_URL = "https://photon.komoot.io/api";

function isWithinPhilippines(lat: number, lng: number): boolean {
  return lat >= 4.4 && lat <= 21.6 && lng >= 116.0 && lng <= 127.0;
}

async function queryNominatim(rawQuery: string): Promise<GeocodeHit | null> {
  const url =
    `${NOMINATIM_URL}?format=jsonv2&countrycodes=ph&limit=1` +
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
  const top = items[0];
  const lat = top?.lat ? Number(top.lat) : Number.NaN;
  const lng = top?.lon ? Number(top.lon) : Number.NaN;
  if (!top || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  return {
    label: shortLabel(top, rawQuery),
    lat,
    lng,
  };
}

async function queryPhoton(rawQuery: string): Promise<GeocodeHit | null> {
  const params = new URLSearchParams({
    q: `${rawQuery}, Philippines`,
    limit: "3",
    lat: "14.5547",
    lon: "121.0244",
  });

  const response = await fetch(`${PHOTON_URL}?${params.toString()}`, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });

  if (!response.ok) {
    throw new Error(`Photon HTTP ${response.status}`);
  }

  const json = (await response.json()) as PhotonResponse;
  for (const feature of json.features ?? []) {
    const coords = feature.geometry?.coordinates;
    const lng = coords?.[0];
    const lat = coords?.[1];
    if (
      typeof lat !== "number" ||
      typeof lng !== "number" ||
      !isWithinPhilippines(lat, lng)
    ) {
      continue;
    }
    const label =
      feature.properties?.name?.trim() ||
      feature.properties?.city?.trim() ||
      rawQuery;
    return { label, lat, lng };
  }
  return null;
}

/**
 * Resolves a Philippine city, neighborhood, or landmark text query to coordinates.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawQuery = searchParams.get("q")?.trim() ?? "";

  if (rawQuery.length < 2 || rawQuery.length > 80) {
    return NextResponse.json(
      { error: "Enter at least 2 characters to search an area." },
      { status: 400 },
    );
  }

  const key = rawQuery.toLowerCase();
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    if (!cached.value) {
      return NextResponse.json(
        { error: `Could not find "${rawQuery}" in the Philippines.` },
        { status: 404 },
      );
    }
    return NextResponse.json(cached.value);
  }

  let resolved: GeocodeHit | null = null;
  let hadProviderError = false;

  try {
    resolved = await queryNominatim(rawQuery);
  } catch {
    hadProviderError = true;
  }

  if (!resolved) {
    try {
      resolved = await queryPhoton(rawQuery);
      hadProviderError = false;
    } catch {
      hadProviderError = hadProviderError && true;
    }
  }

  if (!resolved) {
    if (hadProviderError) {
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
  return NextResponse.json(resolved);
}
