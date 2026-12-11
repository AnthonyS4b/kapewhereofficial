import { NextResponse } from "next/server";

import { distanceKm, hasValidCoordinates } from "@/lib/cafes";
import { areLikelySameCafeName, type NearbyCafe } from "@/lib/nearby";

const NOMINATIM_URL = (
  process.env.NOMINATIM_BASE_URL ?? "https://nominatim.openstreetmap.org/search"
).replace(/\/+$/, "");

const PHOTON_URL = "https://photon.komoot.io/api";

const OVERPASS_ENDPOINTS = (
  process.env.OVERPASS_BASE_URL
    ? [process.env.OVERPASS_BASE_URL]
    : [
        "https://overpass.openstreetmap.fr/api/interpreter",
        "https://overpass-api.de/api/interpreter",
        "https://lz4.overpass-api.de/api/interpreter",
      ]
).map((url) => url.replace(/\/+$/, ""));

const USER_AGENT = "KapeWhere/0.2 (nearby cafe discovery; contact@kapewhere.ph)";
const CACHE_TTL_MS = 10 * 60 * 1000;
const FALLBACK_CACHE_TTL_MS = 3 * 60 * 1000;
const MAX_CACHE_ENTRIES = 250;
const MAX_RESULTS = 250;
const MAX_RADIUS_KM = 15;
const SPARSE_OVERPASS_THRESHOLD = 20;

const NEARBY_RATE_WINDOW_MS = 60_000;
const NEARBY_RATE_MAX = 60;
const MAX_RATE_BUCKETS = 1500;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

interface CacheEntry {
  expiresAt: number;
  value: NearbyCafe[];
  truncated: boolean;
  latKey: string;
  lngKey: string;
  radiusKm: number;
  source: "overpass" | "overpass+photon" | "fallback";
}

const cache = new Map<string, CacheEntry>();
const inFlight = new Map<
  string,
  Promise<{
    cafes: NearbyCafe[];
    source: CacheEntry["source"];
    truncated: boolean;
  }>
>();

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
  class?: string;
  type?: string;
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

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    osm_type?: string;
    osm_id?: number;
    osm_key?: string;
    osm_value?: string;
    name?: string;
    housenumber?: string;
    street?: string;
    district?: string;
    locality?: string;
    city?: string;
    county?: string;
    state?: string;
  };
}

interface PhotonResponse {
  features?: PhotonFeature[];
}

const COFFEE_NAME_PATTERN =
  /\b(kape|kapehan|caf[eé]|coffee|espresso|roast(?:er|ery|ers)?|barista|matcha|cold\s*brew|pour[\s-]?over|kopi|caffeine|latte|cappuccino|americano|mccaf[eé]|tea\s*house|teahouse)\b/i;

const COFFEE_CUISINE_PATTERN =
  /\b(coffee|coffee_shop|coffee shop|cafe|caf[eé]|espresso|kape|matcha)\b/i;

const EXCLUDED_AMENITIES = new Set([
  "internet_cafe",
  "vending_machine",
  "fuel",
  "bank",
  "atm",
  "pharmacy",
  "hospital",
  "clinic",
  "doctors",
  "dentist",
  "school",
  "university",
  "college",
  "kindergarten",
  "parking",
  "toilets",
  "place_of_worship",
  "police",
  "fire_station",
  "post_office",
  "car_wash",
  "charging_station",
  "marketplace",
  "nightclub",
  "casino",
  "gambling",
]);

const EXCLUDED_SHOPS = new Set([
  "convenience",
  "supermarket",
  "grocery",
  "department_store",
  "mall",
  "hardware",
  "clothes",
  "electronics",
  "mobile_phone",
  "computer",
  "car",
  "car_repair",
  "motorcycle",
  "chemist",
  "pharmacy",
  "laundry",
  "dry_cleaning",
  "hairdresser",
  "beauty",
  "alcohol",
  "tobacco",
  "pet",
  "furniture",
  "variety_store",
  "wholesale",
  "gas",
]);

const ALLOWED_DRINK_COFFEE_AMENITIES = new Set([
  "cafe",
  "restaurant",
  "fast_food",
  "ice_cream",
  "bar",
  "food_court",
  "coworking_space",
]);

const ALLOWED_DRINK_COFFEE_SHOPS = new Set([
  "coffee",
  "bakery",
  "pastry",
  "tea",
  "confectionery",
  "beverages",
  "books",
  "chocolate",
  "deli",
]);

const EXCLUDED_NAME_PATTERN =
  /\b(internet\s*caf[eé]|cyber\s*caf[eé]|net\s*caf[eé]|pisonet|computer\s*shop|compshop|gaming\s*caf[eé]|esports|car\s*wash|laundry\s*shop|water\s*refilling|sari[\s-]?sari)\b/i;

const EXCLUDED_NON_COFFEE_CHAINS =
  /\b(7[\s-]?eleven|7-11|uncle\s*john'?s|ministop|alfamart|lawson|family\s*mart|allday\s*convenience|jollibee|kfc|chowking|mang\s*inasal|burger\s*king|wendy'?s|greenwich|pizza\s*hut|shakey'?s|popeyes|bonchon|kenny\s*rogers|andok'?s|chooks[\s-]?to[\s-]?go|baliwag|mercury\s*drug|puregold|watsons|savemore|robinsons\s*supermarket|sm\s*supermarket)\b/i;

const MCDONALDS_PATTERN = /\bmcdonald'?s\b/i;
const MCCAFE_PATTERN = /\bmccaf[eé]\b/i;

function checkNearbyRateLimit(ip: string): boolean {
  const now = Date.now();
  const current = rateBuckets.get(ip);
  if (current && current.resetAt > now) {
    if (current.count >= NEARBY_RATE_MAX) return false;
    current.count += 1;
    return true;
  }
  if (current) rateBuckets.delete(ip);
  if (rateBuckets.size >= MAX_RATE_BUCKETS) {
    const oldest = rateBuckets.keys().next().value;
    if (oldest) rateBuckets.delete(oldest);
  }
  rateBuckets.set(ip, { count: 1, resetAt: now + NEARBY_RATE_WINDOW_MS });
  return true;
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
  return Math.min(MAX_RADIUS_KM, Math.max(1, Math.round(parsed)));
}

function coordTile(value: number): string {
  return value.toFixed(3);
}

function cacheKey(lat: number, lng: number, radiusKm: number): string {
  return `${coordTile(lat)}:${coordTile(lng)}:${radiusKm}`;
}

function remember(
  key: string,
  entry: Omit<CacheEntry, "expiresAt">,
  ttlMs: number,
) {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { ...entry, expiresAt: Date.now() + ttlMs });
}

function findReusableLargerRadiusCache(
  lat: number,
  lng: number,
  radiusKm: number,
): CacheEntry | null {
  const now = Date.now();
  const targetLat = coordTile(lat);
  const targetLng = coordTile(lng);

  let best: CacheEntry | null = null;
  for (const entry of cache.values()) {
    if (entry.expiresAt <= now) continue;
    if (entry.truncated) continue;
    if (entry.latKey !== targetLat || entry.lngKey !== targetLng) continue;
    if (entry.radiusKm <= radiusKm) continue;
    if (!best || entry.radiusKm < best.radiusKm) {
      best = entry;
    }
  }
  return best;
}

function boundingBox(lat: number, lng: number, radiusKm: number) {
  const dLat = radiusKm / 111.32;
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const dLng = radiusKm / (111.32 * cosLat);
  return {
    south: Number(Math.max(-90, lat - dLat).toFixed(5)),
    west: Number(Math.max(-180, lng - dLng).toFixed(5)),
    north: Number(Math.min(90, lat + dLat).toFixed(5)),
    east: Number(Math.min(180, lng + dLng).toFixed(5)),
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
  const raw = tags?.internet_access?.trim().toLowerCase();
  if (!raw) return null;
  if (raw === "wlan" || raw === "yes" || raw === "wifi") {
    return "OSM lists wifi";
  }
  if (raw === "no") return "OSM lists no wifi";
  return null;
}

function formatWifiFee(tags: Record<string, string> | undefined): string | null {
  const raw = tags?.["internet_access:fee"]?.trim().toLowerCase();
  if (!raw) return null;
  if (raw === "no") return "Free";
  if (raw === "yes") return "Paid";
  if (raw === "customers") return "Customers only";
  return tags?.["internet_access:fee"]?.trim() ?? null;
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
  const items = raw
    .split(/[;,]/)
    .map((item) => item.trim().replaceAll("_", " "))
    .filter(Boolean);
  return Array.from(new Set(items)).slice(0, 6);
}

function extractPhone(tags: Record<string, string> | undefined): string | null {
  const raw =
    tags?.phone ||
    tags?.["contact:phone"] ||
    tags?.["contact:mobile"] ||
    tags?.mobile;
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
    safeUrl(tags.url),
  ];
  return candidates.find((url): url is string => url !== null) ?? null;
}

function extractOsmImage(tags: Record<string, string> | undefined): string | null {
  const raw =
    tags?.image || tags?.["image:interior"] || tags?.["contact:image"];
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

function extractWikidataId(
  tags: Record<string, string> | undefined,
): string | null {
  const raw = tags?.wikidata?.trim();
  if (!raw || !/^Q\d+$/i.test(raw)) return null;
  return raw.toUpperCase();
}

function isPlaceholderAddress(address: string): boolean {
  return !address.trim() || /^Near\s+-?\d+\.\d+,\s*-?\d+\.\d+$/i.test(address.trim());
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
  const streetLine = [
    tags["addr:unit"],
    tags["addr:housenumber"],
    tags["addr:street"],
  ]
    .filter(Boolean)
    .join(" ");
  const place = tags["addr:place"] || tags["addr:housename"] || "";
  const area =
    tags["addr:suburb"] ||
    tags["addr:barangay"] ||
    tags["addr:quarter"] ||
    tags["addr:neighbourhood"] ||
    tags["addr:district"] ||
    "";
  const parts = [streetLine || place, area].filter(Boolean);
  const full = Array.from(new Set(parts)).join(", ");
  if (full) return full;
  if (tags["addr:full"]?.trim()) return tags["addr:full"].trim();
  if (tags.branch?.trim()) return tags.branch.trim();
  return `Near ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}

function formatPhotonAddress(
  props: NonNullable<PhotonFeature["properties"]>,
  lat: number,
  lng: number,
): string {
  const streetLine = [props.housenumber, props.street].filter(Boolean).join(" ");
  const area = props.district || props.locality || "";
  const full = [streetLine, area].filter(Boolean).join(", ");
  return full || `Near ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}

function isDisusedOrClosed(tags: Record<string, string>): boolean {
  return Boolean(
    tags.disused === "yes" ||
      tags.abandoned === "yes" ||
      tags["disused:amenity"] ||
      tags["abandoned:amenity"] ||
      tags["was:amenity"] ||
      tags["demolished:amenity"] ||
      tags["construction:amenity"] ||
      tags["disused:shop"] ||
      tags["abandoned:shop"],
  );
}

function isExcludedBusinessName(name: string): boolean {
  if (EXCLUDED_NAME_PATTERN.test(name)) return true;
  if (EXCLUDED_NON_COFFEE_CHAINS.test(name)) return true;
  if (MCDONALDS_PATTERN.test(name) && !MCCAFE_PATTERN.test(name)) return true;
  return false;
}

function extractBestOsmName(
  tags: Record<string, string>,
  isExplicitCafeTag: boolean,
): string | null {
  const primary =
    tags.name?.trim() ||
    tags["name:en"]?.trim() ||
    tags["name:tl"]?.trim() ||
    tags.short_name?.trim() ||
    tags.official_name?.trim();
  if (primary) return primary;

  if (isExplicitCafeTag) {
    const fallback = tags.brand?.trim() || tags.operator?.trim();
    if (fallback) return fallback;
  }

  return null;
}

/**
 * Evaluates raw OSM tags to determine whether a mapped POI is genuinely a
 * coffee shop, cafe, specialty roaster, or cafe-bakery/tea spot — including
 * small independent & local Filipino shops while filtering out false positives.
 */
function shouldIncludeOsmCafe(
  tags: Record<string, string>,
): { include: boolean; name: string | null } {
  if (isDisusedOrClosed(tags)) return { include: false, name: null };

  const amenity = tags.amenity?.trim().toLowerCase() ?? "";
  const shop = tags.shop?.trim().toLowerCase() ?? "";
  const craft = tags.craft?.trim().toLowerCase() ?? "";
  const cuisine = tags.cuisine?.trim() ?? "";
  const cafeFlag = tags.cafe?.trim().toLowerCase() === "yes";
  const drinkCoffee = tags["drink:coffee"]?.trim().toLowerCase() === "yes";

  if (amenity && EXCLUDED_AMENITIES.has(amenity)) {
    return { include: false, name: null };
  }

  const isExplicitCafeTag =
    amenity === "cafe" || shop === "coffee" || craft === "coffee_roaster";

  // Reject convenience stores, supermarkets, drugstores, etc. unless explicitly a cafe.
  if (shop && EXCLUDED_SHOPS.has(shop) && !isExplicitCafeTag && !cafeFlag) {
    return { include: false, name: null };
  }

  // Exclude beer breweries unless explicitly coffee/cafe.
  if (
    (craft === "brewery" ||
      tags.microbrewery?.toLowerCase() === "yes" ||
      amenity === "pub") &&
    !isExplicitCafeTag &&
    !cafeFlag &&
    !COFFEE_CUISINE_PATTERN.test(cuisine)
  ) {
    return { include: false, name: null };
  }

  const name = extractBestOsmName(tags, isExplicitCafeTag);
  if (!name) return { include: false, name: null };
  if (isExcludedBusinessName(name)) return { include: false, name: null };

  // 1. Explicit coffee / cafe / roaster tags.
  if (isExplicitCafeTag) {
    return { include: true, name };
  }

  // 2. Explicit `cafe=yes` (e.g., bookshop-cafes, bakery-cafes, studio cafes).
  if (cafeFlag) {
    return { include: true, name };
  }

  // 3. Explicit coffee/cafe/matcha cuisine on food/drink venues.
  if (COFFEE_CUISINE_PATTERN.test(cuisine)) {
    return { include: true, name };
  }

  // 4. `shop=tea` that serves coffee, matcha, or operates as a tea house / cafe.
  if (shop === "tea") {
    if (drinkCoffee || COFFEE_NAME_PATTERN.test(name)) {
      return { include: true, name };
    }
    return { include: false, name: null };
  }

  // 5. `drink:coffee=yes` on legitimate food/drink/bookshop venues.
  if (
    drinkCoffee &&
    ((amenity && ALLOWED_DRINK_COFFEE_AMENITIES.has(amenity)) ||
      (shop && ALLOWED_DRINK_COFFEE_SHOPS.has(shop)))
  ) {
    return { include: true, name };
  }

  // 6. Small & newly mapped local coffee shops tagged under food/bakery/beverage types.
  if (
    ((amenity && ALLOWED_DRINK_COFFEE_AMENITIES.has(amenity)) ||
      (shop && ALLOWED_DRINK_COFFEE_SHOPS.has(shop))) &&
    COFFEE_NAME_PATTERN.test(name)
  ) {
    return { include: true, name };
  }

  return { include: false, name: null };
}

function buildOverpassQuery(south: number, west: number, north: number, east: number): string {
  const bbox = `${south},${west},${north},${east}`;
  // Pure exact key=value selectors use Overpass's fast B-tree index (avoiding slow
  // full-bbox regex scans that cause timeouts), while omitting an element-count cap
  // on `out` so newly established small cafes with high OSM IDs are never dropped.
  return [
    `[out:json][timeout:10][bbox:${bbox}];`,
    "(",
    `  nwr["amenity"="cafe"];`,
    `  nwr["shop"="coffee"];`,
    `  nwr["craft"="coffee_roaster"];`,
    `  nwr["shop"="tea"];`,
    `  nwr["cafe"="yes"];`,
    `  nwr["drink:coffee"="yes"];`,
    `  nwr["cuisine"="coffee_shop"];`,
    `  nwr["cuisine"="coffee"];`,
    `  nwr["cuisine"="cafe"];`,
    ");",
    "out center tags;",
  ].join("");
}

async function querySingleOverpassEndpoint(
  endpoint: string,
  query: string,
  signal: AbortSignal,
): Promise<NearbyCafe[]> {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded; charset=UTF-8",
      accept: "application/json",
      "user-agent": USER_AGENT,
    },
    body: new URLSearchParams({ data: query }).toString(),
    cache: "no-store",
    signal,
  });

  const contentType = response.headers.get("content-type") ?? "";
  if (!response.ok || !contentType.toLowerCase().includes("json")) {
    throw new Error(
      `Overpass (${endpoint}) returned HTTP ${response.status} (${contentType || "unknown"})`,
    );
  }

  const data = (await response.json()) as OverpassResponse;
  const results: NearbyCafe[] = [];

  for (const element of data.elements ?? []) {
    const tags = element.tags ?? {};
    const elLat = element.lat ?? element.center?.lat;
    const elLng = element.lon ?? element.center?.lon;
    if (!hasValidCoordinates(elLat, elLng)) continue;

    const { include, name } = shouldIncludeOsmCafe(tags);
    if (!include || !name) continue;

    const safeLat = elLat as number;
    const safeLng = elLng as number;

    results.push({
      id: `osm:${element.type}/${element.id}`,
      name,
      lat: safeLat,
      lng: safeLng,
      address: formatOverpassAddress(tags, safeLat, safeLng),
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
}

async function fetchFromOverpass(
  lat: number,
  lng: number,
  radiusKm: number,
): Promise<NearbyCafe[]> {
  const { south, west, north, east } = boundingBox(lat, lng, radiusKm);
  const query = buildOverpassQuery(south, west, north, east);

  // Race primary mirrors in parallel and abort slower mirrors as soon as the first
  // healthy mirror responds with valid JSON, preventing 15–45s sequential stalls.
  const primaryMirrors = OVERPASS_ENDPOINTS.slice(0, 2);
  const controllers = primaryMirrors.map(() => new AbortController());
  const timeoutId = setTimeout(() => {
    for (const ctrl of controllers) ctrl.abort();
  }, 9_500);

  try {
    const winner = await Promise.any(
      primaryMirrors.map((endpoint, idx) =>
        querySingleOverpassEndpoint(endpoint, query, controllers[idx].signal),
      ),
    );
    for (const ctrl of controllers) ctrl.abort();
    return winner;
  } catch (primaryError) {
    for (const ctrl of controllers) ctrl.abort();

    // Try any remaining configured mirror once if the primary race failed quickly.
    for (const fallbackEndpoint of OVERPASS_ENDPOINTS.slice(2)) {
      try {
        return await querySingleOverpassEndpoint(
          fallbackEndpoint,
          query,
          AbortSignal.timeout(6_000),
        );
      } catch {
        // Continue to Photon + Nominatim fallback below.
      }
    }

    throw primaryError;
  } finally {
    clearTimeout(timeoutId);
  }
}

function normalizePhotonOsmType(raw: string | undefined): "node" | "way" | "relation" {
  const code = raw?.toUpperCase();
  if (code === "W" || code === "WAY") return "way";
  if (code === "R" || code === "RELATION") return "relation";
  return "node";
}

async function fetchPhotonTerm(
  term: string,
  lat: number,
  lng: number,
  bbox: { south: number; west: number; north: number; east: number },
  timeoutMs: number,
): Promise<NearbyCafe[]> {
  const params = new URLSearchParams({
    q: term,
    lat: lat.toFixed(5),
    lon: lng.toFixed(5),
    bbox: `${bbox.west},${bbox.south},${bbox.east},${bbox.north}`,
    limit: "35",
  });

  const response = await fetch(`${PHOTON_URL}?${params.toString()}`, {
    headers: {
      accept: "application/json",
      "user-agent": USER_AGENT,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) {
    throw new Error(`Photon returned HTTP ${response.status}`);
  }

  const data = (await response.json()) as PhotonResponse;
  const results: NearbyCafe[] = [];

  for (const feature of data.features ?? []) {
    const coords = feature.geometry?.coordinates;
    const props = feature.properties;
    const elLng = coords?.[0];
    const elLat = coords?.[1];
    const name = props?.name?.trim();
    if (!props || !name || !hasValidCoordinates(elLat, elLng)) continue;

    const osmKey = props.osm_key?.toLowerCase() ?? "";
    const osmValue = props.osm_value?.toLowerCase() ?? "";

    // Build synthetic tag map so Photon items pass the exact same quality rules.
    const syntheticTags: Record<string, string> = { name };
    if (osmKey === "amenity") syntheticTags.amenity = osmValue;
    else if (osmKey === "shop") syntheticTags.shop = osmValue;
    else if (osmKey === "craft") syntheticTags.craft = osmValue;
    else if (
      (osmKey === "building" || osmKey === "place" || osmKey === "office") &&
      COFFEE_NAME_PATTERN.test(name) &&
      !isExcludedBusinessName(name)
    ) {
      // Rescue local micro-cafes mapped on building/office polygons with explicit coffee names.
      syntheticTags.amenity = "cafe";
    } else {
      continue;
    }

    const { include } = shouldIncludeOsmCafe(syntheticTags);
    if (!include) continue;

    const osmType = normalizePhotonOsmType(props.osm_type);
    const id =
      props.osm_id !== undefined
        ? `osm:${osmType}/${props.osm_id}`
        : `osm:node/${(elLat as number).toFixed(5)}:${(elLng as number).toFixed(5)}`;

    results.push({
      id,
      name,
      lat: elLat as number,
      lng: elLng as number,
      address: formatPhotonAddress(props, elLat as number, elLng as number),
      city: props.city || props.county || props.state || "",
      openingHours: null,
      wifiTag: null,
      wifiFee: null,
      aircon: null,
      outdoorSeating: null,
      phone: null,
      cuisine: [],
      website: null,
      osmImage: null,
      wikimediaCommons: null,
      wikidataId: null,
    });
  }

  return results;
}

async function fetchFromPhoton(
  lat: number,
  lng: number,
  radiusKm: number,
  terms: readonly string[],
  timeoutMs = 5_000,
): Promise<NearbyCafe[]> {
  const bbox = boundingBox(lat, lng, radiusKm);
  const settled = await Promise.allSettled(
    terms.map((term) => fetchPhotonTerm(term, lat, lng, bbox, timeoutMs)),
  );

  const combined: NearbyCafe[] = [];
  let succeeded = 0;
  let lastError: unknown = null;

  for (const outcome of settled) {
    if (outcome.status === "fulfilled") {
      succeeded += 1;
      combined.push(...outcome.value);
    } else {
      lastError = outcome.reason;
    }
  }

  if (succeeded === 0) {
    throw lastError ?? new Error("Photon lookup failed");
  }
  return combined;
}

async function fetchNominatimQuery(
  paramsObj: Record<string, string>,
): Promise<NearbyCafe[]> {
  const params = new URLSearchParams({
    format: "jsonv2",
    addressdetails: "1",
    extratags: "1",
    bounded: "1",
    ...paramsObj,
  });

  const response = await fetch(`${NOMINATIM_URL}?${params.toString()}`, {
    headers: {
      accept: "application/json",
      "user-agent": USER_AGENT,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(7_500),
  });

  if (!response.ok) {
    throw new Error(`Nominatim returned HTTP ${response.status}`);
  }

  const rows = (await response.json()) as NominatimResult[];
  const results: NearbyCafe[] = [];

  for (const row of rows) {
    const elLat = Number(row.lat);
    const elLng = Number(row.lon);
    if (!hasValidCoordinates(elLat, elLng)) continue;

    const syntheticTags: Record<string, string> = { ...(row.extratags ?? {}) };
    if (row.name?.trim()) syntheticTags.name = row.name.trim();
    if (row.class && row.type && !syntheticTags[row.class]) {
      syntheticTags[row.class] = row.type;
    }

    const { include, name } = shouldIncludeOsmCafe(syntheticTags);
    if (!include || !name) continue;

    results.push({
      id: `osm:${row.osm_type ?? "node"}/${row.osm_id ?? `${elLat.toFixed(5)}:${elLng.toFixed(5)}`}`,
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

async function fetchFromNominatim(
  lat: number,
  lng: number,
  radiusKm: number,
): Promise<NearbyCafe[]> {
  const { south, west, north, east } = boundingBox(lat, lng, radiusKm);
  const viewbox = `${west},${north},${east},${south}`;

  const settled = await Promise.allSettled([
    fetchNominatimQuery({ amenity: "cafe", viewbox, limit: "50" }),
    fetchNominatimQuery({ q: "coffee", viewbox, limit: "40" }),
  ]);

  const combined: NearbyCafe[] = [];
  let succeeded = 0;
  let lastError: unknown = null;

  for (const outcome of settled) {
    if (outcome.status === "fulfilled") {
      succeeded += 1;
      combined.push(...outcome.value);
    } else {
      lastError = outcome.reason;
    }
  }

  if (succeeded === 0) {
    throw lastError ?? new Error("Nominatim lookup failed");
  }
  return combined;
}

function mergeCafeRecords(primary: NearbyCafe, incoming: NearbyCafe): NearbyCafe {
  const preferIncomingCoords =
    !primary.id.startsWith("osm:node/") && incoming.id.startsWith("osm:node/");

  const mergedCuisine = Array.from(
    new Set([...primary.cuisine, ...incoming.cuisine]),
  ).slice(0, 6);

  return {
    id: preferIncomingCoords ? incoming.id : primary.id,
    name: primary.name.length >= incoming.name.length ? primary.name : incoming.name,
    lat: preferIncomingCoords ? incoming.lat : primary.lat,
    lng: preferIncomingCoords ? incoming.lng : primary.lng,
    address: isPlaceholderAddress(primary.address)
      ? incoming.address
      : primary.address,
    city: primary.city || incoming.city,
    openingHours: primary.openingHours ?? incoming.openingHours,
    wifiTag: primary.wifiTag ?? incoming.wifiTag,
    wifiFee: primary.wifiFee ?? incoming.wifiFee,
    aircon: primary.aircon ?? incoming.aircon,
    outdoorSeating: primary.outdoorSeating ?? incoming.outdoorSeating,
    phone: primary.phone ?? incoming.phone,
    cuisine: mergedCuisine,
    website: primary.website ?? incoming.website,
    osmImage: primary.osmImage ?? incoming.osmImage ?? null,
    wikimediaCommons: primary.wikimediaCommons ?? incoming.wikimediaCommons ?? null,
    wikidataId: primary.wikidataId ?? incoming.wikidataId ?? null,
  };
}

/**
 * Deduplicates multi-source & node+way OSM entries while merging richer tags
 * (hours, street address, wifi, aircon, social links) into a single clean record.
 */
function dedupeMergeAndSort(
  items: NearbyCafe[],
  origin: { lat: number; lng: number },
  radiusKm: number,
): { cafes: NearbyCafe[]; truncated: boolean } {
  const byId = new Map<string, number>();
  const merged: NearbyCafe[] = [];

  for (const item of items) {
    if (!hasValidCoordinates(item.lat, item.lng)) continue;
    if (distanceKm(origin, item) > radiusKm) continue;

    const existingByIdIndex = byId.get(item.id);
    if (existingByIdIndex !== undefined) {
      merged[existingByIdIndex] = mergeCafeRecords(
        merged[existingByIdIndex],
        item,
      );
      continue;
    }

    // Match node + building-polygon pairs or cross-source entries within 60m with matching names.
    const existingNearbyIndex = merged.findIndex(
      (candidate) =>
        distanceKm(candidate, item) <= 0.06 &&
        areLikelySameCafeName(candidate.name, item.name),
    );

    if (existingNearbyIndex !== -1) {
      const updated = mergeCafeRecords(merged[existingNearbyIndex], item);
      merged[existingNearbyIndex] = updated;
      byId.set(item.id, existingNearbyIndex);
      byId.set(updated.id, existingNearbyIndex);
      continue;
    }

    const nextIndex = merged.length;
    merged.push(item);
    byId.set(item.id, nextIndex);
  }

  merged.sort((a, b) => distanceKm(origin, a) - distanceKm(origin, b));
  const truncated = merged.length > MAX_RESULTS;
  return {
    cafes: truncated ? merged.slice(0, MAX_RESULTS) : merged,
    truncated,
  };
}

async function fetchNearbyFromSources(
  lat: number,
  lng: number,
  radiusKm: number,
): Promise<{
  cafes: NearbyCafe[];
  source: CacheEntry["source"];
  truncated: boolean;
}> {
  const origin = { lat, lng };

  try {
    const overpassCafes = await fetchFromOverpass(lat, lng, radiusKm);
    const initial = dedupeMergeAndSort(overpassCafes, origin, radiusKm);

    // In residential, rural, or less-mapped areas where Overpass returns sparse
    // results, supplement with Photon name search ("coffee" & "kape") to uncover
    // loosely-tagged local micro-cafes without slowing down dense urban lookups.
    if (initial.cafes.length < SPARSE_OVERPASS_THRESHOLD) {
      try {
        const photonExtra = await fetchFromPhoton(
          lat,
          lng,
          radiusKm,
          ["coffee", "kape"],
          4_500,
        );
        if (photonExtra.length > 0) {
          const combined = dedupeMergeAndSort(
            [...overpassCafes, ...photonExtra],
            origin,
            radiusKm,
          );
          return {
            cafes: combined.cafes,
            source: "overpass+photon",
            truncated: combined.truncated,
          };
        }
      } catch {
        // Keep Overpass results cleanly if Photon supplement times out.
      }
    }

    return {
      cafes: initial.cafes,
      source: "overpass",
      truncated: initial.truncated,
    };
  } catch (overpassError) {
    console.warn(
      "Overpass nearby lookup failed, falling back to Nominatim + Photon",
      overpassError,
    );

    const [nominatimOutcome, photonOutcome] = await Promise.allSettled([
      fetchFromNominatim(lat, lng, radiusKm),
      fetchFromPhoton(
        lat,
        lng,
        radiusKm,
        ["cafe", "coffee", "kape", "espresso", "matcha", "roaster"],
        6_500,
      ),
    ]);

    const fallbackItems: NearbyCafe[] = [];
    let anySucceeded = false;

    if (nominatimOutcome.status === "fulfilled") {
      anySucceeded = true;
      fallbackItems.push(...nominatimOutcome.value);
    }
    if (photonOutcome.status === "fulfilled") {
      anySucceeded = true;
      fallbackItems.push(...photonOutcome.value);
    }

    if (!anySucceeded) {
      throw overpassError;
    }

    const normalized = dedupeMergeAndSort(fallbackItems, origin, radiusKm);
    return {
      cafes: normalized.cafes,
      source: "fallback",
      truncated: normalized.truncated,
    };
  }
}

export async function GET(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local";

  if (!checkNearbyRateLimit(ip)) {
    return NextResponse.json(
      {
        error: "Too many map requests. Please pause a moment and try again.",
        cafes: [],
      },
      { status: 429 },
    );
  }

  const { searchParams } = new URL(request.url);
  const lat = parseCoordinate(searchParams.get("lat"), -90, 90);
  const lng = parseCoordinate(searchParams.get("lng"), -180, 180);
  const radiusKm = parseRadiusKm(searchParams.get("radiusKm"));

  if (lat === null || lng === null || !hasValidCoordinates(lat, lng)) {
    return NextResponse.json(
      { error: "Provide valid `lat` and `lng` query parameters.", cafes: [] },
      { status: 400 },
    );
  }

  const key = cacheKey(lat, lng, radiusKm);
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json(
      { cafes: cached.value, cached: true, source: cached.source },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  if (cached) cache.delete(key);

  const origin = { lat, lng };

  // Reuse an already-cached larger radius at the same coordinate tile when untruncated.
  const largerCached = findReusableLargerRadiusCache(lat, lng, radiusKm);
  if (largerCached) {
    const narrowed = largerCached.value.filter(
      (cafe) => distanceKm(origin, cafe) <= radiusKm,
    );
    return NextResponse.json(
      { cafes: narrowed, cached: true, source: largerCached.source },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    let pending = inFlight.get(key);
    if (!pending) {
      pending = fetchNearbyFromSources(lat, lng, radiusKm).finally(() => {
        inFlight.delete(key);
      });
      inFlight.set(key, pending);
    }

    const result = await pending;
    const ttl =
      result.source === "fallback" ? FALLBACK_CACHE_TTL_MS : CACHE_TTL_MS;

    remember(
      key,
      {
        value: result.cafes,
        truncated: result.truncated,
        latKey: coordTile(lat),
        lngKey: coordTile(lng),
        radiusKm,
        source: result.source,
      },
      ttl,
    );

    return NextResponse.json(
      { cafes: result.cafes, cached: false, source: result.source },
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
