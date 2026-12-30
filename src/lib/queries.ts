import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { unstable_rethrow } from "next/navigation";

import { cafes as sampleCafes } from "@/data/cafes";
import { buildStoragePhotoUrl } from "@/lib/cafe-photos";
import { getPublicClient } from "@/lib/supabase/public";
import type {
  Cafe,
  LaptopPolicy,
  MenuItem,
  NoiseLevel,
  OutletCoverage,
  PriceBand,
} from "@/lib/types";

interface CafeRow {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  address_line: string;
  barangay: string | null;
  city: string;
  lat: number;
  lng: number;
  price_band: number;
  cheapest_drink: number | string | null;
  avg_drink: number | string | null;
  opens_at: string | null;
  closes_at: string | null;
  is_24h: boolean;
  closed_days: string[] | null;
  last_verified_at: string | null;
  updated_at: string | null;
  created_at: string | null;
  confirmations: number | null;
  wifi_mbps: number | string | null;
  outlet_coverage: string | null;
  noise_level: string | null;
  aircon: boolean | null;
  seats: number | string | null;
}

interface AttributeRow {
  cafe_id: string;
  key: string;
  value: unknown;
}

interface CoverPhotoRow {
  cafe_id: string;
  storage_path: string;
  alt: string | null;
  sort_order: number | null;
}

const OUTLET_VALUES = new Set<OutletCoverage>(["none", "some", "most"]);
const NOISE_VALUES = new Set<NoiseLevel>(["quiet", "moderate", "lively"]);
const POLICY_VALUES = new Set<LaptopPolicy>([
  "welcome",
  "limited",
  "discouraged",
]);

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function asBoolean(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function asMenu(value: unknown): MenuItem[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (
      typeof item === "object" &&
      item !== null &&
      typeof (item as { name?: unknown }).name === "string"
    ) {
      const price = asNumber((item as { price?: unknown }).price);
      return [{ name: (item as { name: string }).name, price: price ?? 0 }];
    }
    return [];
  });
}

function normalizeTime(value: string | null, fallback: string): string {
  return value ? value.slice(0, 5) : fallback;
}

function normalizePriceBand(value: number): PriceBand {
  return Math.min(4, Math.max(1, Math.round(value))) as PriceBand;
}

function groupAttributes(rows: AttributeRow[]) {
  const grouped = new Map<string, Map<string, unknown>>();

  for (const row of rows) {
    let cafeAttributes = grouped.get(row.cafe_id);
    if (!cafeAttributes) {
      cafeAttributes = new Map();
      grouped.set(row.cafe_id, cafeAttributes);
    }
    cafeAttributes.set(row.key, row.value);
  }

  return grouped;
}

function mapCafe(
  row: CafeRow,
  attributes: Map<string, unknown> | undefined,
  coverPhoto: { url: string; alt: string | null } | undefined,
): Cafe {
  const attr = (key: string) => attributes?.get(key);
  const wifi = asNumber(row.wifi_mbps) ?? asNumber(attr("wifi_mbps"));
  const outlet = asString(row.outlet_coverage) || asString(attr("outlet_coverage"));
  const noise = asString(row.noise_level) || asString(attr("noise_level"));
  const policy = asString(attr("laptop_policy"), "welcome");

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description ?? "",
    address: row.address_line,
    neighborhood: row.barangay || row.city,
    city: row.city,
    lat: asNumber(row.lat) ?? Number.NaN,
    lng: asNumber(row.lng) ?? Number.NaN,
    priceBand: normalizePriceBand(row.price_band),
    cheapestDrink: asNumber(row.cheapest_drink) ?? 0,
    avgDrink: asNumber(row.avg_drink) ?? 0,
    opensAt: normalizeTime(row.opens_at, "00:00"),
    closesAt: normalizeTime(row.closes_at, "23:59"),
    is24h: row.is_24h,
    closedDays: row.closed_days ?? [],
    wifiMbps: wifi,
    outletCoverage: OUTLET_VALUES.has(outlet as OutletCoverage)
      ? (outlet as OutletCoverage)
      : "some",
    noiseLevel: NOISE_VALUES.has(noise as NoiseLevel)
      ? (noise as NoiseLevel)
      : "moderate",
    aircon: row.aircon ?? asBoolean(attr("aircon")),
    laptopPolicy: POLICY_VALUES.has(policy as LaptopPolicy)
      ? (policy as LaptopPolicy)
      : "welcome",
    timeLimitMins: asNumber(attr("time_limit_mins")),
    minSpend: asNumber(attr("min_spend")),
    studentDiscount: asBoolean(attr("student_discount")),
    gcash: asBoolean(attr("gcash")),
    seats: asNumber(row.seats) ?? asNumber(attr("seats")) ?? 0,
    tags: asStringArray(attr("tags")),
    menuHighlights: asMenu(attr("menu_highlights")),
    commuteNote: asString(attr("commute_note")),
    toneFrom: asString(attr("tone_from"), "#f3d9b1"),
    toneTo: asString(attr("tone_to"), "#d99a5b"),
    verifiedAt:
      row.last_verified_at ?? row.updated_at ?? row.created_at ?? "",
    confirmations: row.confirmations ?? 0,
    coverPhotoUrl: coverPhoto?.url ?? null,
    coverPhotoAlt: coverPhoto?.alt ?? null,
    isSample: false,
  };
}

const SUPABASE_PAGE_SIZE = 1000;
const ATTRIBUTE_ID_BATCH_SIZE = 100;

/**
 * Loads published cafes from Supabase with full pagination so catalog growth
 * never silently truncates cafes or work attributes at PostgREST's 1,000-row cap.
 * Returns null only when Supabase is not configured; throws on transient errors
 * so `"use cache"` callers never cache empty or attribute-stripped fallbacks.
 */
async function fetchCafesFromDbOrThrow(slug?: string): Promise<Cafe[] | null> {
  const supabase = getPublicClient();
  if (!supabase) return null;

  const cafeRows: CafeRow[] = [];

  if (slug) {
    const { data: rows, error } = await supabase
      .from("cafe_search")
      .select("*")
      .eq("slug", slug)
      .order("name");

    if (error) {
      throw new Error(`Could not load cafes from Supabase: ${error.message}`);
    }
    if (rows) cafeRows.push(...(rows as CafeRow[]));
  } else {
    for (let offset = 0; ; offset += SUPABASE_PAGE_SIZE) {
      const { data: rows, error } = await supabase
        .from("cafe_search")
        .select("*")
        .order("name")
        .order("id")
        .range(offset, offset + SUPABASE_PAGE_SIZE - 1);

      if (error) {
        throw new Error(`Could not load cafes from Supabase: ${error.message}`);
      }

      const batch = (rows ?? []) as CafeRow[];
      cafeRows.push(...batch);
      if (batch.length < SUPABASE_PAGE_SIZE) break;
    }
  }

  if (cafeRows.length === 0) return [];

  const allAttributeRows: AttributeRow[] = [];
  const cafeIds = cafeRows.map((row) => row.id);

  for (let start = 0; start < cafeIds.length; start += ATTRIBUTE_ID_BATCH_SIZE) {
    const idChunk = cafeIds.slice(start, start + ATTRIBUTE_ID_BATCH_SIZE);
    for (let offset = 0; ; offset += SUPABASE_PAGE_SIZE) {
      const { data: attributeRows, error: attributeError } = await supabase
        .from("cafe_attributes")
        .select("cafe_id, key, value")
        .in("cafe_id", idChunk)
        .order("cafe_id")
        .order("key")
        .range(offset, offset + SUPABASE_PAGE_SIZE - 1);

      if (attributeError) {
        throw new Error(
          `Could not load cafe attributes from Supabase: ${attributeError.message}`,
        );
      }

      const batch = (attributeRows ?? []) as AttributeRow[];
      allAttributeRows.push(...batch);
      if (batch.length < SUPABASE_PAGE_SIZE) break;
    }
  }

  const grouped = groupAttributes(allAttributeRows);

  // Load the lead real photo (lowest sort_order) for each cafe. A photo query
  // failure is logged and falls back to no cover photo so catalog pages stay up.
  const coverPhotos = new Map<string, { url: string; alt: string | null }>();
  for (let start = 0; start < cafeIds.length; start += ATTRIBUTE_ID_BATCH_SIZE) {
    const idChunk = cafeIds.slice(start, start + ATTRIBUTE_ID_BATCH_SIZE);
    const { data: photoRows, error: photoError } = await supabase
      .from("cafe_photos")
      .select("cafe_id, storage_path, alt, sort_order")
      .in("cafe_id", idChunk)
      .order("cafe_id")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (photoError) {
      console.error(`Could not load cafe cover photos: ${photoError.message}`);
      break;
    }

    for (const row of (photoRows ?? []) as CoverPhotoRow[]) {
      if (coverPhotos.has(row.cafe_id)) continue;
      const url = buildStoragePhotoUrl(String(row.storage_path ?? ""));
      if (!url) continue;
      coverPhotos.set(row.cafe_id, {
        url,
        alt:
          typeof row.alt === "string" && row.alt.trim()
            ? row.alt.trim()
            : null,
      });
    }
  }

  return cafeRows.map((row) =>
    mapCafe(row, grouped.get(row.id), coverPhotos.get(row.id)),
  );
}

async function loadPublishedCafesCached(): Promise<Cafe[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("cafes");

  const fromDb = await fetchCafesFromDbOrThrow();
  return fromDb ?? sampleCafes;
}

export async function getPublishedCafes(): Promise<Cafe[]> {
  try {
    return await loadPublishedCafesCached();
  } catch (error) {
    unstable_rethrow(error);
    console.error(
      error instanceof Error ? error.message : "Could not load cafes from Supabase",
    );
    return sampleCafes;
  }
}

async function loadCafeBySlugCached(slug: string): Promise<Cafe | null> {
  "use cache";
  cacheTag("cafes");

  const fromDb = await fetchCafesFromDbOrThrow(slug);

  if (fromDb === null) {
    cacheLife("hours");
    return sampleCafes.find((cafe) => cafe.slug === slug) ?? null;
  }

  if (fromDb.length === 0) {
    cacheLife("minutes");
    // TEMP preview fixture
    return (await import("./dev-fixture-cafe")).devFixtureCafe;
  }

  cacheLife("hours");
  return fromDb[0];
}

export async function getCafeBySlug(slug: string): Promise<Cafe | null> {
  try {
    return await loadCafeBySlugCached(slug);
  } catch (error) {
    unstable_rethrow(error);
    console.error(
      error instanceof Error ? error.message : "Could not load cafe from Supabase",
    );
    return sampleCafes.find((cafe) => cafe.slug === slug) ?? null;
  }
}

async function loadCafeSlugsCached(): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("cafes");

  const supabase = getPublicClient();
  if (!supabase) return sampleCafes.map((cafe) => cafe.slug);

  const slugs: string[] = [];
  for (let offset = 0; ; offset += SUPABASE_PAGE_SIZE) {
    const { data, error } = await supabase
      .from("cafe_search")
      .select("slug")
      .order("slug")
      .range(offset, offset + SUPABASE_PAGE_SIZE - 1);

    if (error) {
      throw new Error(
        `Could not load cafe slugs from Supabase: ${error.message}`,
      );
    }

    const batch = (data ?? []).map((row: { slug: string }) => row.slug);
    slugs.push(...batch);
    if (batch.length < SUPABASE_PAGE_SIZE) break;
  }

  return slugs;
}

export async function getCafeSlugs(): Promise<string[]> {
  try {
    return await loadCafeSlugsCached();
  } catch (error) {
    unstable_rethrow(error);
    console.error(
      error instanceof Error ? error.message : "Could not load cafe slugs from Supabase",
    );
    return sampleCafes.map((cafe) => cafe.slug);
  }
}
