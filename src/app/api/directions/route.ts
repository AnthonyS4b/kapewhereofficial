import { NextResponse } from "next/server";

import {
  decodePolyline6,
  type RouteResult,
  type RouteStep,
  type TravelMode,
} from "@/lib/routing";

const ROUTING_BASE_URL = (
  process.env.ROUTING_BASE_URL ?? "https://valhalla1.openstreetmap.de"
).replace(/\/+$/, "");
const OSRM_BASE_URL = "https://routing.openstreetmap.de";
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
  begin_shape_index?: number;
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

interface OsrmStep {
  name?: string;
  distance?: number;
  duration?: number;
  maneuver?: {
    type?: string;
    modifier?: string;
    location?: [number, number];
  };
}

interface OsrmResponse {
  code?: string;
  routes?: Array<{
    geometry?: string;
    distance?: number;
    duration?: number;
    legs?: Array<{ steps?: OsrmStep[] }>;
  }>;
}

function parsePoint(value: string | null): Point | null {
  if (!value) return null;

  const parts = value.split(",");
  if (parts.length !== 2) return null;

  const latPart = parts[0].trim();
  const lngPart = parts[1].trim();
  if (!latPart || !lngPart) return null;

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

function formatOsrmInstruction(step: OsrmStep, mode: TravelMode): string {
  const type = step.maneuver?.type ?? "";
  const modifier = step.maneuver?.modifier?.replaceAll("_", " ") ?? "";
  const street = step.name?.trim();
  const verb = mode === "walking" ? "Walk" : "Drive";
  const onto = street ? ` onto ${street}` : "";

  if (type === "arrive") return "You have arrived at your destination.";
  if (type === "depart") {
    return `${verb}${modifier ? ` ${modifier}` : ""}${onto}.`;
  }
  if (type === "roundabout" || type === "rotary") {
    return `Take the roundabout${onto}.`;
  }
  if (type === "continue" || type === "new name") {
    return `Continue${onto}.`;
  }
  if (type === "end of road" || type === "turn" || type === "fork") {
    return `${modifier ? `Turn ${modifier}` : "Turn"}${onto}.`;
  }
  return `${modifier ? `Head ${modifier}` : "Continue"}${onto}.`;
}

async function fetchValhallaRoute(
  from: Point,
  to: Point,
  mode: TravelMode,
): Promise<RouteResult | null> {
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
    signal: AbortSignal.timeout(8_000),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.warn(
      "Valhalla routing returned an error",
      response.status,
      detail.slice(0, 300),
    );
    return null;
  }

  const data = (await response.json()) as ValhallaResponse;
  const leg = data.trip?.legs?.[0];
  if (!leg?.shape) return null;

  const geometry = decodePolyline6(leg.shape);
  if (geometry.length < 2) return null;

  const steps: RouteStep[] = (leg.maneuvers ?? [])
    .filter((step) => Boolean(step.instruction))
    .map((step) => {
      const point =
        typeof step.begin_shape_index === "number"
          ? geometry[step.begin_shape_index]
          : undefined;
      return {
        instruction: step.instruction ?? "",
        distanceMeters: Math.max(0, Math.round((step.length ?? 0) * 1000)),
        durationSeconds: Math.max(0, Math.round(step.time ?? 0)),
        ...(point ? { location: point } : {}),
      };
    });

  return {
    mode,
    distanceMeters: Math.max(
      0,
      Math.round((data.trip?.summary?.length ?? 0) * 1000),
    ),
    durationSeconds: Math.max(0, Math.round(data.trip?.summary?.time ?? 0)),
    geometry,
    steps,
    provider: "Valhalla",
  };
}

async function fetchOsrmRoute(
  from: Point,
  to: Point,
  mode: TravelMode,
): Promise<RouteResult | null> {
  const profilePath =
    mode === "walking"
      ? "routed-foot/route/v1/foot"
      : "routed-car/route/v1/driving";
  const url = `${OSRM_BASE_URL}/${profilePath}/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=polyline6&steps=true`;

  const response = await fetch(url, {
    headers: {
      "user-agent": "KapeWhere/0.1 (in-app cafe directions)",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });

  if (!response.ok) {
    console.warn("OSRM fallback returned an error", response.status);
    return null;
  }

  const data = (await response.json()) as OsrmResponse;
  const route = data.routes?.[0];
  if (data.code !== "Ok" || !route?.geometry) return null;

  const geometry = decodePolyline6(route.geometry);
  if (geometry.length < 2) return null;

  const steps: RouteStep[] = (route.legs?.[0]?.steps ?? []).map((step) => {
    const loc = step.maneuver?.location;
    const validLoc =
      Array.isArray(loc) &&
      loc.length === 2 &&
      Number.isFinite(loc[0]) &&
      Number.isFinite(loc[1])
        ? ([loc[0], loc[1]] as [number, number])
        : undefined;
    return {
      instruction: formatOsrmInstruction(step, mode),
      distanceMeters: Math.max(0, Math.round(step.distance ?? 0)),
      durationSeconds: Math.max(0, Math.round(step.duration ?? 0)),
      ...(validLoc ? { location: validLoc } : {}),
    };
  });

  return {
    mode,
    distanceMeters: Math.max(0, Math.round(route.distance ?? 0)),
    durationSeconds: Math.max(0, Math.round(route.duration ?? 0)),
    geometry,
    steps,
    provider: "OSRM",
  };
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
    let result: RouteResult | null = null;

    try {
      result = await fetchValhallaRoute(from, to, mode);
    } catch (valhallaError) {
      console.warn("Valhalla routing request failed", valhallaError);
    }

    if (!result) {
      try {
        result = await fetchOsrmRoute(from, to, mode);
      } catch (osrmError) {
        console.warn("OSRM routing fallback failed", osrmError);
      }
    }

    if (!result) {
      return NextResponse.json(
        { error: "The route service is unavailable right now." },
        { status: 502 },
      );
    }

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
