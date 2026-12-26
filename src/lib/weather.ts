export type WeatherIconKind =
  | "sun"
  | "moon"
  | "partly-cloudy"
  | "partly-cloudy-night"
  | "cloud"
  | "fog"
  | "drizzle"
  | "rain"
  | "storm";

export interface WeatherSnapshot {
  temperatureC: number;
  feelsLikeC: number;
  humidityPct: number;
  windKmh: number;
  precipitationMm: number;
  precipitationProbPct: number | null;
  weatherCode: number;
  isDay: boolean;
  condition: string;
  icon: WeatherIconKind;
  tip: string;
  gridLat: number;
  gridLng: number;
  fetchedAt: string;
}

const WEATHER_SESSION_PREFIX = "kapewhere:weather:";
const WEATHER_CLIENT_TTL_MS = 10 * 60 * 1000;

export function roundWeatherCoord(value: number): number {
  return Math.round(value * 100) / 100;
}

export function describeWeatherCode(
  code: number,
  isDay: boolean,
): { condition: string; icon: WeatherIconKind } {
  switch (code) {
    case 0:
      return { condition: "Clear", icon: isDay ? "sun" : "moon" };
    case 1:
      return {
        condition: "Mostly clear",
        icon: isDay ? "sun" : "moon",
      };
    case 2:
      return {
        condition: "Partly cloudy",
        icon: isDay ? "partly-cloudy" : "partly-cloudy-night",
      };
    case 3:
      return { condition: "Overcast", icon: "cloud" };
    case 45:
    case 48:
      return { condition: "Hazy / fog", icon: "fog" };
    case 51:
    case 53:
    case 55:
    case 56:
    case 57:
      return { condition: "Light drizzle", icon: "drizzle" };
    case 61:
    case 80:
      return { condition: "Light rain", icon: "rain" };
    case 63:
    case 66:
    case 81:
      return { condition: "Rain showers", icon: "rain" };
    case 65:
    case 67:
    case 82:
      return { condition: "Heavy rain", icon: "storm" };
    case 95:
    case 96:
    case 99:
      return { condition: "Thunderstorm", icon: "storm" };
    default:
      return { condition: "Cloudy", icon: "cloud" };
  }
}

export function buildCafeWeatherTip(params: {
  weatherCode: number;
  feelsLikeC: number;
  temperatureC: number;
  precipitationMm: number;
  precipitationProbPct: number | null;
  windKmh: number;
  isDay: boolean;
}): string {
  const {
    weatherCode,
    feelsLikeC,
    temperatureC,
    precipitationMm,
    precipitationProbPct,
    windKmh,
    isDay,
  } = params;

  if (weatherCode >= 95 || weatherCode === 65 || weatherCode === 82) {
    return "Heavy rain — best to stay cozy indoors.";
  }
  if (
    weatherCode >= 61 && weatherCode <= 67 ||
    weatherCode === 80 ||
    weatherCode === 81 ||
    precipitationMm >= 0.4
  ) {
    return "Bring an umbrella — wet weather right now.";
  }
  if (weatherCode >= 51 && weatherCode <= 57) {
    return "Light drizzle — indoor seating is the safer pick.";
  }
  if (precipitationProbPct !== null && precipitationProbPct >= 60) {
    return "Rain likely soon — bring an umbrella.";
  }
  if (precipitationProbPct !== null && precipitationProbPct >= 35) {
    return "Chance of showers — indoor seats are safer.";
  }
  if (feelsLikeC >= 35) {
    return "Hot & humid — prioritize an aircon spot.";
  }
  if (temperatureC <= 21) {
    return "Cool out — great weather for a hot pour.";
  }
  if (windKmh >= 25) {
    return "Breezy outside — watch loose papers on patios.";
  }
  if (isDay && feelsLikeC >= 31) {
    return "Warm outside — iced drinks or AC recommended.";
  }
  return "Good conditions for a coffee trip.";
}

function readCachedWeather(gridLat: number, gridLng: number): WeatherSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(
      `${WEATHER_SESSION_PREFIX}${gridLat},${gridLng}`,
    );
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WeatherSnapshot;
    const age = Date.now() - Date.parse(parsed.fetchedAt);
    if (!Number.isFinite(age) || age < 0 || age > WEATHER_CLIENT_TTL_MS) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedWeather(snapshot: WeatherSnapshot) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      `${WEATHER_SESSION_PREFIX}${snapshot.gridLat},${snapshot.gridLng}`,
      JSON.stringify(snapshot),
    );
  } catch {
    // Ignore storage quota or private-mode failures.
  }
}

const clientInFlight = new Map<string, Promise<WeatherSnapshot>>();

export async function fetchWeather(
  lat: number,
  lng: number,
  signal?: AbortSignal,
): Promise<WeatherSnapshot> {
  const gridLat = roundWeatherCoord(lat);
  const gridLng = roundWeatherCoord(lng);
  const cached = readCachedWeather(gridLat, gridLng);
  if (cached) return cached;

  const key = `${gridLat},${gridLng}`;
  const existing = clientInFlight.get(key);
  if (existing && !signal) return existing;

  const request = (async () => {
    const res = await fetch(
      `/api/weather?lat=${encodeURIComponent(gridLat)}&lng=${encodeURIComponent(gridLng)}`,
      { signal },
    );
    const json = (await res.json().catch(() => ({}))) as {
      weather?: WeatherSnapshot;
      error?: string;
    };
    if (!res.ok || !json.weather) {
      throw new Error(json.error ?? "Unable to load weather right now.");
    }
    writeCachedWeather(json.weather);
    return json.weather;
  })();

  if (!signal) {
    clientInFlight.set(key, request);
  }

  try {
    return await request;
  } finally {
    if (!signal) {
      clientInFlight.delete(key);
    }
  }
}
