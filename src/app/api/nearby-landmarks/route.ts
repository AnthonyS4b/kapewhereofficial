import { NextResponse } from "next/server";
import { distanceKm, hasValidCoordinates } from "@/lib/cafes";
import { normalizeCafeNameForMatch } from "@/lib/nearby";

const OVERPASS_ENDPOINTS = (
  process.env.OVERPASS_BASE_URL
    ? [process.env.OVERPASS_BASE_URL]
    : [
        "https://overpass.openstreetmap.fr/api/interpreter",
        "https://overpass-api.de/api/interpreter",
      ]
).map((url) => url.replace(/\/+$/, ""));

const USER_AGENT =
  "KapeWhere/0.2 (nearby transit & landmarks; contact@kapewhere.ph)";
const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CACHE_ENTRIES = 250;

export interface NearbyLandmark {
  id: string;
  name: string;
  kind: "transit" | "landmark";
  category: string;
  distanceKm: number;
}

interface CacheEntry {
  expiresAt: number;
  items: NearbyLandmark[];
}

const cache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<NearbyLandmark[]>>();

interface OverpassElement {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

function remember(key: string, items: NearbyLandmark[]) {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, items });
}

function classifyElement(
  tags: Record<string, string>,
): { kind: "transit" | "landmark"; category: string } | null {
  if (
    tags.railway === "station" ||
    tags.railway === "halt" ||
    tags.railway === "subway_entrance" ||
    tags.station === "light_rail" ||
    tags.station === "subway"
  ) {
    return { kind: "transit", category: "Rail / MRT" };
  }
  if (tags.amenity === "bus_station" || tags.amenity === "ferry_terminal") {
    return {
      kind: "transit",
      category: tags.amenity === "ferry_terminal" ? "Ferry terminal" : "Transit terminal",
    };
  }
  if (tags.highway === "bus_stop" || tags.public_transport === "platform") {
    return { kind: "transit", category: "Bus / PUV stop" };
  }
  if (tags.shop === "mall") {
    return { kind: "landmark", category: "Mall" };
  }
  if (tags.leisure === "park") {
    return { kind: "landmark", category: "Park" };
  }
  if (
    tags.amenity === "university" ||
    tags.amenity === "college" ||
    tags.building === "university"
  ) {
    return { kind: "landmark", category: "Campus" };
  }
  if (tags.amenity === "hospital") {
    return { kind: "landmark", category: "Hospital" };
  }
  if (tags.amenity === "marketplace") {
    return { kind: "landmark", category: "Market" };
  }
  if (tags.amenity === "townhall") {
    return { kind: "landmark", category: "Civic hall" };
  }
  return null;
}

async function queryLandmarks(lat: number, lng: number): Promise<NearbyLandmark[]> {
  const query = `
[out:json][timeout:6];
(
  nwr(around:650,${lat},${lng})["railway"~"^(station|halt|subway_entrance)$"]["name"];
  nwr(around:500,${lat},${lng})["highway"="bus_stop"]["name"];
  nwr(around:650,${lat},${lng})["amenity"~"^(bus_station|ferry_terminal|university|college|hospital|marketplace|townhall)$"]["name"];
  nwr(around:650,${lat},${lng})["shop"="mall"]["name"];
  nwr(around:550,${lat},${lng})["leisure"="park"]["name"];
);
out center 40;
`.trim();

  for (const endpoint of OVERPASS_ENDPOINTS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
          "User-Agent": USER_AGENT,
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      if (!response.ok) continue;

      const json = (await response.json()) as { elements?: OverpassElement[] };
      const elements = Array.isArray(json.elements) ? json.elements : [];

      const byName = new Map<string, NearbyLandmark>();
      for (const el of elements) {
        const tags = el.tags;
        const name = tags?.name?.trim();
        if (!tags || !name) continue;

        const elLat = el.lat ?? el.center?.lat;
        const elLng = el.lon ?? el.center?.lon;
        if (
          typeof elLat !== "number" ||
          typeof elLng !== "number" ||
          !hasValidCoordinates(elLat, elLng)
        ) {
          continue;
        }

        const classified = classifyElement(tags);
        if (!classified) continue;

        const dist = distanceKm({ lat, lng }, { lat: elLat, lng: elLng });
        if (dist < 0.015) continue;

        const norm = normalizeCafeNameForMatch(name);
        if (!norm) continue;

        const existing = byName.get(norm);
        if (!existing || dist < existing.distanceKm) {
          byName.set(norm, {
            id: `${el.type}:${el.id}`,
            name,
            kind: classified.kind,
            category: classified.category,
            distanceKm: dist,
          });
        }
      }

      return [...byName.values()]
        .sort((a, b) => {
          if (a.kind !== b.kind) return a.kind === "transit" ? -1 : 1;
          return a.distanceKm - b.distanceKm;
        })
        .slice(0, 8);
    } catch {
      // Try next Overpass mirror.
    } finally {
      clearTimeout(timer);
    }
  }

  return [];
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  const exclude = normalizeCafeNameForMatch(searchParams.get("exclude") ?? "");

  if (!hasValidCoordinates(lat, lng)) {
    return NextResponse.json({ items: [] }, { status: 400 });
  }

  const key = `${lat.toFixed(3)},${lng.toFixed(3)}`;
  const cached = cache.get(key);
  let items: NearbyLandmark[];

  if (cached && cached.expiresAt > Date.now()) {
    items = cached.items;
  } else {
    let pending = inFlight.get(key);
    if (!pending) {
      pending = queryLandmarks(lat, lng).finally(() => inFlight.delete(key));
      inFlight.set(key, pending);
    }
    items = await pending;
    if (items.length > 0) {
      remember(key, items);
    }
  }

  const filtered = exclude
    ? items.filter((item) => normalizeCafeNameForMatch(item.name) !== exclude)
    : items;

  return NextResponse.json(
    { items: filtered.slice(0, 4) },
    {
      headers: {
        "Cache-Control": "public, max-age=300",
      },
    },
  );
}
