import { NextResponse } from "next/server";

import { distanceKm } from "@/lib/cafes";
import type { NearbyCafe } from "@/lib/nearby";

const NOMINATIM_URL = (
  process.env.NOMINATIM_BASE_URL ?? "https://nominatim.openstreetmap.org/search"
).replace(/\/+$/, "");

const OVERPASS_ENDPOINTS = (
  process.env.OVERPASS_BASE_URL
    ? [process.env.OVERPASS_BASE_URL]
    : [
        "https://overpass-api.de/api/interpreter",
        "https://overpass.kumi.systems/api/interpreter",
      ]
).map((url) => url.replace(/\/+$/, ""));

const USER_AGENT = "KapeWhere/0.1 (nearby cafe discovery; contact@kapewhere.ph)";
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 150;
const MAX_RESULTS = 50;

const cache = new Map<string, { expiresAt: number; value: NearbyCafe[] }>();

interface NominatimAddress {
  road?: string;
  house_number?: string;
  neighbourhood?: string;
  quarter?: string;
  suburb?: string;
  village?: string;
  town?: string;
  city?: string;
  municipality?: string;
  state?: string;
}

interface NominatimResult {
  osm_type?: string;
  osm_id?: number;
  lat?: string;
  lon?: string;
  name?: string;
  address?: NominatimAddress;
  extratags?: Record<string, string>;
}

interface OverpassElement {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements?: OverpassElement[];
}

function parseCoordinate(
  raw: string | null,
  min: number,
  max: number,
): number | null {
  if (!raw || !raw.trim()) return null;
  const parsed = Number(raw.trim());
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return null;
  return parsed;
}

function parseRadiusKm(raw: string | null): number {
  if (raw === null || raw.trim() === "") return 5;
  const parsed = Number(raw.trim());
  if (!Number.isFinite(parsed)) return 5;
  return Math.min(10, Math.max(1, Math.round(parsed)));
}

function cacheKey(lat: number, lng: number, radiusKm: number): string {
  return `${lat.toFixed(3)}:${lng.toFixed(3)}:${radiusKm}`;
}

function remember(key: string, value: NearbyCafe[]) {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value });
}

function boundingBox(lat: number, lng: number, radiusKm: number) {
  const dLat = radiusKm / 111.32;
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const dLng = radiusKm / (111.32 * cosLat);
  return {
    south: Number((lat - dLat).toFixed(5)),
    west: Number((lng - dLng).toFixed(5)),
    north: Number((lat + dLat).toFixed(5)),
    east: Number((lng + dLng).toFixed(5)),
  };
}

function safeUrl(candidate: string | undefined): string | null {
  if (!candidate) return null;
  const trimmed = candidate.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  try {
    const url = new URL(
      /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
    );
    if (
      (url.protocol === "http:" || url.protocol === "https:") &&
      !url.username &&
      !url.password &&
      url.hostname.includes(".")
    ) {
      return url.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function normalizeSocialUrl(
  raw: string | undefined,
  platform: "facebook" | "instagram",
): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/^https?:\/\//i.test(trimmed) || trimmed.includes("/")) {
    return safeUrl(trimmed);
  }

  const handle = trimmed.replace(/^@+/, "");
  if (
    platform === "instagram" &&
    /^[A-Za-z0-9._]{1,60}$/.test(handle) &&
    !handle.endsWith(".com")
  ) {
    return `https://www.instagram.com/${encodeURIComponent(handle)}/`;
  }
  if (
    platform === "facebook" &&
    /^[A-Za-z0-9._-]{1,100}$/.test(handle) &&
    !handle.endsWith(".com")
  ) {
    return `https://www.facebook.com/${encodeURIComponent(handle)}`;
  }

  return safeUrl(trimmed);
}

function formatWifiTag(tags: Record<string, string> | undefined): string | null {
  const raw = tags?.internet_access;
  if (!raw) return null;
  if (raw === "wlan" || raw === "yes") return "OSM lists wifi";
  if (raw === "no") return "OSM lists no wifi";
  return null;
}

function formatWifiFee(tags: Record<string, string> | undefined): string | null {
  const raw = tags?.["internet_access:fee"]?.trim();
  if (!raw) return null;
  if (raw === "no") return "Free";
  if (raw === "yes") return "Paid";
  if (raw === "customers") return "Customers only";
  return raw;
}

function parseOsmBoolean(
  tags: Record<string, string> | undefined,
  key: string,
): boolean | null {
  const raw = tags?.[key]?.trim().toLowerCase();
  if (raw === "yes" || raw === "true") return true;
  if (raw === "no" || raw === "false") return false;
  return null;
}

function parseCuisine(tags: Record<string, string> | undefined): string[] {
  const raw = tags?.cuisine;
  if (!raw) return [];
  return raw
    .split(";")
    .map((item) => item.trim().replaceAll("_", " "))
    .filter(Boolean)
    .slice(0, 6);
}

function extractPhone(tags: Record<string, string> | undefined): string | null {
  const raw = tags?.phone || tags?.["contact:phone"];
  return raw?.trim() || null;
}

function extractWebsite(tags: Record<string, string> | undefined): string | null {
  if (!tags) return null;
  const candidates: Array<string | null> = [
    normalizeSocialUrl(tags["contact:facebook"], "facebook"),
    normalizeSocialUrl(tags.facebook, "facebook"),
    normalizeSocialUrl(tags["contact:instagram"], "instagram"),
    normalizeSocialUrl(tags.instagram, "instagram"),
    safeUrl(tags.website),
    safeUrl(tags["contact:website"]),
  ];
  return candidates.find((url): url is string => url !== null) ?? null;
}

function extractOsmImage(tags: Record<string, string> | undefined): string | null {
  const raw = tags?.image || tags?.["image:interior"] || tags?.["contact:image"];
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^File:/i.test(trimmed)) return trimmed;
  return safeUrl(trimmed);
}

function extractWikimediaCommons(
  tags: Record<string, string> | undefined,
): string | null {
  const raw = tags?.wikimedia_commons?.trim();
  if (!raw) return null;
  return raw.slice(0, 240);
}

function extractWikidataId(tags: Record<string, string> | undefined): string | null {
  const raw = tags?.wikidata?.trim();
  if (!raw || !/^Q\d+$/i.test(raw)) return null;
  return raw.toUpperCase();
}

function formatNominatimAddress(
  addr: NominatimAddress | undefined,
  lat: number,
  lng: number,
): string {
  if (!addr) return `Near ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  const streetLine = [addr.house_number, addr.road].filter(Boolean).join(" ");
  const area =
    addr.neighbourhood || addr.quarter || addr.suburb || addr.village || "";
  const full = [streetLine, area].filter(Boolean).join(", ");
  return full || `Near ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}

function formatOverpassAddress(
  tags: Record<string, string>,
  lat: number,
  lng: number,
): string {
  const streetLine = [tags["addr:housenumber"], tags["addr:street"]]
    .filter(Boolean)
    .join(" ");
  const area =
    tags["addr:suburb"] ||
    tags["addr:barangay"] ||
    tags["addr:quarter"] ||
    tags["addr:neighbourhood"] ||
    "";
  const full = [streetLine, area].filter(Boolean).join(", ");
  if (full) return full;
  if (tags["addr:full"]) return tags["addr:full"];
  return `Near ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}

async function fetchFromNominatim(
  lat: number,
  lng: number,
  radiusKm: number,
): Promise<NearbyCafe[]> {
  const { south, west, north, east } = boundingBox(lat, lng, radiusKm);
  const params = new URLSearchParams({
    amenity: "cafe",
    format: "jsonv2",
    addressdetails: "1",
    extratags: "1",
    bounded: "1",
    viewbox: `${west},${north},${east},${south}`,
    limit: "40",
  });

  const response = await fetch(`${NOMINATIM_URL}?${params.toString()}`, {
    headers: {
      accept: "application/json",
      "user-agent": USER_AGENT,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });

  if (!response.ok) {
    throw new Error(`Nominatim returned HTTP ${response.status}`);
  }

  const rows = (await response.json()) as NominatimResult[];
  const results: NearbyCafe[] = [];

  for (const row of rows) {
    const name = row.name?.trim();
    const elLat = Number(row.lat);
    const elLng = Number(row.lon);
    if (!name || !Number.isFinite(elLat) || !Number.isFinite(elLng)) continue;

    results.push({
      id: `osm:${row.osm_type ?? "node"}/${row.osm_id ?? `${elLat}:${elLng}`}`,
      name,
      lat: elLat,
      lng: elLng,
      address: formatNominatimAddress(row.address, elLat, elLng),
      city:
        row.address?.city ||
        row.address?.municipality ||
        row.address?.town ||
        row.address?.state ||
        "",
      openingHours: row.extratags?.opening_hours?.trim() || null,
      wifiTag: formatWifiTag(row.extratags),
      wifiFee: formatWifiFee(row.extratags),
      aircon: parseOsmBoolean(row.extratags, "air_conditioning"),
      outdoorSeating: parseOsmBoolean(row.extratags, "outdoor_seating"),
      phone: extractPhone(row.extratags),
      cuisine: parseCuisine(row.extratags),
      website: extractWebsite(row.extratags),
      osmImage: extractOsmImage(row.extratags),
      wikimediaCommons: extractWikimediaCommons(row.extratags),
      wikidataId: extractWikidataId(row.extratags),
    });
  }

  return results;
}

async function fetchFromOverpass(
  lat: number,
  lng: number,
  radiusKm: number,
): Promise<NearbyCafe[]> {
  const { south, west, north, east } = boundingBox(lat, lng, radiusKm);
  const query = `[out:json][timeout:8][bbox:${south},${west},${north},${east}];(nw[amenity=cafe];nw[shop=coffee];);out center tags 60;`;

  let lastError: unknown = null;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "content-type": "application/x-www-form-urlencoded; charset=UTF-8",
          accept: "application/json",
          "user-agent": USER_AGENT,
        },
        body: new URLSearchParams({ data: query }).toString(),
        cache: "no-store",
        signal: AbortSignal.timeout(9_000),
      });

      if (!response.ok) {
        lastError = new Error(`Overpass returned HTTP ${response.status}`);
        continue;
      }

      const data = (await response.json()) as OverpassResponse;
      const results: NearbyCafe[] = [];

      for (const element of data.elements ?? []) {
        const tags = element.tags ?? {};
        const name = tags.name?.trim();
        const elLat = element.lat ?? element.center?.lat;
        const elLng = element.lon ?? element.center?.lon;
        if (!name || elLat === undefined || elLng === undefined) continue;

        results.push({
          id: `osm:${element.type}/${element.id}`,
          name,
          lat: elLat,
          lng: elLng,
          address: formatOverpassAddress(tags, elLat, elLng),
          city:
            tags["addr:city"] ||
            tags["addr:municipality"] ||
            tags["addr:town"] ||
            tags["addr:province"] ||
            "",
          openingHours: tags.opening_hours?.trim() || null,
          wifiTag: formatWifiTag(tags),
          wifiFee: formatWifiFee(tags),
          aircon: parseOsmBoolean(tags, "air_conditioning"),
          outdoorSeating: parseOsmBoolean(tags, "outdoor_seating"),
          phone: extractPhone(tags),
          cuisine: parseCuisine(tags),
          website: extractWebsite(tags),
          osmImage: extractOsmImage(tags),
          wikimediaCommons: extractWikimediaCommons(tags),
          wikidataId: extractWikidataId(tags),
        });
      }

      return results;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError ?? new Error("Overpass request failed");
}

function dedupeAndSort(
  items: NearbyCafe[],
  origin: { lat: number; lng: number },
  radiusKm: number,
): NearbyCafe[] {
  const seen = new Set<string>();
  const filtered: NearbyCafe[] = [];

  for (const item of items) {
    if (distanceKm(origin, item) > radiusKm) continue;
    const dedupeKey = `${item.name.toLowerCase()}:${item.lat.toFixed(4)}:${item.lng.toFixed(4)}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    filtered.push(item);
  }

  filtered.sort((a, b) => distanceKm(origin, a) - distanceKm(origin, b));
  return filtered.slice(0, MAX_RESULTS);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lat = parseCoordinate(searchParams.get("lat"), -90, 90);
  const lng = parseCoordinate(searchParams.get("lng"), -180, 180);
  const radiusKm = parseRadiusKm(searchParams.get("radiusKm"));

  if (lat === null || lng === null) {
    return NextResponse.json(
      { error: "Provide valid `lat` and `lng` query parameters.", cafes: [] },
      { status: 400 },
    );
  }

  const key = cacheKey(lat, lng, radiusKm);
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json(
      { cafes: cached.value, cached: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  if (cached) cache.delete(key);

  const origin = { lat, lng };

  try {
    let raw: NearbyCafe[];
    try {
      raw = await fetchFromNominatim(lat, lng, radiusKm);
    } catch (nominatimError) {
      console.warn(
        "Nominatim nearby lookup failed, trying Overpass fallback",
        nominatimError,
      );
      raw = await fetchFromOverpass(lat, lng, radiusKm);
    }

    const normalized = dedupeAndSort(raw, origin, radiusKm);
    remember(key, normalized);

    return NextResponse.json(
      { cafes: normalized, cached: false },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Could not load nearby OSM cafes", error);
    return NextResponse.json(
      {
        error: "Could not reach OpenStreetMap right now. Try again shortly.",
        cafes: [],
      },
      { status: 502 },
    );
  }
}
