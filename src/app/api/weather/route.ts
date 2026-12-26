import { NextResponse } from "next/server";
import { hasValidCoordinates } from "@/lib/cafes";
import {
  buildCafeWeatherTip,
  describeWeatherCode,
  roundWeatherCoord,
  type WeatherSnapshot,
} from "@/lib/weather";

const OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast";
const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CACHE_ENTRIES = 300;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 60;
const MAX_RATE_BUCKETS = 1500;

interface CacheEntry {
  expiresAt: number;
  weather: WeatherSnapshot;
}

const cache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<WeatherSnapshot>>();
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(clientKey);
  if (bucket && bucket.resetAt > now) {
    if (bucket.count >= RATE_MAX) return false;
    bucket.count += 1;
    return true;
  }
  if (bucket) rateBuckets.delete(clientKey);
  if (rateBuckets.size >= MAX_RATE_BUCKETS) {
    const oldest = rateBuckets.keys().next().value;
    if (oldest) rateBuckets.delete(oldest);
  }
  rateBuckets.set(clientKey, { count: 1, resetAt: now + RATE_WINDOW_MS });
  return true;
}

function getClientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function remember(key: string, weather: WeatherSnapshot) {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, weather });
}

interface OpenMeteoResponse {
  current?: {
    temperature_2m?: number;
    relative_humidity_2m?: number;
    apparent_temperature?: number;
    is_day?: number;
    precipitation?: number;
    weather_code?: number;
    wind_speed_10m?: number;
  };
  hourly?: {
    precipitation_probability?: Array<number | null>;
  };
}

async function fetchOpenMeteo(
  gridLat: number,
  gridLng: number,
): Promise<WeatherSnapshot> {
  const url = new URL(OPEN_METEO_URL);
  url.searchParams.set("latitude", String(gridLat));
  url.searchParams.set("longitude", String(gridLng));
  url.searchParams.set(
    "current",
    "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m",
  );
  url.searchParams.set("hourly", "precipitation_probability");
  url.searchParams.set("forecast_hours", "3");
  url.searchParams.set("timezone", "Asia/Manila");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);

  try {
    const response = await fetch(url.toString(), {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "KapeWhere/0.2 (weather lookup; contact@kapewhere.ph)",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`Weather upstream responded with ${response.status}`);
    }

    const payload = (await response.json()) as OpenMeteoResponse;
    const current = payload.current;
    if (!current || typeof current.temperature_2m !== "number") {
      throw new Error("Weather upstream returned incomplete data.");
    }

    const temperatureC = Math.round(current.temperature_2m);
    const feelsLikeC = Math.round(
      typeof current.apparent_temperature === "number"
        ? current.apparent_temperature
        : current.temperature_2m,
    );
    const humidityPct = Math.round(
      typeof current.relative_humidity_2m === "number"
        ? current.relative_humidity_2m
        : 0,
    );
    const windKmh = Math.round(
      typeof current.wind_speed_10m === "number" ? current.wind_speed_10m : 0,
    );
    const precipitationMm =
      typeof current.precipitation === "number"
        ? Math.round(current.precipitation * 10) / 10
        : 0;
    const weatherCode =
      typeof current.weather_code === "number" ? current.weather_code : 3;
    const isDay = current.is_day !== 0;

    const probValues = (payload.hourly?.precipitation_probability ?? []).filter(
      (value): value is number =>
        typeof value === "number" && Number.isFinite(value),
    );
    const precipitationProbPct =
      probValues.length > 0 ? Math.round(Math.max(...probValues)) : null;

    const { condition, icon } = describeWeatherCode(weatherCode, isDay);
    const tip = buildCafeWeatherTip({
      weatherCode,
      feelsLikeC,
      temperatureC,
      precipitationMm,
      precipitationProbPct,
      windKmh,
      isDay,
    });

    return {
      temperatureC,
      feelsLikeC,
      humidityPct,
      windKmh,
      precipitationMm,
      precipitationProbPct,
      weatherCode,
      isDay,
      condition,
      icon,
      tip,
      gridLat,
      gridLng,
      fetchedAt: new Date().toISOString(),
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function GET(request: Request) {
  if (!checkRateLimit(getClientKey(request))) {
    return NextResponse.json(
      { error: "Too many weather requests. Please wait a minute." },
      { status: 429 },
    );
  }

  const { searchParams } = new URL(request.url);
  const rawLat = Number(searchParams.get("lat"));
  const rawLng = Number(searchParams.get("lng"));

  if (!hasValidCoordinates(rawLat, rawLng)) {
    return NextResponse.json(
      { error: "Valid latitude and longitude are required." },
      { status: 400 },
    );
  }

  const gridLat = roundWeatherCoord(rawLat);
  const gridLng = roundWeatherCoord(rawLng);
  const cacheKey = `${gridLat},${gridLng}`;

  const cached = cache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json(
      { weather: cached.weather, cached: true },
      {
        headers: {
          "Cache-Control": "public, s-maxage=600, stale-while-revalidate=300",
        },
      },
    );
  }

  try {
    let promise = inFlight.get(cacheKey);
    if (!promise) {
      promise = fetchOpenMeteo(gridLat, gridLng).then((weather) => {
        remember(cacheKey, weather);
        return weather;
      });
      inFlight.set(cacheKey, promise);
      void promise.finally(() => {
        inFlight.delete(cacheKey);
      });
    }

    const weather = await promise;
    return NextResponse.json(
      { weather, cached: false },
      {
        headers: {
          "Cache-Control": "public, s-maxage=600, stale-while-revalidate=300",
        },
      },
    );
  } catch (err) {
    console.error("Weather API error", err);
    return NextResponse.json(
      { error: "Live weather is temporarily unavailable." },
      { status: 502 },
    );
  }
}
