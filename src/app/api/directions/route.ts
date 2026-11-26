import { NextResponse } from "next/server";

import {
  decodePolyline6,
  type RouteResult,
  type TravelMode,
} from "@/lib/routing";

const ROUTING_BASE_URL = (
  process.env.ROUTING_BASE_URL ?? "https://valhalla1.openstreetmap.de"
).replace(/\/+$/, "");
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;

const cache = new Map<string, { expiresAt: number; value: RouteResult }>();

interface Point {
  lat: number;
  lng: number;
}

interface ValhallaManeuver {
  instruction?: string;
  length?: number;
  time?: number;
}

interface ValhallaLeg {
  shape?: string;
  maneuvers?: ValhallaManeuver[];
}

interface ValhallaResponse {
  trip?: {
    summary?: { length?: number; time?: number };
    legs?: ValhallaLeg[];
  };
}

function parsePoint(value: string | null): Point | null {
  if (!value) return null;

  const [latPart, lngPart] = value.split(",");
  const lat = Number(latPart);
  const lng = Number(lngPart);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;

  return { lat, lng };
}

function cacheKey(from: Point, to: Point, mode: TravelMode): string {
  return [
    from.lat.toFixed(5),
    from.lng.toFixed(5),
    to.lat.toFixed(5),
    to.lng.toFixed(5),
    mode,
  ].join(":");
}

function remember(key: string, value: RouteResult) {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }

  cache.set(key, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    value,
  });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const from = parsePoint(searchParams.get("from"));
  const to = parsePoint(searchParams.get("to"));
  const mode: TravelMode =
    searchParams.get("mode") === "driving" ? "driving" : "walking";

  if (!from || !to) {
    return NextResponse.json(
      { error: "Add valid `from` and `to` coordinates as lat,lng." },
      { status: 400 },
    );
  }

  const key = cacheKey(from, to, mode);
  const cached = cache.get(key);

  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json(cached.value, {
      headers: { "Cache-Control": "no-store" },
    });
  }

  if (cached) cache.delete(key);

  try {
    const response = await fetch(`${ROUTING_BASE_URL}/route`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "user-agent": "KapeWhere/0.1 (in-app cafe directions)",
      },
      body: JSON.stringify({
        locations: [
          { lat: from.lat, lon: from.lng },
          { lat: to.lat, lon: to.lng },
        ],
        costing: mode === "walking" ? "pedestrian" : "auto",
        directions_options: {
          units: "kilometers",
          language: "en-US",
        },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error(
        "Routing provider returned an error",
        response.status,
        detail.slice(0, 500),
      );
      return NextResponse.json(
        { error: "The route service is unavailable right now." },
        { status: 502 },
      );
    }

    const data = (await response.json()) as ValhallaResponse;
    const leg = data.trip?.legs?.[0];

    if (!leg?.shape) {
      return NextResponse.json(
        { error: "No route was found for that location." },
        { status: 404 },
      );
    }

    const geometry = decodePolyline6(leg.shape);

    if (geometry.length < 2) {
      return NextResponse.json(
        { error: "No route was found for that location." },
        { status: 404 },
      );
    }

    const steps = (leg.maneuvers ?? [])
      .filter((step) => Boolean(step.instruction))
      .map((step) => ({
        instruction: step.instruction ?? "",
        distanceMeters: Math.max(0, Math.round((step.length ?? 0) * 1000)),
        durationSeconds: Math.max(0, Math.round(step.time ?? 0)),
      }));

    const result: RouteResult = {
      mode,
      distanceMeters: Math.max(
        0,
        Math.round((data.trip?.summary?.length ?? 0) * 1000),
      ),
      durationSeconds: Math.max(
        0,
        Math.round(data.trip?.summary?.time ?? 0),
      ),
      geometry,
      steps,
      provider: "Valhalla",
    };

    remember(key, result);

    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Could not load directions", error);
    return NextResponse.json(
      { error: "The route service is unavailable right now." },
      { status: 502 },
    );
  }
}
